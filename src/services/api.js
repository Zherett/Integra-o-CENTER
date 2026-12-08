import { SHEET_NAMES, STORAGE_KEYS } from '../utils/constants';
import { sha256 } from '../utils/crypto';
import { generateId, getTodayISO } from '../utils/formatters';
import {
  calculateCompetitionLedgerEntries,
  canClassExecuteModel,
  findWeeklyScheduleConflicts,
  getAttendanceForClassDate,
  hasAnyParticipatingTeam,
  parsePodiumResult,
} from '../utils/rules';
import { createSeedData } from './seedData';

const ENV_SCRIPT_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_APPS_SCRIPT_URL) || '';

const DEFAULT_CONFIG = {
  mode: ENV_SCRIPT_URL ? 'sheets' : 'demo',
  scriptUrl: String(ENV_SCRIPT_URL).trim(),
};

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err?.name === 'QuotaExceededError') {
      throw new Error(
        'Limite de armazenamento local do navegador atingido. Exporte seus relatórios ou ative o Modo Google Sheets.'
      );
    }
    throw new Error('Não foi possível salvar no armazenamento local do navegador.');
  }
}

export function getConfig() {
  const saved = readJsonStorage(STORAGE_KEYS.CONFIG, null);
  if (!saved) {
    return { ...DEFAULT_CONFIG };
  }
  const scriptUrl = String(saved.scriptUrl || '').trim();
  return {
    mode: saved.mode === 'sheets' && scriptUrl ? 'sheets' : 'demo',
    scriptUrl,
  };
}

export function saveConfig(nextConfig) {
  const scriptUrl = String(nextConfig.scriptUrl || '').trim();
  const merged = {
    mode: nextConfig.mode === 'sheets' && scriptUrl ? 'sheets' : 'demo',
    scriptUrl,
  };
  writeJsonStorage(STORAGE_KEYS.CONFIG, merged);
  return merged;
}

export function getStoredSession() {
  return readJsonStorage(STORAGE_KEYS.SESSION, null);
}

export function saveSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      return;
    }
    writeJsonStorage(STORAGE_KEYS.SESSION, session);
  } catch {
    // Ignore storage removal errors in restricted modes
  }
}

function ensureDemoDb() {
  let db = readJsonStorage(STORAGE_KEYS.DB, null);
  const optionalTabs = new Set(['Agenda_Semanal', 'Atividades_Extras']);
  const coreTabs = SHEET_NAMES.filter((tab) => !optionalTabs.has(tab));
  if (!db || !coreTabs.every((tab) => Array.isArray(db[tab]))) {
    db = createSeedData();
    writeJsonStorage(STORAGE_KEYS.DB, db);
    return db;
  }
  // Non-destructive migrations for existing localStorage DBs
  let migrated = false;
  if (!Array.isArray(db.Agenda_Semanal)) {
    db.Agenda_Semanal = createSeedData().Agenda_Semanal;
    migrated = true;
  }
  if (!Array.isArray(db.Atividades_Extras)) {
    db.Atividades_Extras = createSeedData().Atividades_Extras;
    migrated = true;
  }
  if (migrated) {
    writeJsonStorage(STORAGE_KEYS.DB, db);
  }
  return db;
}

function commitDemoDb(db) {
  writeJsonStorage(STORAGE_KEYS.DB, db);
  return db;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Sends JSON request to Google Apps Script Web App.
 * Uses text/plain content-type on POST to avoid CORS preflight (OPTIONS),
 * which Google Apps Script Web Apps do not support.
 * Authenticated actions ALWAYS use POST so session tokens never leak in URL querystrings.
 */
async function callAppsScript(action, payload = {}, method = 'POST', customUrl = null) {
  const config = getConfig();
  const url = (customUrl || config.scriptUrl || '').trim();
  if (!url) {
    throw new Error('URL do Web App do Google Apps Script não configurada.');
  }

  const session = getStoredSession();
  const token = session?.token || '';

  if (method === 'GET') {
    const query = new URLSearchParams({ action });
    const separator = url.includes('?') ? '&' : '?';
    const response = await fetch(`${url}${separator}${query.toString()}`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status} ao comunicar com o Google Sheets.`);
    }
    const data = await response.json();
    if (!data?.ok) {
      throw new Error(data?.error || 'Falha na resposta do Google Apps Script.');
    }
    return data.data;
  }

  const response = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({ action, token, payload }),
  });

  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status} ao enviar dados para o Google Sheets.`);
  }

  const data = await response.json();
  if (!data?.ok) {
    throw new Error(data?.error || 'Falha ao processar operação no Google Apps Script.');
  }
  return data.data;
}

function isSheetsMode() {
  const cfg = getConfig();
  return cfg.mode === 'sheets' && Boolean(cfg.scriptUrl);
}

function toBool(v, defaultVal = false) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const low = v.trim().toLowerCase();
    if (low === 'true' || low === '1' || low === 'sim') return true;
    if (low === 'false' || low === '0' || low === 'nao' || low === 'não' || low === '') return false;
  }
  if (typeof v === 'number') return v !== 0;
  return defaultVal;
}

export function normalizeSheetsData(raw) {
  return {
    Usuarios: (raw?.Usuarios || []).map((u) => ({ ...u, ativo: toBool(u.ativo, true) })),
    Escolas: (raw?.Escolas || []).map((e) => ({ ...e, ativa: toBool(e.ativa, true) })),
    Turmas_Projeto: (raw?.Turmas_Projeto || []).map((t) => ({ ...t, ativa: toBool(t.ativa, true) })),
    Alunos: raw?.Alunos || [],
    Chamada: raw?.Chamada || [],
    Atividades: raw?.Atividades || [],
    Modelos_Competicao: (raw?.Modelos_Competicao || []).map((m) => ({
      ...m,
      pts_1: Number(m.pts_1) || 0,
      pts_2: Number(m.pts_2) || 0,
      pts_3: Number(m.pts_3) || 0,
      pts_4: Number(m.pts_4) || 0,
    })),
    Execucoes_Competicao: raw?.Execucoes_Competicao || [],
    Extrato_Pontos: (raw?.Extrato_Pontos || []).map((l) => ({
      ...l,
      pontos: Number(l.pontos) || 0,
    })),
    Aulas: (raw?.Aulas || []).map((a) => ({
      ...a,
      ordem: Number(a.ordem) || 0,
      para_5_ano: toBool(a.para_5_ano, false),
      para_6_a_9: toBool(a.para_6_a_9, false),
    })),
    Aulas_Progresso: (raw?.Aulas_Progresso || []).map((p) => ({
      ...p,
      concluida: toBool(p.concluida, false),
    })),
    Agenda_Semanal: (raw?.Agenda_Semanal || []).map((item) => ({
      ...item,
      ordem_escola: Number(item.ordem_escola) || 1,
      ordem_atendimento: Number(item.ordem_atendimento) || 1,
      horario: String(item.horario || ''),
      observacao: String(item.observacao || ''),
    })),
    Atividades_Extras: (raw?.Atividades_Extras || []).map((ext) => ({
      ...ext,
      nome: String(ext.nome || ''),
      data: String(ext.data || '').slice(0, 10),
      descricao: String(ext.descricao || ''),
      criado_em: String(ext.criado_em || '').slice(0, 10),
    })),
  };
}

export const api = {
  getConfig,
  saveConfig,
  getStoredSession,
  saveSession,

  async testSheetsConnection(scriptUrl) {
    return callAppsScript('ping', {}, 'GET', scriptUrl);
  },

  async login(username, password) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const passwordHash = await sha256(password || '');

    if (isSheetsMode()) {
      const result = await callAppsScript('login', {
        username: cleanUser,
        senha_hash: passwordHash,
      });
      saveSession(result);
      return result;
    }

    const db = ensureDemoDb();
    const found = db.Usuarios.find(
      (u) => String(u.username).toLowerCase() === cleanUser && u.ativo !== false
    );
    if (!found || found.senha_hash !== passwordHash) {
      throw new Error('Usuário ou senha inválidos.');
    }

    const session = {
      token: `demo_${generateId('TOK')}`,
      user: {
        id_usuario: found.id_usuario,
        username: found.username,
        nome_exibicao: found.nome_exibicao,
      },
    };
    saveSession(session);
    return session;
  },

  logout() {
    saveSession(null);
  },

  async fetchAllData() {
    if (isSheetsMode()) {
      // Authenticated read uses POST so token stays out of URL logs
      const raw = await callAppsScript('getAllData', {}, 'POST');
      return normalizeSheetsData(raw);
    }
    return clone(ensureDemoDb());
  },

  async resetDemoData() {
    const fresh = createSeedData();
    commitDemoDb(fresh);

    // Sync active demo session display name back to seed state
    const session = getStoredSession();
    if (session?.user?.id_usuario && !isSheetsMode()) {
      const freshUser = fresh.Usuarios.find((u) => u.id_usuario === session.user.id_usuario);
      if (freshUser) {
        session.user.nome_exibicao = freshUser.nome_exibicao;
        saveSession(session);
      }
    }

    return clone(fresh);
  },

  exportDemoBackup() {
    const db = ensureDemoDb();
    return {
      app: 'projeto-integracao-monitoria-2027',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: clone(db),
    };
  },

  async importDemoBackup(rawPayload) {
    const data = rawPayload?.data && typeof rawPayload.data === 'object' ? rawPayload.data : rawPayload;
    if (!data || typeof data !== 'object') {
      throw new Error('Arquivo de backup inválido: formato JSON não reconhecido.');
    }

    const coreTabs = SHEET_NAMES.filter(
      (t) => t !== 'Agenda_Semanal' && t !== 'Atividades_Extras'
    );
    const missing = coreTabs.filter((tab) => !Array.isArray(data[tab]));
    if (missing.length > 0) {
      throw new Error(`Backup incompatível. Abas obrigatórias ausentes: ${missing.join(', ')}.`);
    }

    const normalized = normalizeSheetsData({
      ...data,
      Agenda_Semanal: Array.isArray(data.Agenda_Semanal) ? data.Agenda_Semanal : [],
      Atividades_Extras: Array.isArray(data.Atividades_Extras) ? data.Atividades_Extras : [],
    });
    // Preserve senha_hash on Usuarios from backup
    normalized.Usuarios = data.Usuarios;

    commitDemoDb(normalized);

    const session = getStoredSession();
    if (session?.user?.id_usuario && !isSheetsMode()) {
      const match = normalized.Usuarios.find((u) => u.id_usuario === session.user.id_usuario);
      if (match) {
        session.user.nome_exibicao = match.nome_exibicao;
        saveSession(session);
      }
    }

    return clone(normalized);
  },

  // --- ESCOLAS ---
  async createSchool({ nome_escola }) {
    const cleanName = String(nome_escola || '').trim();
    if (!cleanName) throw new Error('Informe o nome da escola.');

    const record = {
      id_escola: generateId('ESC'),
      nome_escola: cleanName,
      ativa: true,
    };

    if (isSheetsMode()) {
      return callAppsScript('createSchool', record);
    }

    const db = ensureDemoDb();
    db.Escolas.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  async updateSchool(id_escola, updates) {
    if (isSheetsMode()) {
      return callAppsScript('updateSchool', { id_escola, ...updates });
    }
    const db = ensureDemoDb();
    const idx = db.Escolas.findIndex((e) => e.id_escola === id_escola);
    if (idx === -1) throw new Error('Escola não encontrada.');
    db.Escolas[idx] = { ...db.Escolas[idx], ...updates };
    commitDemoDb(db);
    return clone(db.Escolas[idx]);
  },

  // --- TURMAS DO PROJETO ---
  async createClass({ id_escola, nome_turma, segmento, turno }) {
    const cleanName = String(nome_turma || '').trim();
    if (!id_escola || !cleanName) throw new Error('Escola e nome da turma são obrigatórios.');

    const record = {
      id_turma_proj: generateId('TRM'),
      id_escola,
      nome_turma: cleanName,
      segmento: segmento === '5_ANO' ? '5_ANO' : '6_A_9_ANO',
      turno: turno === 'Tarde' ? 'Tarde' : 'Manhã',
      ativa: true,
    };

    if (isSheetsMode()) {
      return callAppsScript('createClass', record);
    }

    const db = ensureDemoDb();
    db.Turmas_Projeto.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  async updateClass(id_turma_proj, updates) {
    if (isSheetsMode()) {
      return callAppsScript('updateClass', { id_turma_proj, ...updates });
    }
    const db = ensureDemoDb();
    const idx = db.Turmas_Projeto.findIndex((t) => t.id_turma_proj === id_turma_proj);
    if (idx === -1) throw new Error('Turma não encontrada.');
    db.Turmas_Projeto[idx] = { ...db.Turmas_Projeto[idx], ...updates };
    commitDemoDb(db);
    return clone(db.Turmas_Projeto[idx]);
  },

  // --- ALUNOS ---
  async createStudentsBatch(studentsInput) {
    const valid = (studentsInput || [])
      .map((s) => ({
        id_aluno: generateId('ALU'),
        nome_completo: String(s.nome_completo || '').trim(),
        id_escola: s.id_escola,
        id_turma_proj: s.id_turma_proj,
        turma_origem: String(s.turma_origem || '').trim(),
        serie_origem: String(s.serie_origem || '').trim(),
        equipe: s.equipe,
        status: 'Ativo',
      }))
      .filter(
        (s) =>
          s.nome_completo &&
          s.id_escola &&
          s.id_turma_proj &&
          s.turma_origem &&
          s.serie_origem &&
          s.equipe
      );

    if (valid.length === 0) {
      throw new Error('Preencha todos os campos obrigatórios para cadastrar alunos.');
    }

    if (isSheetsMode()) {
      return callAppsScript('createStudentsBatch', { students: valid });
    }

    const db = ensureDemoDb();
    db.Alunos.push(...valid);
    commitDemoDb(db);
    return clone(valid);
  },

  async updateStudent(id_aluno, updates) {
    const { migrateLedgerTeam = false, ...studentFields } = updates || {};
    if (isSheetsMode()) {
      return callAppsScript('updateStudent', {
        id_aluno,
        ...studentFields,
        migrateLedgerTeam: Boolean(migrateLedgerTeam),
      });
    }
    const db = ensureDemoDb();
    const idx = db.Alunos.findIndex((a) => a.id_aluno === id_aluno);
    if (idx === -1) throw new Error('Aluno não encontrado.');
    const previousTeam = db.Alunos[idx].equipe;
    db.Alunos[idx] = { ...db.Alunos[idx], ...studentFields };

    // Optional historical ledger migration when correcting a student's team
    if (migrateLedgerTeam && studentFields.equipe && studentFields.equipe !== previousTeam) {
      db.Extrato_Pontos = db.Extrato_Pontos.map((entry) =>
        entry.id_aluno === id_aluno ? { ...entry, equipe: studentFields.equipe } : entry
      );
    }

    commitDemoDb(db);
    return clone(db.Alunos[idx]);
  },

  async archiveStudent(id_aluno) {
    return this.updateStudent(id_aluno, { status: 'Arquivado' });
  },

  async reactivateStudent(id_aluno) {
    return this.updateStudent(id_aluno, { status: 'Ativo' });
  },

  async transferStudent({ id_aluno, id_escola, id_turma_proj, turma_origem, serie_origem }) {
    if (!id_aluno || !id_escola || !id_turma_proj) {
      throw new Error('Selecione a escola e a turma de destino.');
    }
    const payload = { id_aluno, id_escola, id_turma_proj };
    if (turma_origem) payload.turma_origem = String(turma_origem).trim();
    if (serie_origem) payload.serie_origem = serie_origem;

    // Preserves 100% of Extrato_Pontos linked to id_aluno untouched!
    if (isSheetsMode()) {
      return callAppsScript('transferStudent', payload);
    }

    const db = ensureDemoDb();
    const idx = db.Alunos.findIndex((a) => a.id_aluno === id_aluno);
    if (idx === -1) throw new Error('Aluno não encontrado.');
    db.Alunos[idx] = {
      ...db.Alunos[idx],
      id_escola,
      id_turma_proj,
      ...(payload.turma_origem ? { turma_origem: payload.turma_origem } : {}),
      ...(payload.serie_origem ? { serie_origem: payload.serie_origem } : {}),
    };
    commitDemoDb(db);
    return clone(db.Alunos[idx]);
  },

  // --- CHAMADA ---
  async saveAttendanceBatch({ data, id_escola, id_turma_proj, id_aula = '', registros }) {
    const dateKey = String(data || '').slice(0, 10);
    if (!dateKey || !id_escola || !id_turma_proj) {
      throw new Error('Informe escola, turma e data para registrar a chamada.');
    }

    const sanitized = (registros || []).map((r) => ({
      id_aluno: r.id_aluno,
      status: r.status === 'Falta' ? 'Falta' : 'Presente',
    }));

    if (isSheetsMode()) {
      return callAppsScript('saveAttendanceBatch', {
        data: dateKey,
        id_escola,
        id_turma_proj,
        id_aula: id_aula || '',
        registros: sanitized,
      });
    }

    const db = ensureDemoDb();
    // Anti-duplication: update existing records for (id_turma_proj, data) instead of duplicating
    const existingByStudent = new Map();
    for (const row of db.Chamada) {
      if (row.id_turma_proj === id_turma_proj && String(row.data).slice(0, 10) === dateKey) {
        existingByStudent.set(row.id_aluno, row);
      }
    }

    const savedRecords = [];
    for (const item of sanitized) {
      const existing = existingByStudent.get(item.id_aluno);
      if (existing) {
        existing.status = item.status;
        existing.id_aula = id_aula || '';
        existing.id_escola = id_escola;
        savedRecords.push(existing);
      } else {
        const created = {
          id_chamada: generateId('CHM'),
          data: dateKey,
          id_escola,
          id_turma_proj,
          id_aula: id_aula || '',
          id_aluno: item.id_aluno,
          status: item.status,
        };
        db.Chamada.push(created);
        savedRecords.push(created);
      }
    }

    commitDemoDb(db);
    return clone(savedRecords);
  },

  // --- PONTOS MANUAIS ---
  async addManualPoints({ id_aluno, id_turma_proj, equipe, modo, quantidade, descricao, data }) {
    const qty = Math.abs(Number(quantidade));
    const desc = String(descricao || '').trim();
    if (!id_aluno || !qty || qty <= 0 || !desc) {
      throw new Error('Informe aluno, quantidade válida de pontos e justificativa obrigatória.');
    }

    const isBonus = modo === 'Bonificacao';
    const record = {
      id_lancamento: generateId('LANC'),
      data: String(data || getTodayISO()).slice(0, 10),
      id_aluno,
      id_turma_proj,
      equipe,
      tipo: isBonus ? 'Bonificacao' : 'Penalidade',
      origem_id: 'MANUAL',
      descricao: desc,
      pontos: isBonus ? qty : -qty,
    };

    if (isSheetsMode()) {
      return callAppsScript('addManualPoints', record);
    }

    const db = ensureDemoDb();
    db.Extrato_Pontos.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  // --- ATIVIDADES (CATÁLOGO DE JOGOS) ---
  async createActivity({ nome_atividade }) {
    const cleanName = String(nome_atividade || '').trim();
    if (!cleanName) throw new Error('Informe o nome da atividade.');

    const record = {
      id_atividade: generateId('ATV'),
      nome_atividade: cleanName,
    };

    if (isSheetsMode()) {
      return callAppsScript('createActivity', record);
    }

    const db = ensureDemoDb();
    const dup = db.Atividades.find(
      (a) => a.nome_atividade.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) throw new Error('Já existe uma atividade cadastrada com esse nome.');

    db.Atividades.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  async deleteActivity(id_atividade) {
    if (isSheetsMode()) {
      return callAppsScript('deleteActivity', { id_atividade });
    }
    const db = ensureDemoDb();
    const inUse = db.Modelos_Competicao.some((m) => m.id_atividade === id_atividade);
    if (inUse) {
      throw new Error(
        'Esta atividade está vinculada a um modelo de competição e não pode ser removida.'
      );
    }
    db.Atividades = db.Atividades.filter((a) => a.id_atividade !== id_atividade);
    commitDemoDb(db);
    return { deleted: id_atividade };
  },

  // --- MODELOS DE COMPETIÇÃO (IMUTÁVEIS) ---
  async createCompetitionModel({
    nome_competicao,
    id_atividade,
    nova_atividade = '',
    pts_1,
    pts_2,
    pts_3,
    pts_4,
  }) {
    const cleanName = String(nome_competicao || '').trim();
    const cleanNewAct = String(nova_atividade || '').trim();
    if (!cleanName || (!id_atividade && !cleanNewAct)) {
      throw new Error('Informe o nome da competição e a atividade vinculada.');
    }

    const modelPoints = {
      pts_1: Number(pts_1) || 0,
      pts_2: Number(pts_2) || 0,
      pts_3: Number(pts_3) || 0,
      pts_4: Number(pts_4) || 0,
    };
    if (
      modelPoints.pts_1 < 0 ||
      modelPoints.pts_2 < 0 ||
      modelPoints.pts_3 < 0 ||
      modelPoints.pts_4 < 0
    ) {
      throw new Error('As pontuações do modelo não podem ser negativas.');
    }

    if (isSheetsMode()) {
      let resolvedActivityId = id_atividade;
      if (cleanNewAct) {
        const createdAct = await callAppsScript('createActivity', {
          id_atividade: generateId('ATV'),
          nome_atividade: cleanNewAct,
        });
        resolvedActivityId = createdAct.id_atividade;
      }
      return callAppsScript('createCompetitionModel', {
        id_modelo: generateId('MOD'),
        nome_competicao: cleanName,
        id_atividade: resolvedActivityId,
        ...modelPoints,
        criado_em: getTodayISO(),
      });
    }

    const db = ensureDemoDb();
    let resolvedActivityId = id_atividade;
    if (cleanNewAct) {
      const existingAct = db.Atividades.find(
        (a) => a.nome_atividade.trim().toLowerCase() === cleanNewAct.toLowerCase()
      );
      if (existingAct) {
        throw new Error('Já existe uma atividade cadastrada com esse nome.');
      }
      const newAct = {
        id_atividade: generateId('ATV'),
        nome_atividade: cleanNewAct,
      };
      db.Atividades.push(newAct);
      resolvedActivityId = newAct.id_atividade;
    }

    const record = {
      id_modelo: generateId('MOD'),
      nome_competicao: cleanName,
      id_atividade: resolvedActivityId,
      ...modelPoints,
      criado_em: getTodayISO(),
    };

    db.Modelos_Competicao.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  // --- EXECUÇÕES DE COMPETIÇÃO (ATÔMICAS, COM REGRAS EXATAS E ESTORNO) ---
  async createModelAndExecuteCompetition({
    nome_competicao,
    id_atividade,
    nova_atividade = '',
    pts_1,
    pts_2,
    pts_3,
    pts_4,
    id_escola,
    id_turma_proj,
    data,
    resultado,
    assumeAllPresent = false,
  }) {
    const cleanName = String(nome_competicao || '').trim();
    const cleanNewAct = String(nova_atividade || '').trim();
    const dateKey = String(data || getTodayISO()).slice(0, 10);
    const podium = parsePodiumResult(resultado);

    if (!cleanName || (!id_atividade && !cleanNewAct)) {
      throw new Error('Informe o nome da competição e a atividade vinculada.');
    }
    if (!hasAnyParticipatingTeam(podium)) {
      throw new Error('Selecione ao menos uma equipe participante no pódio (nem todas ausentes).');
    }

    const modelPoints = {
      pts_1: Number(pts_1) || 0,
      pts_2: Number(pts_2) || 0,
      pts_3: Number(pts_3) || 0,
      pts_4: Number(pts_4) || 0,
    };
    if (
      modelPoints.pts_1 < 0 ||
      modelPoints.pts_2 < 0 ||
      modelPoints.pts_3 < 0 ||
      modelPoints.pts_4 < 0
    ) {
      throw new Error('As pontuações do modelo não podem ser negativas.');
    }

    const id_modelo = generateId('MOD');
    const id_execucao = generateId('EXE');
    const newActivityId = cleanNewAct ? generateId('ATV') : '';

    if (isSheetsMode()) {
      return callAppsScript('createModelAndExecuteCompetition', {
        id_atividade: cleanNewAct ? newActivityId : id_atividade,
        nova_atividade: cleanNewAct,
        id_modelo,
        nome_competicao: cleanName,
        ...modelPoints,
        criado_em: getTodayISO(),
        id_execucao,
        id_escola,
        id_turma_proj,
        data: dateKey,
        resultado_json: JSON.stringify(podium),
        assumeAllPresent,
      });
    }

    const db = ensureDemoDb();
    const { hasAttendance } = getAttendanceForClassDate(db.Chamada, id_turma_proj, dateKey);
    if (!hasAttendance && !assumeAllPresent) {
      throw new Error(
        'Não há chamada registrada para esta data. Registre a chamada ou confirme todos como presentes.'
      );
    }

    let resolvedActivityId = id_atividade;
    if (cleanNewAct) {
      const dupAct = db.Atividades.find(
        (a) => a.nome_atividade.trim().toLowerCase() === cleanNewAct.toLowerCase()
      );
      if (dupAct) {
        throw new Error('Já existe uma atividade cadastrada com esse nome.');
      }
      db.Atividades.push({ id_atividade: newActivityId, nome_atividade: cleanNewAct });
      resolvedActivityId = newActivityId;
    }

    const modelo = {
      id_modelo,
      nome_competicao: cleanName,
      id_atividade: resolvedActivityId,
      ...modelPoints,
      criado_em: getTodayISO(),
    };

    const execucao = {
      id_execucao,
      id_modelo,
      id_escola,
      id_turma_proj,
      data: dateKey,
      resultado_json: JSON.stringify(podium),
    };

    const { entries, summary } = calculateCompetitionLedgerEntries({
      id_execucao,
      data: dateKey,
      id_turma_proj,
      modelo,
      resultado: podium,
      alunos: db.Alunos,
      chamadas: db.Chamada,
      assumeAllPresent,
    });

    db.Modelos_Competicao.push(modelo);
    db.Execucoes_Competicao.push(execucao);
    db.Extrato_Pontos.push(...entries);
    commitDemoDb(db);

    return clone({ modelo, execucao, entries, summary });
  },

  async executeCompetition({
    id_modelo,
    id_escola,
    id_turma_proj,
    data,
    resultado,
    assumeAllPresent = false,
  }) {
    const dateKey = String(data || getTodayISO()).slice(0, 10);
    const podium = parsePodiumResult(resultado);
    if (!hasAnyParticipatingTeam(podium)) {
      throw new Error('Selecione ao menos uma equipe participante no pódio (nem todas ausentes).');
    }

    const id_execucao = generateId('EXE');

    if (isSheetsMode()) {
      return callAppsScript('executeCompetition', {
        id_execucao,
        id_modelo,
        id_escola,
        id_turma_proj,
        data: dateKey,
        resultado_json: JSON.stringify(podium),
        assumeAllPresent,
      });
    }

    const db = ensureDemoDb();
    const modelo = db.Modelos_Competicao.find((m) => m.id_modelo === id_modelo);
    if (!modelo) throw new Error('Modelo de competição não encontrado.');

    const check = canClassExecuteModel(db.Execucoes_Competicao, id_turma_proj, id_modelo);
    if (!check.allowed) {
      throw new Error(
        'Esta turma já executou este modelo de competição. Crie um novo modelo com nome distinto caso queira repetir a atividade.'
      );
    }

    const { hasAttendance } = getAttendanceForClassDate(db.Chamada, id_turma_proj, dateKey);
    if (!hasAttendance && !assumeAllPresent) {
      throw new Error(
        'Não há chamada registrada para esta data. Registre a chamada ou confirme todos como presentes.'
      );
    }

    const execucao = {
      id_execucao,
      id_modelo,
      id_escola,
      id_turma_proj,
      data: dateKey,
      resultado_json: JSON.stringify(podium),
    };

    const { entries, summary } = calculateCompetitionLedgerEntries({
      id_execucao,
      data: dateKey,
      id_turma_proj,
      modelo,
      resultado: podium,
      alunos: db.Alunos,
      chamadas: db.Chamada,
      assumeAllPresent,
    });

    db.Execucoes_Competicao.push(execucao);
    db.Extrato_Pontos.push(...entries);
    commitDemoDb(db);

    return clone({ execucao, entries, summary });
  },

  async updateCompetitionExecution({
    id_execucao,
    data,
    resultado,
    assumeAllPresent = false,
  }) {
    const dateKey = String(data || getTodayISO()).slice(0, 10);
    const podium = parsePodiumResult(resultado);
    if (!hasAnyParticipatingTeam(podium)) {
      throw new Error('Selecione ao menos uma equipe participante no pódio (nem todas ausentes).');
    }

    if (isSheetsMode()) {
      return callAppsScript('updateCompetitionExecution', {
        id_execucao,
        data: dateKey,
        resultado_json: JSON.stringify(podium),
        assumeAllPresent,
      });
    }

    const db = ensureDemoDb();
    const idx = db.Execucoes_Competicao.findIndex((ex) => ex.id_execucao === id_execucao);
    if (idx === -1) throw new Error('Execução de competição não encontrada.');

    const existing = db.Execucoes_Competicao[idx];
    const modelo = db.Modelos_Competicao.find((m) => m.id_modelo === existing.id_modelo);
    if (!modelo) throw new Error('Modelo de competição vinculado não encontrado.');

    // Capture historical ledger entries before reversal so transferred/archived participants keep eligibility
    const historicalEntries = db.Extrato_Pontos.filter(
      (l) => l.tipo === 'Competicao' && l.origem_id === id_execucao
    );

    // Estorno automático: remove todos os lançamentos anteriores dessa execução
    db.Extrato_Pontos = db.Extrato_Pontos.filter(
      (l) => !(l.tipo === 'Competicao' && l.origem_id === id_execucao)
    );

    const updatedExec = {
      ...existing,
      data: dateKey,
      resultado_json: JSON.stringify(podium),
    };
    db.Execucoes_Competicao[idx] = updatedExec;

    const { entries, summary } = calculateCompetitionLedgerEntries({
      id_execucao,
      data: dateKey,
      id_turma_proj: updatedExec.id_turma_proj,
      modelo,
      resultado: podium,
      alunos: db.Alunos,
      chamadas: db.Chamada,
      assumeAllPresent,
      historicalEntries,
    });

    db.Extrato_Pontos.push(...entries);
    commitDemoDb(db);

    return clone({ execucao: updatedExec, entries, summary });
  },

  async deleteCompetitionExecution(id_execucao) {
    if (isSheetsMode()) {
      return callAppsScript('deleteCompetitionExecution', { id_execucao });
    }

    const db = ensureDemoDb();
    const exists = db.Execucoes_Competicao.some((ex) => ex.id_execucao === id_execucao);
    if (!exists) throw new Error('Execução de competição não encontrada.');

    const removedCount = db.Extrato_Pontos.filter(
      (l) => l.tipo === 'Competicao' && l.origem_id === id_execucao
    ).length;

    db.Extrato_Pontos = db.Extrato_Pontos.filter(
      (l) => !(l.tipo === 'Competicao' && l.origem_id === id_execucao)
    );
    db.Execucoes_Competicao = db.Execucoes_Competicao.filter(
      (ex) => ex.id_execucao !== id_execucao
    );

    commitDemoDb(db);
    return { id_execucao, reversedLedgerEntries: removedCount };
  },

  // --- AULAS E PROGRESSO ---
  async createLesson({ titulo, imagem_url, descricao, pilulas, para_5_ano, para_6_a_9 }) {
    const cleanTitle = String(titulo || '').trim();
    if (!cleanTitle) throw new Error('Informe o nome da aula.');
    if (!para_5_ano && !para_6_a_9) {
      throw new Error('Selecione ao menos um segmento (5º Ano ou 6º ao 9º Ano).');
    }

    if (isSheetsMode()) {
      return callAppsScript('createLesson', {
        id_aula: generateId('AUL'),
        titulo: cleanTitle,
        imagem_url: String(imagem_url || '').trim(),
        descricao: String(descricao || '').trim(),
        pilulas_json: JSON.stringify(pilulas || []),
        para_5_ano: Boolean(para_5_ano),
        para_6_a_9: Boolean(para_6_a_9),
      });
    }

    const db = ensureDemoDb();
    const maxOrder = db.Aulas.reduce((max, a) => Math.max(max, Number(a.ordem) || 0), 0);
    const record = {
      id_aula: generateId('AUL'),
      ordem: maxOrder + 1,
      titulo: cleanTitle,
      imagem_url: String(imagem_url || '').trim(),
      descricao: String(descricao || '').trim(),
      pilulas_json: JSON.stringify(pilulas || []),
      para_5_ano: Boolean(para_5_ano),
      para_6_a_9: Boolean(para_6_a_9),
    };
    db.Aulas.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  async updateLesson(id_aula, { titulo, imagem_url, descricao, pilulas, para_5_ano, para_6_a_9 }) {
    const cleanTitle = String(titulo || '').trim();
    if (!cleanTitle) throw new Error('Informe o nome da aula.');
    if (!para_5_ano && !para_6_a_9) {
      throw new Error('Selecione ao menos um segmento (5º Ano ou 6º ao 9º Ano).');
    }

    const updates = {
      titulo: cleanTitle,
      imagem_url: String(imagem_url || '').trim(),
      descricao: String(descricao || '').trim(),
      pilulas_json: JSON.stringify(pilulas || []),
      para_5_ano: Boolean(para_5_ano),
      para_6_a_9: Boolean(para_6_a_9),
    };

    if (isSheetsMode()) {
      return callAppsScript('updateLesson', { id_aula, ...updates });
    }

    const db = ensureDemoDb();
    const idx = db.Aulas.findIndex((a) => a.id_aula === id_aula);
    if (idx === -1) throw new Error('Aula não encontrada.');
    db.Aulas[idx] = { ...db.Aulas[idx], ...updates };
    commitDemoDb(db);
    return clone(db.Aulas[idx]);
  },

  async reorderLessons(orderedIds) {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) return [];

    if (isSheetsMode()) {
      return callAppsScript('reorderLessons', { orderedIds });
    }

    const db = ensureDemoDb();
    const orderMap = new Map(orderedIds.map((id, index) => [id, index + 1]));
    db.Aulas = db.Aulas.map((a) => ({
      ...a,
      ordem: orderMap.get(a.id_aula) ?? a.ordem,
    })).sort((a, b) => Number(a.ordem) - Number(b.ordem));

    commitDemoDb(db);
    return clone(db.Aulas);
  },

  async toggleLessonProgress({
    id_aula,
    id_escola,
    id_turma_proj,
    concluida,
    data_conclusao = '',
  }) {
    const resolvedDate = concluida
      ? String(data_conclusao || getTodayISO()).slice(0, 10)
      : '';

    if (isSheetsMode()) {
      return callAppsScript('toggleLessonProgress', {
        id_aula,
        id_escola,
        id_turma_proj,
        concluida: Boolean(concluida),
        data_conclusao: resolvedDate,
      });
    }

    const db = ensureDemoDb();
    const existing = db.Aulas_Progresso.find(
      (p) => p.id_aula === id_aula && p.id_turma_proj === id_turma_proj
    );

    if (existing) {
      existing.concluida = Boolean(concluida);
      existing.data_conclusao = resolvedDate;
      existing.id_escola = id_escola;
      commitDemoDb(db);
      return clone(existing);
    }

    const created = {
      id_progresso: generateId('PRG'),
      id_aula,
      id_escola,
      id_turma_proj,
      concluida: Boolean(concluida),
      data_conclusao: resolvedDate,
    };
    db.Aulas_Progresso.push(created);
    commitDemoDb(db);
    return clone(created);
  },

  // --- AGENDA SEMANAL ---
  async saveWeeklySchedule(entriesInput) {
    const sanitized = (entriesInput || []).map((item, idx) => ({
      id_agenda: item.id_agenda || generateId('AGD'),
      dia_semana: String(item.dia_semana || '').toUpperCase(),
      tipo_registro: item.tipo_registro === 'ATIVIDADE_INTERNA' ? 'ATIVIDADE_INTERNA' : 'ESCOLA',
      ordem_escola: Number(item.ordem_escola) || 1,
      id_escola: item.tipo_registro === 'ATIVIDADE_INTERNA' ? '' : String(item.id_escola || ''),
      id_turma_proj:
        item.tipo_registro === 'ATIVIDADE_INTERNA' ? '' : String(item.id_turma_proj || ''),
      turno: item.tipo_registro === 'ATIVIDADE_INTERNA' ? '' : String(item.turno || 'Manhã'),
      tempo: item.tipo_registro === 'ATIVIDADE_INTERNA' ? '' : String(item.tempo || '').trim(),
      horario: String(item.horario || '').trim(),
      ordem_atendimento: Number(item.ordem_atendimento) || idx + 1,
      observacao: String(item.observacao || '').trim(),
    }));

    const conflictCheck = findWeeklyScheduleConflicts(sanitized);
    if (conflictCheck.hasConflicts) {
      const first = conflictCheck.conflicts[0];
      throw new Error(
        `Conflito na agenda: ${first.dia_semana} (${first.turno}) já possui duas turmas alocadas no ${first.tempo}.`
      );
    }

    if (isSheetsMode()) {
      return callAppsScript('saveWeeklySchedule', { entries: sanitized });
    }

    const db = ensureDemoDb();
    db.Agenda_Semanal = sanitized;
    commitDemoDb(db);
    return clone(sanitized);
  },

  // --- ATIVIDADES EXTRAS (EVENTOS INSTITUCIONAIS) ---
  async createExtraActivity({ nome, data, descricao }) {
    const cleanName = String(nome || '').trim();
    const cleanDate = String(data || '').slice(0, 10);
    const cleanDesc = String(descricao || '').trim();
    if (!cleanName || !cleanDate || !cleanDesc) {
      throw new Error('Informe nome, data e descrição da atividade extra.');
    }

    const record = {
      id_atividade_extra: generateId('EXT'),
      nome: cleanName,
      data: cleanDate,
      descricao: cleanDesc,
      criado_em: getTodayISO(),
    };

    if (isSheetsMode()) {
      return callAppsScript('createExtraActivity', record);
    }

    const db = ensureDemoDb();
    db.Atividades_Extras.push(record);
    commitDemoDb(db);
    return clone(record);
  },

  async updateExtraActivity(id_atividade_extra, { nome, data, descricao }) {
    const cleanName = String(nome || '').trim();
    const cleanDate = String(data || '').slice(0, 10);
    const cleanDesc = String(descricao || '').trim();
    if (!cleanName || !cleanDate || !cleanDesc) {
      throw new Error('Informe nome, data e descrição da atividade extra.');
    }

    const updates = { nome: cleanName, data: cleanDate, descricao: cleanDesc };

    if (isSheetsMode()) {
      return callAppsScript('updateExtraActivity', { id_atividade_extra, ...updates });
    }

    const db = ensureDemoDb();
    const idx = db.Atividades_Extras.findIndex(
      (a) => a.id_atividade_extra === id_atividade_extra
    );
    if (idx === -1) throw new Error('Atividade extra não encontrada.');
    db.Atividades_Extras[idx] = { ...db.Atividades_Extras[idx], ...updates };
    commitDemoDb(db);
    return clone(db.Atividades_Extras[idx]);
  },

  async deleteExtraActivity(id_atividade_extra) {
    if (isSheetsMode()) {
      return callAppsScript('deleteExtraActivity', { id_atividade_extra });
    }

    const db = ensureDemoDb();
    db.Atividades_Extras = db.Atividades_Extras.filter(
      (a) => a.id_atividade_extra !== id_atividade_extra
    );
    commitDemoDb(db);
    return { deleted: id_atividade_extra };
  },

  // --- ADMINISTRADORES ---
  async updateAdminUser({ id_usuario, nome_exibicao, nova_senha }) {
    const cleanDisplay = String(nome_exibicao || '').trim();
    if (!cleanDisplay) throw new Error('Informe o nome de exibição.');

    const payload = { id_usuario, nome_exibicao: cleanDisplay };
    if (nova_senha && String(nova_senha).trim().length > 0) {
      if (String(nova_senha).trim().length < 4) {
        throw new Error('A nova senha deve ter pelo menos 4 caracteres.');
      }
      payload.senha_hash = await sha256(String(nova_senha).trim());
    }

    let result;
    if (isSheetsMode()) {
      result = await callAppsScript('updateAdminUser', payload);
    } else {
      const db = ensureDemoDb();
      const idx = db.Usuarios.findIndex((u) => u.id_usuario === id_usuario);
      if (idx === -1) throw new Error('Usuário administrador não encontrado.');
      db.Usuarios[idx] = {
        ...db.Usuarios[idx],
        nome_exibicao: cleanDisplay,
        ...(payload.senha_hash ? { senha_hash: payload.senha_hash } : {}),
      };
      commitDemoDb(db);
      result = clone({
        id_usuario: db.Usuarios[idx].id_usuario,
        username: db.Usuarios[idx].username,
        nome_exibicao: db.Usuarios[idx].nome_exibicao,
        ativo: db.Usuarios[idx].ativo,
      });
    }

    // Update current localStorage session display name in BOTH Demo and Sheets mode
    const session = getStoredSession();
    if (session?.user?.id_usuario === id_usuario) {
      session.user.nome_exibicao = cleanDisplay;
      saveSession(session);
    }

    return result;
  },
};
