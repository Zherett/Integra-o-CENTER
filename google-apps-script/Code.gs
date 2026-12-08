/**
 * PROJETO INTEGRAÇÃO — PAINEL DE MONITORIA (2027)
 * Backend Google Apps Script (Web App) para integração com as 11 abas do Google Sheets.
 *
 * COMO IMPLANTAR:
 * 1. Crie uma planilha no Google Sheets e abra Extensões > Apps Script.
 * 2. Ajuste o fuso horário do projeto para America/Sao_Paulo em Configurações do Projeto.
 * 3. Cole este código em Code.gs e salve.
 * 4. Execute `setupSheets` uma vez (menu Executar) para criar as 11 abas e os 2 admins padrão (admin1/123456 e admin2/123456).
 * 5. Clique em Implantar > Nova implantação > App da Web:
 *    - Executar como: Eu (proprietário da planilha)
 *    - Quem tem acesso: Qualquer pessoa (autenticação validada via token no corpo POST)
 * 6. Copie a URL gerada (/exec) e configure na tela de Login ou na aba Configurações.
 */

const SCHEMA = {
  Usuarios: ['id_usuario', 'username', 'senha_hash', 'nome_exibicao', 'ativo'],
  Escolas: ['id_escola', 'nome_escola', 'ativa'],
  Turmas_Projeto: ['id_turma_proj', 'id_escola', 'nome_turma', 'segmento', 'turno', 'ativa'],
  Alunos: ['id_aluno', 'nome_completo', 'id_escola', 'id_turma_proj', 'turma_origem', 'serie_origem', 'equipe', 'status'],
  Chamada: ['id_chamada', 'data', 'id_escola', 'id_turma_proj', 'id_aula', 'id_aluno', 'status'],
  Atividades: ['id_atividade', 'nome_atividade'],
  Modelos_Competicao: ['id_modelo', 'nome_competicao', 'id_atividade', 'pts_1', 'pts_2', 'pts_3', 'pts_4', 'criado_em'],
  Execucoes_Competicao: ['id_execucao', 'id_modelo', 'id_escola', 'id_turma_proj', 'data', 'resultado_json'],
  Extrato_Pontos: ['id_lancamento', 'data', 'id_aluno', 'id_turma_proj', 'equipe', 'tipo', 'origem_id', 'descricao', 'pontos'],
  Aulas: ['id_aula', 'ordem', 'titulo', 'imagem_url', 'descricao', 'pilulas_json', 'para_5_ano', 'para_6_a_9'],
  Aulas_Progresso: ['id_progresso', 'id_aula', 'id_escola', 'id_turma_proj', 'concluida', 'data_conclusao'],
  Agenda_Semanal: ['id_agenda', 'dia_semana', 'tipo_registro', 'ordem_escola', 'id_escola', 'id_turma_proj', 'turno', 'tempo', 'horario', 'ordem_atendimento', 'observacao'],
  Atividades_Extras: ['id_atividade_extra', 'nome', 'data', 'descricao', 'criado_em'],
};

const DEFAULT_PASS_SHA256 = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92'; // "123456"
const TOKEN_TTL_SECONDS = 21600; // 6 horas (limite máximo do CacheService)
const LOGIN_RATE_LIMIT_MAX = 10;
const LOGIN_RATE_LIMIT_WINDOW = 300; // 5 minutos
const SALTED_HASH_PREFIX = 'SALT_V1:';

function getOrCreateAuthSalt() {
  const props = PropertiesService.getScriptProperties();
  let salt = props.getProperty('AUTH_SALT');
  if (!salt) {
    salt = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('AUTH_SALT', salt);
  }
  return salt;
}

function computeSaltedPasswordHash(clientSha256) {
  const salt = getOrCreateAuthSalt();
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ':' + String(clientSha256 || '')
  );
  const hex = digest
    .map(function (b) {
      return ('0' + ((b + 256) % 256).toString(16)).slice(-2);
    })
    .join('');
  return SALTED_HASH_PREFIX + hex;
}

function verifyPasswordHash(storedHash, clientSha256) {
  const stored = String(storedHash || '');
  const incoming = String(clientSha256 || '');
  if (stored.indexOf(SALTED_HASH_PREFIX) === 0) {
    return { valid: stored === computeSaltedPasswordHash(incoming), needsUpgrade: false };
  }
  return { valid: stored === incoming, needsUpgrade: true };
}

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SCHEMA).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(SCHEMA[name]);
      sheet.setFrozenRows(1);
    }
  });

  const userSheet = ss.getSheetByName('Usuarios');
  if (userSheet.getLastRow() <= 1) {
    const initialSalted = computeSaltedPasswordHash(DEFAULT_PASS_SHA256);
    userSheet.appendRow(['USR_01', 'admin1', initialSalted, 'Coordenação Geral', true]);
    userSheet.appendRow(['USR_02', 'admin2', initialSalted, 'Monitoria Pedagógica', true]);
  }
}

function jsonResponse(ok, data, error) {
  const body = ok ? { ok: true, data: data } : { ok: false, error: error || 'Erro interno' };
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function validateSession(token) {
  if (!token) throw new Error('Sessão ausente. Faça login novamente.');
  const raw = CacheService.getScriptCache().get('SESSION_' + token);
  if (!raw) throw new Error('Sessão expirada. Faça login novamente.');
  return JSON.parse(raw);
}

function readSheetObjects(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const obj = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      let val = values[i][c];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      if (val !== '' && val !== null && val !== undefined) hasValue = true;
      obj[headers[c]] = val;
    }
    if (hasValue) rows.push(obj);
  }
  return rows;
}

/**
 * Safe full-table rewrite: writes new matrix FIRST, then clears only trailing leftover rows.
 * Avoids the destructive clearContents() window where a mid-flight timeout could wipe a sheet.
 */
function writeSheetObjects(sheetName, objects) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  const headers = SCHEMA[sheetName];
  if (!sheet) sheet = ss.insertSheet(sheetName);

  const previousLastRow = sheet.getLastRow();
  const matrix = [headers];
  objects.forEach(function (obj) {
    matrix.push(
      headers.map(function (h) {
        const val = obj[h];
        return val === undefined || val === null ? '' : val;
      })
    );
  });

  sheet.getRange(1, 1, matrix.length, headers.length).setValues(matrix);
  if (previousLastRow > matrix.length) {
    sheet.getRange(matrix.length + 1, 1, previousLastRow - matrix.length, headers.length).clearContent();
  }
  sheet.setFrozenRows(1);
}

function appendObjectsBatch(sheetName, objects) {
  if (!objects || objects.length === 0) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const headers = SCHEMA[sheetName];
  const rows = objects.map(function (obj) {
    return headers.map(function (h) {
      const val = obj[h];
      return val === undefined || val === null ? '' : val;
    });
  });
  const startRow = Math.max(sheet.getLastRow() + 1, 2);
  sheet.getRange(startRow, 1, rows.length, headers.length).setValues(rows);
}

function appendObject(sheetName, obj) {
  appendObjectsBatch(sheetName, [obj]);
}

function makeId(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
}

function getPointsForRank(modelo, rank) {
  const r = Number(rank);
  if (r === 1) return Number(modelo.pts_1) || 0;
  if (r === 2) return Number(modelo.pts_2) || 0;
  if (r === 3) return Number(modelo.pts_3) || 0;
  if (r === 4) return Number(modelo.pts_4) || 0;
  return 0;
}

function hasAnyParticipatingTeam(podium) {
  return ['Sparks', 'Codex', 'Nexus', 'Logics'].some(function (t) {
    return Number(podium[t] || 0) > 0;
  });
}

function computeCompetitionEntries(
  id_execucao,
  data,
  id_turma_proj,
  modelo,
  podium,
  alunos,
  chamadas,
  assumeAllPresent,
  historicalEntries
) {
  const dateKey = String(data).slice(0, 10);
  const attendanceMap = {};
  const dateCallStudentIds = [];
  let hasAttendance = false;

  chamadas.forEach(function (c) {
    if (c.id_turma_proj === id_turma_proj && String(c.data).slice(0, 10) === dateKey) {
      hasAttendance = true;
      attendanceMap[c.id_aluno] = c.status;
      dateCallStudentIds.push(c.id_aluno);
    }
  });

  if (!hasAttendance && !assumeAllPresent && !historicalEntries) {
    throw new Error('Não há chamada registrada para esta data. Registre a chamada ou confirme todos como presentes.');
  }

  let participants = [];
  if (Array.isArray(historicalEntries)) {
    const byId = {};
    alunos.forEach(function (a) { byId[a.id_aluno] = a; });
    const map = {};
    dateCallStudentIds.forEach(function (sid) {
      if (byId[sid]) map[sid] = byId[sid];
    });
    historicalEntries.forEach(function (entry) {
      if (byId[entry.id_aluno]) {
        map[entry.id_aluno] = Object.assign({}, byId[entry.id_aluno], {
          equipe: entry.equipe || byId[entry.id_aluno].equipe,
        });
      }
    });
    participants = Object.keys(map).map(function (k) { return map[k]; });
    if (participants.length === 0) {
      participants = alunos.filter(function (a) {
        return a.id_turma_proj === id_turma_proj && a.status === 'Ativo';
      });
    }
  } else {
    participants = alunos.filter(function (a) {
      return a.id_turma_proj === id_turma_proj && a.status === 'Ativo';
    });
  }

  const entries = [];
  participants.forEach(function (aluno) {
    const rank = Number(podium[aluno.equipe] || 0);
    if (rank === 0) return; // Equipe ausente: 0 pts, sem lançamento
    const basePts = getPointsForRank(modelo, rank);
    if (basePts <= 0) return;

    const isAbsent = hasAttendance && attendanceMap[aluno.id_aluno] === 'Falta';
    const pts = isAbsent ? Math.round(basePts * 50) / 100 : Math.round(basePts * 100) / 100;
    const suffix = isAbsent ? ' — ' + rank + 'º Lugar (50% Falta)' : ' — ' + rank + 'º Lugar';

    entries.push({
      id_lancamento: makeId('LANC'),
      data: dateKey,
      id_aluno: aluno.id_aluno,
      id_turma_proj: id_turma_proj,
      equipe: aluno.equipe,
      tipo: 'Competicao',
      origem_id: id_execucao,
      descricao: modelo.nome_competicao + suffix,
      pontos: pts,
    });
  });

  return entries;
}

function buildAllDataResponse() {
  const result = {};
  Object.keys(SCHEMA).forEach(function (name) {
    let rows = readSheetObjects(name);
    if (name === 'Usuarios') {
      rows = rows.map(function (u) {
        return {
          id_usuario: u.id_usuario,
          username: u.username,
          nome_exibicao: u.nome_exibicao,
          ativo: u.ativo === true || u.ativo === 'TRUE' || u.ativo === 'true',
        };
      });
    }
    result[name] = rows;
  });
  return result;
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';

    if (action === 'ping') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const existing = Object.keys(SCHEMA).filter(function (name) {
        return Boolean(ss.getSheetByName(name));
      });
      return jsonResponse(true, {
        status: 'online',
        sheetsCount: existing.length,
        expectedSheets: Object.keys(SCHEMA).length,
      });
    }

    return jsonResponse(false, null, 'Use POST para ações autenticadas.');
  } catch (err) {
    return jsonResponse(false, null, err.message);
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;
    const token = body.token;
    const payload = body.payload || {};

    if (action === 'login') {
      const username = String(payload.username || '').trim().toLowerCase();
      const cache = CacheService.getScriptCache();
      const failKey = 'LOGIN_FAIL_' + username;
      const failCount = Number(cache.get(failKey) || 0);
      if (failCount >= LOGIN_RATE_LIMIT_MAX) {
        return jsonResponse(false, null, 'Muitas tentativas inválidas. Aguarde 5 minutos e tente novamente.');
      }

      const users = readSheetObjects('Usuarios');
      const foundIdx = users.findIndex(function (u) {
        return (
          String(u.username).trim().toLowerCase() === username &&
          (u.ativo === true || u.ativo === 'TRUE' || u.ativo === 'true')
        );
      });
      const found = foundIdx !== -1 ? users[foundIdx] : null;
      const check = found ? verifyPasswordHash(found.senha_hash, payload.senha_hash) : { valid: false };
      if (!found || !check.valid) {
        cache.put(failKey, String(failCount + 1), LOGIN_RATE_LIMIT_WINDOW);
        return jsonResponse(false, null, 'Usuário ou senha inválidos.');
      }

      // Transparent upgrade from legacy unsalted SHA-256 to per-installation salted hash
      if (check.needsUpgrade) {
        users[foundIdx].senha_hash = computeSaltedPasswordHash(payload.senha_hash);
        writeSheetObjects('Usuarios', users);
      }

      cache.remove(failKey);
      const newToken = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().slice(0, 8);
      const userObj = {
        id_usuario: found.id_usuario,
        username: found.username,
        nome_exibicao: found.nome_exibicao,
      };
      cache.put('SESSION_' + newToken, JSON.stringify(userObj), TOKEN_TTL_SECONDS);
      return jsonResponse(true, { token: newToken, user: userObj });
    }

    const sessionUser = validateSession(token);

    switch (action) {
      case 'getAllData':
        return jsonResponse(true, buildAllDataResponse());

      case 'createSchool':
        appendObject('Escolas', payload);
        return jsonResponse(true, payload);

      case 'updateSchool': {
        const escolas = readSheetObjects('Escolas');
        const idx = escolas.findIndex(function (sc) { return sc.id_escola === payload.id_escola; });
        if (idx === -1) throw new Error('Escola não encontrada.');
        escolas[idx] = Object.assign({}, escolas[idx], payload);
        writeSheetObjects('Escolas', escolas);
        return jsonResponse(true, escolas[idx]);
      }

      case 'createClass':
        appendObject('Turmas_Projeto', payload);
        return jsonResponse(true, payload);

      case 'updateClass': {
        const turmas = readSheetObjects('Turmas_Projeto');
        const idx = turmas.findIndex(function (t) { return t.id_turma_proj === payload.id_turma_proj; });
        if (idx === -1) throw new Error('Turma não encontrada.');
        turmas[idx] = Object.assign({}, turmas[idx], payload);
        writeSheetObjects('Turmas_Projeto', turmas);
        return jsonResponse(true, turmas[idx]);
      }

      case 'createStudentsBatch':
        appendObjectsBatch('Alunos', payload.students || []);
        return jsonResponse(true, payload.students || []);

      case 'updateStudent':
      case 'transferStudent': {
        const alunos = readSheetObjects('Alunos');
        const idx = alunos.findIndex(function (a) { return a.id_aluno === payload.id_aluno; });
        if (idx === -1) throw new Error('Aluno não encontrado.');
        const prevTeam = alunos[idx].equipe;
        const migrateLedgerTeam = Boolean(payload.migrateLedgerTeam);
        const cleanPayload = Object.assign({}, payload);
        delete cleanPayload.migrateLedgerTeam;
        alunos[idx] = Object.assign({}, alunos[idx], cleanPayload);
        writeSheetObjects('Alunos', alunos);

        if (migrateLedgerTeam && cleanPayload.equipe && cleanPayload.equipe !== prevTeam) {
          const extrato = readSheetObjects('Extrato_Pontos').map(function (entry) {
            if (entry.id_aluno === payload.id_aluno) {
              entry.equipe = cleanPayload.equipe;
            }
            return entry;
          });
          writeSheetObjects('Extrato_Pontos', extrato);
        }

        return jsonResponse(true, alunos[idx]);
      }

      case 'saveAttendanceBatch': {
        const calls = readSheetObjects('Chamada');
        const dateKey = String(payload.data).slice(0, 10);
        const existingMap = {};
        calls.forEach(function (c, i) {
          if (c.id_turma_proj === payload.id_turma_proj && String(c.data).slice(0, 10) === dateKey) {
            existingMap[c.id_aluno] = i;
          }
        });
        (payload.registros || []).forEach(function (rec) {
          const i = existingMap[rec.id_aluno];
          if (i !== undefined) {
            calls[i].status = rec.status;
            calls[i].id_aula = payload.id_aula || '';
            calls[i].id_escola = payload.id_escola;
          } else {
            calls.push({
              id_chamada: makeId('CHM'),
              data: dateKey,
              id_escola: payload.id_escola,
              id_turma_proj: payload.id_turma_proj,
              id_aula: payload.id_aula || '',
              id_aluno: rec.id_aluno,
              status: rec.status,
            });
          }
        });
        writeSheetObjects('Chamada', calls);
        return jsonResponse(true, { saved: (payload.registros || []).length });
      }

      case 'addManualPoints':
        appendObject('Extrato_Pontos', payload);
        return jsonResponse(true, payload);

      case 'createActivity': {
        const existingActs = readSheetObjects('Atividades');
        const cleanAct = String(payload.nome_atividade || '').trim().toLowerCase();
        const dupAct = existingActs.find(function (a) {
          return String(a.nome_atividade || '').trim().toLowerCase() === cleanAct;
        });
        if (dupAct) throw new Error('Já existe uma atividade cadastrada com esse nome.');
        appendObject('Atividades', payload);
        return jsonResponse(true, payload);
      }

      case 'deleteActivity': {
        const models = readSheetObjects('Modelos_Competicao');
        if (models.some(function (m) { return m.id_atividade === payload.id_atividade; })) {
          throw new Error('Atividade vinculada a um modelo de competição.');
        }
        const acts = readSheetObjects('Atividades').filter(function (a) {
          return a.id_atividade !== payload.id_atividade;
        });
        writeSheetObjects('Atividades', acts);
        return jsonResponse(true, { deleted: payload.id_atividade });
      }

      case 'createCompetitionModel':
        appendObject('Modelos_Competicao', payload);
        return jsonResponse(true, payload);

      case 'createModelAndExecuteCompetition': {
        const podium = JSON.parse(payload.resultado_json || '{}');
        if (!hasAnyParticipatingTeam(podium)) {
          throw new Error('Selecione ao menos uma equipe participante no pódio.');
        }

        if (payload.nova_atividade) {
          const existingActs = readSheetObjects('Atividades');
          const cleanAct = String(payload.nova_atividade).trim().toLowerCase();
          if (existingActs.some(function (a) { return String(a.nome_atividade || '').trim().toLowerCase() === cleanAct; })) {
            throw new Error('Já existe uma atividade cadastrada com esse nome.');
          }
        }

        const modelo = {
          id_modelo: payload.id_modelo,
          nome_competicao: payload.nome_competicao,
          id_atividade: payload.id_atividade,
          pts_1: Number(payload.pts_1) || 0,
          pts_2: Number(payload.pts_2) || 0,
          pts_3: Number(payload.pts_3) || 0,
          pts_4: Number(payload.pts_4) || 0,
          criado_em: payload.criado_em,
        };

        const alunos = readSheetObjects('Alunos');
        const chamadas = readSheetObjects('Chamada');
        const entries = computeCompetitionEntries(
          payload.id_execucao,
          payload.data,
          payload.id_turma_proj,
          modelo,
          podium,
          alunos,
          chamadas,
          Boolean(payload.assumeAllPresent),
          null
        );

        if (payload.nova_atividade) {
          appendObject('Atividades', {
            id_atividade: payload.id_atividade,
            nome_atividade: payload.nova_atividade,
          });
        }
        appendObject('Modelos_Competicao', modelo);
        appendObject('Execucoes_Competicao', {
          id_execucao: payload.id_execucao,
          id_modelo: payload.id_modelo,
          id_escola: payload.id_escola,
          id_turma_proj: payload.id_turma_proj,
          data: payload.data,
          resultado_json: payload.resultado_json,
        });
        appendObjectsBatch('Extrato_Pontos', entries);
        return jsonResponse(true, { id_modelo: payload.id_modelo, id_execucao: payload.id_execucao, entriesCount: entries.length });
      }

      case 'executeCompetition': {
        const execs = readSheetObjects('Execucoes_Competicao');
        const dup = execs.find(function (ex) {
          return ex.id_turma_proj === payload.id_turma_proj && ex.id_modelo === payload.id_modelo;
        });
        if (dup) throw new Error('Esta turma já executou este modelo de competição.');

        const models = readSheetObjects('Modelos_Competicao');
        const modelo = models.find(function (m) { return m.id_modelo === payload.id_modelo; });
        if (!modelo) throw new Error('Modelo de competição não encontrado.');

        const podium = JSON.parse(payload.resultado_json || '{}');
        if (!hasAnyParticipatingTeam(podium)) {
          throw new Error('Selecione ao menos uma equipe participante no pódio.');
        }

        const alunos = readSheetObjects('Alunos');
        const chamadas = readSheetObjects('Chamada');
        const entries = computeCompetitionEntries(
          payload.id_execucao,
          payload.data,
          payload.id_turma_proj,
          modelo,
          podium,
          alunos,
          chamadas,
          Boolean(payload.assumeAllPresent),
          null
        );

        appendObject('Execucoes_Competicao', {
          id_execucao: payload.id_execucao,
          id_modelo: payload.id_modelo,
          id_escola: payload.id_escola,
          id_turma_proj: payload.id_turma_proj,
          data: payload.data,
          resultado_json: payload.resultado_json,
        });
        appendObjectsBatch('Extrato_Pontos', entries);
        return jsonResponse(true, { id_execucao: payload.id_execucao, entriesCount: entries.length });
      }

      case 'updateCompetitionExecution': {
        const execs = readSheetObjects('Execucoes_Competicao');
        const idx = execs.findIndex(function (ex) { return ex.id_execucao === payload.id_execucao; });
        if (idx === -1) throw new Error('Execução não encontrada.');

        const existing = execs[idx];
        const models = readSheetObjects('Modelos_Competicao');
        const modelo = models.find(function (m) { return m.id_modelo === existing.id_modelo; });
        if (!modelo) throw new Error('Modelo não encontrado.');

        const podium = JSON.parse(payload.resultado_json || '{}');
        if (!hasAnyParticipatingTeam(podium)) {
          throw new Error('Selecione ao menos uma equipe participante no pódio.');
        }

        const allExtrato = readSheetObjects('Extrato_Pontos');
        const historicalEntries = allExtrato.filter(function (l) {
          return l.tipo === 'Competicao' && l.origem_id === payload.id_execucao;
        });
        const remainingExtrato = allExtrato.filter(function (l) {
          return !(l.tipo === 'Competicao' && l.origem_id === payload.id_execucao);
        });

        existing.data = payload.data;
        existing.resultado_json = payload.resultado_json;
        execs[idx] = existing;

        const alunos = readSheetObjects('Alunos');
        const chamadas = readSheetObjects('Chamada');
        const newEntries = computeCompetitionEntries(
          existing.id_execucao,
          existing.data,
          existing.id_turma_proj,
          modelo,
          podium,
          alunos,
          chamadas,
          Boolean(payload.assumeAllPresent),
          historicalEntries
        );

        writeSheetObjects('Execucoes_Competicao', execs);
        writeSheetObjects('Extrato_Pontos', remainingExtrato.concat(newEntries));
        return jsonResponse(true, { updated: existing.id_execucao, entriesCount: newEntries.length });
      }

      case 'deleteCompetitionExecution': {
        const execs = readSheetObjects('Execucoes_Competicao').filter(function (ex) {
          return ex.id_execucao !== payload.id_execucao;
        });
        const extrato = readSheetObjects('Extrato_Pontos').filter(function (l) {
          return !(l.tipo === 'Competicao' && l.origem_id === payload.id_execucao);
        });
        writeSheetObjects('Execucoes_Competicao', execs);
        writeSheetObjects('Extrato_Pontos', extrato);
        return jsonResponse(true, { deleted: payload.id_execucao });
      }

      case 'createLesson': {
        const aulas = readSheetObjects('Aulas');
        const maxOrder = aulas.reduce(function (m, a) { return Math.max(m, Number(a.ordem) || 0); }, 0);
        const rec = Object.assign({}, payload, { ordem: maxOrder + 1 });
        appendObject('Aulas', rec);
        return jsonResponse(true, rec);
      }

      case 'updateLesson': {
        const aulas = readSheetObjects('Aulas');
        const idx = aulas.findIndex(function (a) { return a.id_aula === payload.id_aula; });
        if (idx === -1) throw new Error('Aula não encontrada.');
        aulas[idx] = Object.assign({}, aulas[idx], payload);
        writeSheetObjects('Aulas', aulas);
        return jsonResponse(true, aulas[idx]);
      }

      case 'reorderLessons': {
        const aulas = readSheetObjects('Aulas');
        const ids = payload.orderedIds || [];
        aulas.forEach(function (a) {
          const pos = ids.indexOf(a.id_aula);
          if (pos !== -1) a.ordem = pos + 1;
        });
        aulas.sort(function (a, b) { return Number(a.ordem) - Number(b.ordem); });
        writeSheetObjects('Aulas', aulas);
        return jsonResponse(true, aulas);
      }

      case 'toggleLessonProgress': {
        const prog = readSheetObjects('Aulas_Progresso');
        const idx = prog.findIndex(function (p) {
          return p.id_aula === payload.id_aula && p.id_turma_proj === payload.id_turma_proj;
        });
        if (idx !== -1) {
          prog[idx].concluida = Boolean(payload.concluida);
          prog[idx].data_conclusao = payload.data_conclusao || '';
          writeSheetObjects('Aulas_Progresso', prog);
          return jsonResponse(true, prog[idx]);
        }
        const created = {
          id_progresso: makeId('PRG'),
          id_aula: payload.id_aula,
          id_escola: payload.id_escola,
          id_turma_proj: payload.id_turma_proj,
          concluida: Boolean(payload.concluida),
          data_conclusao: payload.data_conclusao || '',
        };
        appendObject('Aulas_Progresso', created);
        return jsonResponse(true, created);
      }

      case 'saveWeeklySchedule': {
        const entries = payload.entries || [];
        const seen = {};
        entries.forEach(function (item) {
          if (item.tipo_registro !== 'ESCOLA') return;
          const key = String(item.dia_semana || '').trim().toUpperCase() + '__' + String(item.turno || '').trim() + '__' + String(item.tempo || '').trim().toUpperCase();
          if (item.tempo && seen[key]) {
            throw new Error('Conflito na agenda: ' + item.dia_semana + ' (' + item.turno + ') com duas turmas no ' + item.tempo + '.');
          }
          seen[key] = true;
        });
        writeSheetObjects('Agenda_Semanal', entries);
        return jsonResponse(true, { saved: entries.length });
      }

      case 'createExtraActivity':
        appendObject('Atividades_Extras', payload);
        return jsonResponse(true, payload);

      case 'updateExtraActivity': {
        const extras = readSheetObjects('Atividades_Extras');
        const idx = extras.findIndex(function (ex) {
          return ex.id_atividade_extra === payload.id_atividade_extra;
        });
        if (idx === -1) throw new Error('Atividade extra não encontrada.');
        extras[idx] = Object.assign({}, extras[idx], payload);
        writeSheetObjects('Atividades_Extras', extras);
        return jsonResponse(true, extras[idx]);
      }

      case 'deleteExtraActivity': {
        const extras = readSheetObjects('Atividades_Extras').filter(function (ex) {
          return ex.id_atividade_extra !== payload.id_atividade_extra;
        });
        writeSheetObjects('Atividades_Extras', extras);
        return jsonResponse(true, { deleted: payload.id_atividade_extra });
      }

      case 'updateAdminUser': {
        const users = readSheetObjects('Usuarios');
        const idx = users.findIndex(function (u) { return u.id_usuario === payload.id_usuario; });
        if (idx === -1) throw new Error('Administrador não encontrado.');
        users[idx].nome_exibicao = payload.nome_exibicao;
        if (payload.senha_hash) {
          users[idx].senha_hash = computeSaltedPasswordHash(payload.senha_hash);
        }
        writeSheetObjects('Usuarios', users);

        if (sessionUser && sessionUser.id_usuario === payload.id_usuario) {
          sessionUser.nome_exibicao = payload.nome_exibicao;
          CacheService.getScriptCache().put('SESSION_' + token, JSON.stringify(sessionUser), TOKEN_TTL_SECONDS);
        }

        return jsonResponse(true, {
          id_usuario: users[idx].id_usuario,
          username: users[idx].username,
          nome_exibicao: users[idx].nome_exibicao,
        });
      }

      default:
        return jsonResponse(false, null, 'Ação POST desconhecida: ' + action);
    }
  } catch (err) {
    return jsonResponse(false, null, err.message);
  } finally {
    lock.releaseLock();
  }
}
