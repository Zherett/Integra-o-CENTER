import { TEAM_NAMES, WEEKDAYS } from './constants';
import { generateId, safeJsonParse } from './formatters';

export function getPointsForRank(modelo, rank) {
  const r = Number(rank);
  if (!modelo || !r || r <= 0) return 0;
  if (r === 1) return Number(modelo.pts_1) || 0;
  if (r === 2) return Number(modelo.pts_2) || 0;
  if (r === 3) return Number(modelo.pts_3) || 0;
  if (r === 4) return Number(modelo.pts_4) || 0;
  return 0;
}

export function parsePodiumResult(resultado_json) {
  const parsed = safeJsonParse(resultado_json, {});
  const normalized = {};
  for (const team of TEAM_NAMES) {
    const val = Number(parsed?.[team] ?? 0);
    normalized[team] = [0, 1, 2, 3, 4].includes(val) ? val : 0;
  }
  return normalized;
}

export function hasAnyParticipatingTeam(resultado) {
  const podium = parsePodiumResult(resultado);
  return TEAM_NAMES.some((t) => podium[t] > 0);
}

export function canClassExecuteModel(execucoes, id_turma_proj, id_modelo, excludeExecucaoId = null) {
  if (!id_turma_proj || !id_modelo) {
    return { allowed: false, existingExecution: null };
  }
  const existing = (execucoes || []).find(
    (ex) =>
      ex.id_turma_proj === id_turma_proj &&
      ex.id_modelo === id_modelo &&
      (!excludeExecucaoId || ex.id_execucao !== excludeExecucaoId)
  );
  return {
    allowed: !existing,
    existingExecution: existing || null,
  };
}

export function getAttendanceForClassDate(chamadas, id_turma_proj, data) {
  const dateKey = String(data || '').slice(0, 10);
  const records = (chamadas || []).filter(
    (c) => c.id_turma_proj === id_turma_proj && String(c.data || '').slice(0, 10) === dateKey
  );
  const attendanceByStudent = new Map();
  for (const rec of records) {
    attendanceByStudent.set(rec.id_aluno, rec.status);
  }
  return {
    hasAttendance: records.length > 0,
    records,
    attendanceByStudent,
  };
}

export function roundPoints(val) {
  return Math.round(Number(val) * 100) / 100;
}

/**
 * Resolves the exact participant roster for a competition execution:
 * - For a NEW execution: active students currently in id_turma_proj.
 * - For an EDITED execution (when historicalEntries is provided): preserves the historical
 *   participants who originally participated (had ledger entries or attendance on that date),
 *   so later transfers or archives do NOT strip points from past participants or reward newcomers.
 */
export function resolveCompetitionParticipants({
  id_turma_proj,
  data,
  alunos,
  chamadas,
  historicalEntries = null,
}) {
  const allStudents = alunos || [];
  const studentById = new Map(allStudents.map((a) => [a.id_aluno, a]));

  if (!Array.isArray(historicalEntries)) {
    return allStudents.filter((a) => a.id_turma_proj === id_turma_proj && a.status === 'Ativo');
  }

  const { records: dateCalls } = getAttendanceForClassDate(chamadas, id_turma_proj, data);
  const participantMap = new Map();

  // 1. Students who had attendance on that date in that class
  for (const rec of dateCalls) {
    const st = studentById.get(rec.id_aluno);
    if (st) {
      participantMap.set(st.id_aluno, st);
    }
  }

  // 2. Students who originally received points on this execution (even if later transferred/archived)
  for (const entry of historicalEntries) {
    const st = studentById.get(entry.id_aluno);
    if (st) {
      participantMap.set(st.id_aluno, {
        ...st,
        // Preserve team recorded at the time of the execution
        equipe: entry.equipe || st.equipe,
      });
    }
  }

  // 3. Fallback: if no attendance and no previous entries existed (e.g. previously all absent teams),
  // use active students currently in the class
  if (participantMap.size === 0) {
    for (const st of allStudents) {
      if (st.id_turma_proj === id_turma_proj && st.status === 'Ativo') {
        participantMap.set(st.id_aluno, st);
      }
    }
  }

  return Array.from(participantMap.values());
}

/**
 * Calculates exact Extrato_Pontos entries for a competition execution:
 * - Multiple teams sharing the same rank (tie) each receive 100% of that rank's points.
 * - Absent team (rank === 0) receives 0 points and generates NO ledger entries.
 * - Cross-referenced with Chamada on that date:
 *   - Presente (or assumeAllPresent when no call exists): 100% of team points.
 *   - Falta: 50% of team points.
 */
export function calculateCompetitionLedgerEntries({
  id_execucao,
  data,
  id_turma_proj,
  modelo,
  resultado,
  alunos,
  chamadas,
  assumeAllPresent = false,
  historicalEntries = null,
}) {
  const dateKey = String(data || '').slice(0, 10);
  const podium = parsePodiumResult(resultado);
  const participants = resolveCompetitionParticipants({
    id_turma_proj,
    data: dateKey,
    alunos,
    chamadas,
    historicalEntries,
  });

  const { hasAttendance, attendanceByStudent } = getAttendanceForClassDate(
    chamadas,
    id_turma_proj,
    dateKey
  );

  const entries = [];
  let presentCount = 0;
  let absentCount = 0;
  let totalPointsAwarded = 0;
  const absentTeams = TEAM_NAMES.filter((t) => podium[t] === 0);

  for (const aluno of participants) {
    const teamRank = podium[aluno.equipe] ?? 0;
    if (teamRank === 0) {
      continue;
    }

    const basePoints = getPointsForRank(modelo, teamRank);
    if (basePoints <= 0) {
      continue;
    }

    let isAbsent = false;
    if (hasAttendance) {
      isAbsent = attendanceByStudent.get(aluno.id_aluno) === 'Falta';
    } else if (!assumeAllPresent) {
      isAbsent = false;
    }

    const awardedPoints = isAbsent ? roundPoints(basePoints * 0.5) : roundPoints(basePoints);
    if (isAbsent) {
      absentCount += 1;
    } else {
      presentCount += 1;
    }
    totalPointsAwarded = roundPoints(totalPointsAwarded + awardedPoints);

    const compName = modelo?.nome_competicao || 'Competição';
    const suffix = isAbsent ? ` — ${teamRank}º Lugar (50% Falta)` : ` — ${teamRank}º Lugar`;

    entries.push({
      id_lancamento: generateId('LANC'),
      data: dateKey,
      id_aluno: aluno.id_aluno,
      id_turma_proj,
      equipe: aluno.equipe,
      tipo: 'Competicao',
      origem_id: id_execucao,
      descricao: `${compName}${suffix}`,
      pontos: awardedPoints,
    });
  }

  return {
    entries,
    summary: {
      hasAttendance,
      totalActiveStudents: participants.length,
      totalEntries: entries.length,
      presentCount,
      absentCount,
      absentTeams,
      totalPointsAwarded,
    },
  };
}

export function isLessonCompatibleWithClass(aula, turma) {
  if (!aula || !turma) return false;
  if (turma.segmento === '5_ANO') return Boolean(aula.para_5_ano);
  if (turma.segmento === '6_A_9_ANO') return Boolean(aula.para_6_a_9);
  return false;
}

export function getCompatibleClassesForLesson(aula, turmas, id_escola = null) {
  return (turmas || []).filter((t) => {
    if (t.ativa === false) return false;
    if (id_escola && t.id_escola !== id_escola) return false;
    return isLessonCompatibleWithClass(aula, t);
  });
}

export function getLessonSchoolProgress(aula, turmas, aulasProgresso, id_escola) {
  const compatible = getCompatibleClassesForLesson(aula, turmas, id_escola);
  const progressMap = new Map();

  for (const p of aulasProgresso || []) {
    if (p.id_aula === aula?.id_aula && (!id_escola || p.id_escola === id_escola)) {
      progressMap.set(p.id_turma_proj, p);
    }
  }

  const classes = compatible.map((turma) => {
    const rec = progressMap.get(turma.id_turma_proj);
    return {
      turma,
      concluida: Boolean(rec?.concluida),
      data_conclusao: rec?.data_conclusao || '',
      id_progresso: rec?.id_progresso || null,
    };
  });

  const completed = classes.filter((c) => c.concluida).length;
  const total = classes.length;
  const remaining = Math.max(0, total - completed);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    remaining,
    percent,
    classes,
  };
}

export function computeStudentPointsMap(extrato) {
  const map = new Map();
  for (const item of extrato || []) {
    const prev = map.get(item.id_aluno) || 0;
    map.set(item.id_aluno, roundPoints(prev + (Number(item.pontos) || 0)));
  }
  return map;
}

export function computeStudentAudit(id_aluno, extrato) {
  // Preserve reverse insertion order as deterministic tie-breaker for entries on the same date
  const indexed = (extrato || [])
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => entry.id_aluno === id_aluno)
    .sort((a, b) => {
      const dateCmp = String(b.entry.data || '').localeCompare(String(a.entry.data || ''));
      if (dateCmp !== 0) return dateCmp;
      return b.idx - a.idx;
    });

  const rows = indexed.map(({ entry }) => entry);

  let competicao = 0;
  let bonificacao = 0;
  let penalidade = 0;

  for (const r of rows) {
    const pts = Number(r.pontos) || 0;
    if (r.tipo === 'Competicao') competicao = roundPoints(competicao + pts);
    else if (r.tipo === 'Bonificacao') bonificacao = roundPoints(bonificacao + pts);
    else if (r.tipo === 'Penalidade') penalidade = roundPoints(penalidade + pts);
  }

  return {
    rows,
    totals: {
      competicao,
      bonificacao,
      penalidade,
      total: roundPoints(competicao + bonificacao + penalidade),
    },
  };
}

/**
 * Unified, mathematically consistent team scoreboard:
 * - Total team points ALWAYS include all students matching the scope (active + archived),
 *   so School1 + School2 === Global with zero discrepancy and archived history is never erased.
 * - `membros` counts active students in the scope, and `media` divides active student points
 *   by active member count so archived points do not distort active averages.
 */
export function computeTeamScores({ extrato, alunos, turmas, filters = {} }) {
  const { id_escola, id_turma_proj, serie_origem, segmento, data_inicio, data_fim } = filters;

  const totals = { Sparks: 0, Codex: 0, Nexus: 0, Logics: 0 };
  const activePoints = { Sparks: 0, Codex: 0, Nexus: 0, Logics: 0 };
  const memberCounts = { Sparks: 0, Codex: 0, Nexus: 0, Logics: 0 };

  const turmaMap = new Map((turmas || []).map((t) => [t.id_turma_proj, t]));
  const matchingStudents = (alunos || []).filter((a) => {
    if (id_escola && a.id_escola !== id_escola) return false;
    if (id_turma_proj && a.id_turma_proj !== id_turma_proj) return false;
    if (serie_origem && a.serie_origem !== serie_origem) return false;
    if (segmento) {
      const turma = turmaMap.get(a.id_turma_proj);
      if (!turma || turma.segmento !== segmento) return false;
    }
    return true;
  });

  const filteredExtrato = (extrato || []).filter((e) => {
    const d = String(e.data || '').slice(0, 10);
    if (data_inicio && d < data_inicio) return false;
    if (data_fim && d > data_fim) return false;
    return true;
  });

  const pointsByStudent = computeStudentPointsMap(filteredExtrato);

  for (const student of matchingStudents) {
    const pts = pointsByStudent.get(student.id_aluno) || 0;
    if (totals[student.equipe] !== undefined) {
      totals[student.equipe] = roundPoints(totals[student.equipe] + pts);
      if (student.status === 'Ativo') {
        memberCounts[student.equipe] += 1;
        activePoints[student.equipe] = roundPoints(activePoints[student.equipe] + pts);
      }
    }
  }

  return TEAM_NAMES.map((equipe) => ({
    equipe,
    pontos: totals[equipe],
    pontosAtivos: activePoints[equipe],
    membros: memberCounts[equipe],
    media: memberCounts[equipe] > 0 ? roundPoints(activePoints[equipe] / memberCounts[equipe]) : 0,
  })).sort((a, b) => b.pontos - a.pontos || a.equipe.localeCompare(b.equipe));
}

export function computeAttendanceRate(chamada, filters = {}) {
  const { id_escola, id_turma_proj, data_inicio, data_fim } = filters;
  const filtered = (chamada || []).filter((c) => {
    if (id_escola && c.id_escola !== id_escola) return false;
    if (id_turma_proj && c.id_turma_proj !== id_turma_proj) return false;
    const d = String(c.data || '').slice(0, 10);
    if (data_inicio && d < data_inicio) return false;
    if (data_fim && d > data_fim) return false;
    return true;
  });

  const total = filtered.length;
  const presentes = filtered.filter((c) => c.status === 'Presente').length;
  const faltas = total - presentes;
  const taxa = total > 0 ? Math.round((presentes / total) * 1000) / 10 : 0;

  return { total, presentes, faltas, taxa };
}

export function computeSchoolCurricularSummary(escolas, turmas, aulas, aulasProgresso) {
  return (escolas || [])
    .filter((e) => e.ativa !== false)
    .map((escola) => {
      const activeClasses = (turmas || []).filter(
        (t) => t.id_escola === escola.id_escola && t.ativa !== false
      );
      let totalSlots = 0;
      let completedSlots = 0;

      for (const aula of aulas || []) {
        const prog = getLessonSchoolProgress(aula, activeClasses, aulasProgresso, escola.id_escola);
        totalSlots += prog.total;
        completedSlots += prog.completed;
      }

      const percent = totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0;
      return {
        escola,
        turmasCount: activeClasses.length,
        totalSlots,
        completedSlots,
        pendingSlots: Math.max(0, totalSlots - completedSlots),
        percent,
      };
    });
}

// --- AGENDA SEMANAL ---

export function getTodayWeekdayId(referenceDate = new Date()) {
  const jsDay = referenceDate.getDay(); // 0=Dom, 1=Seg .. 5=Sex, 6=Sáb
  const found = WEEKDAYS.find((d) => d.jsDay === jsDay);
  return found ? found.id : null;
}

export function extractTimeSlotOrder(tempo) {
  const match = String(tempo || '').match(/(\d+)/);
  return match ? Number(match[1]) : 999;
}

/**
 * Detects scheduling conflicts on the same (dia_semana, turno, tempo) for school visits.
 * Since both admins attend the same class together simultaneously, two different classes
 * cannot occupy the exact same day + turn + time slot.
 */
export function findWeeklyScheduleConflicts(entries) {
  const buckets = new Map();

  for (const item of entries || []) {
    if (item.tipo_registro !== 'ESCOLA') continue;
    const dia = String(item.dia_semana || '').trim().toUpperCase();
    const turno = String(item.turno || '').trim();
    const tempo = String(item.tempo || '').trim().toUpperCase();
    if (!dia || !turno || !tempo) continue;

    const key = `${dia}__${turno}__${tempo}`;
    const list = buckets.get(key) || [];
    list.push(item);
    buckets.set(key, list);
  }

  const conflicts = [];
  const conflictIds = new Set();

  for (const list of buckets.values()) {
    if (list.length > 1) {
      const ids = list.map((x) => x.id_agenda);
      ids.forEach((id) => conflictIds.add(id));
      conflicts.push({
        dia_semana: list[0].dia_semana,
        turno: list[0].turno,
        tempo: list[0].tempo,
        ids,
      });
    }
  }

  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
    conflictIds,
  };
}

export function groupWeeklyScheduleByDay(entries, escolas, turmas) {
  const escolaMap = new Map((escolas || []).map((e) => [e.id_escola, e]));
  const turmaMap = new Map((turmas || []).map((t) => [t.id_turma_proj, t]));

  return WEEKDAYS.map((day) => {
    const dayRows = (entries || []).filter((e) => e.dia_semana === day.id);
    const internalEntries = dayRows
      .filter((e) => e.tipo_registro === 'ATIVIDADE_INTERNA')
      .sort((a, b) => (Number(a.ordem_atendimento) || 0) - (Number(b.ordem_atendimento) || 0));

    const schoolRows = dayRows.filter((e) => e.tipo_registro === 'ESCOLA');
    const schoolBuckets = new Map();

    for (const row of schoolRows) {
      const schoolKey = row.id_escola || '__SEM_ESCOLA__';
      if (!schoolBuckets.has(schoolKey)) {
        schoolBuckets.set(schoolKey, {
          id_escola: row.id_escola,
          escola: escolaMap.get(row.id_escola) || null,
          ordem_escola: Number(row.ordem_escola) || 999,
          items: [],
        });
      }
      const bucket = schoolBuckets.get(schoolKey);
      bucket.ordem_escola = Math.min(bucket.ordem_escola, Number(row.ordem_escola) || 999);
      const turma = turmaMap.get(row.id_turma_proj) || null;
      bucket.items.push({
        ...row,
        turma,
        isOrphan: !turma || turma.ativa === false,
      });
    }

    const schools = Array.from(schoolBuckets.values())
      .sort((a, b) => a.ordem_escola - b.ordem_escola)
      .map((bucket) => ({
        ...bucket,
        items: bucket.items.sort(
          (a, b) => (Number(a.ordem_atendimento) || 0) - (Number(b.ordem_atendimento) || 0)
        ),
      }));

    return {
      day,
      schools,
      internalEntries,
      isInternalOnly: schools.length === 0 && internalEntries.length > 0,
      totalClasses: schoolRows.length,
    };
  });
}

// --- RELATÓRIO DE ATIVIDADES (COMPILAÇÃO SEM REPETIÇÃO) ---

function formatLocalISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDate(isoDate, deltaDays) {
  const parts = String(isoDate || '').slice(0, 10).split('-').map(Number);
  const dt =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalISO(dt);
}

/**
 * Computes Monday (startDate) to Friday (endDate) ISO bounds for the week containing referenceIsoDate.
 */
export function getWeekBoundsMonFri(referenceIsoDate) {
  const parts = String(referenceIsoDate || '').slice(0, 10).split('-').map(Number);
  const dt =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  const jsDay = dt.getDay(); // 0=Dom, 1=Seg .. 6=Sáb
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + diffToMonday);
  const friday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 4);
  return {
    startDate: formatLocalISO(monday),
    endDate: formatLocalISO(friday),
  };
}

/**
 * Compiles a clean, deduplicated activity report for [startDate, endDate]:
 * - Each distinct Lesson appears ONCE with total application count + list of (date, school, class).
 * - Each distinct Competition Model appears ONCE with total executions + list of (date, school, class).
 * - Extra Activities in the date range are listed chronologically.
 */
export function compileActivityReport(db, { startDate, endDate, id_escola = '' } = {}) {
  const start = String(startDate || '').slice(0, 10);
  const end = String(endDate || '').slice(0, 10);
  const inRange = (d) => {
    const clean = String(d || '').slice(0, 10);
    if (!clean) return false;
    if (start && clean < start) return false;
    if (end && clean > end) return false;
    return true;
  };

  const escolaMap = new Map((db.Escolas || []).map((e) => [e.id_escola, e.nome_escola]));
  const turmaMap = new Map((db.Turmas_Projeto || []).map((t) => [t.id_turma_proj, t]));
  const aulaMap = new Map((db.Aulas || []).map((a) => [a.id_aula, a]));
  const modeloMap = new Map((db.Modelos_Competicao || []).map((m) => [m.id_modelo, m]));
  const atividadeMap = new Map((db.Atividades || []).map((a) => [a.id_atividade, a.nome_atividade]));

  const schoolsAttendedSet = new Set();

  // 1. Lessons applied in classroom (deduplicated per aula + turma + data across Aulas_Progresso & Chamada)
  const lessonBuckets = new Map();
  const seenLessonApps = new Set();

  const registerLessonApp = ({ id_aula, id_escola: appSchool, id_turma_proj, data }) => {
    if (!id_aula || !inRange(data)) return;
    const turma = turmaMap.get(id_turma_proj);
    const resolvedSchool = appSchool || turma?.id_escola || '';
    if (id_escola && resolvedSchool !== id_escola) return;

    const dateKey = String(data).slice(0, 10);
    const dedupKey = `${id_aula}__${id_turma_proj}__${dateKey}`;
    if (seenLessonApps.has(dedupKey)) return;
    seenLessonApps.add(dedupKey);

    if (resolvedSchool) schoolsAttendedSet.add(resolvedSchool);

    if (!lessonBuckets.has(id_aula)) {
      const aula = aulaMap.get(id_aula);
      const segmentos = [];
      if (aula?.para_5_ano) segmentos.push('5º Ano');
      if (aula?.para_6_a_9) segmentos.push('6º ao 9º Ano');
      lessonBuckets.set(id_aula, {
        id_aula,
        ordem: Number(aula?.ordem) || 999,
        titulo: aula?.titulo || 'Aula sem título',
        descricao: aula?.descricao || '',
        pilulas: safeJsonParse(aula?.pilulas_json, []),
        segmentos,
        aplicacoes: [],
      });
    }

    lessonBuckets.get(id_aula).aplicacoes.push({
      data: dateKey,
      id_escola: resolvedSchool,
      nome_escola: escolaMap.get(resolvedSchool) || 'Escola não informada',
      id_turma_proj,
      nome_turma: turma?.nome_turma || 'Turma não informada',
      turno: turma?.turno || '',
    });
  };

  for (const prog of db.Aulas_Progresso || []) {
    if (!prog.concluida) continue;
    registerLessonApp({
      id_aula: prog.id_aula,
      id_escola: prog.id_escola,
      id_turma_proj: prog.id_turma_proj,
      data: prog.data_conclusao,
    });
  }

  for (const call of db.Chamada || []) {
    if (!call.id_aula) continue;
    registerLessonApp({
      id_aula: call.id_aula,
      id_escola: call.id_escola,
      id_turma_proj: call.id_turma_proj,
      data: call.data,
    });
  }

  const lessons = Array.from(lessonBuckets.values())
    .map((bucket) => ({
      ...bucket,
      aplicacoes: bucket.aplicacoes.sort(
        (a, b) =>
          a.data.localeCompare(b.data) ||
          a.nome_escola.localeCompare(b.nome_escola) ||
          a.nome_turma.localeCompare(b.nome_turma)
      ),
      totalAplicacoes: bucket.aplicacoes.length,
    }))
    .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));

  // 2. Competitions executed in classroom (grouped by id_modelo so each appears ONCE)
  const compBuckets = new Map();
  for (const ex of db.Execucoes_Competicao || []) {
    if (!inRange(ex.data)) continue;
    if (id_escola && ex.id_escola !== id_escola) continue;
    if (ex.id_escola) schoolsAttendedSet.add(ex.id_escola);

    const modelo = modeloMap.get(ex.id_modelo);
    const turma = turmaMap.get(ex.id_turma_proj);
    const podium = parsePodiumResult(ex.resultado_json);
    const podiumParts = TEAM_NAMES.filter((t) => podium[t] > 0)
      .sort((a, b) => podium[a] - podium[b])
      .map((t) => `${podium[t]}º ${t}`);

    if (!compBuckets.has(ex.id_modelo)) {
      compBuckets.set(ex.id_modelo, {
        id_modelo: ex.id_modelo,
        nome_competicao: modelo?.nome_competicao || 'Competição',
        nome_atividade: modelo ? atividadeMap.get(modelo.id_atividade) || '' : '',
        aplicacoes: [],
      });
    }

    compBuckets.get(ex.id_modelo).aplicacoes.push({
      data: String(ex.data).slice(0, 10),
      id_escola: ex.id_escola,
      nome_escola: escolaMap.get(ex.id_escola) || 'Escola não informada',
      id_turma_proj: ex.id_turma_proj,
      nome_turma: turma?.nome_turma || 'Turma não informada',
      turno: turma?.turno || '',
      podiumResumo: podiumParts.join(' • '),
    });
  }

  const competitions = Array.from(compBuckets.values())
    .map((bucket) => ({
      ...bucket,
      aplicacoes: bucket.aplicacoes.sort(
        (a, b) =>
          a.data.localeCompare(b.data) ||
          a.nome_escola.localeCompare(b.nome_escola) ||
          a.nome_turma.localeCompare(b.nome_turma)
      ),
      totalAplicacoes: bucket.aplicacoes.length,
    }))
    .sort((a, b) => a.nome_competicao.localeCompare(b.nome_competicao));

  // 3. Extra Activities (institutional events in period)
  const extraActivities = (db.Atividades_Extras || [])
    .filter((ext) => inRange(ext.data))
    .sort((a, b) => String(a.data).localeCompare(String(b.data)) || a.nome.localeCompare(b.nome));

  return {
    period: { startDate: start, endDate: end },
    lessons,
    competitions,
    extraActivities,
    summary: {
      distinctLessons: lessons.length,
      totalLessonApplications: lessons.reduce((acc, l) => acc + l.totalAplicacoes, 0),
      distinctCompetitions: competitions.length,
      totalCompetitionApplications: competitions.reduce((acc, c) => acc + c.totalAplicacoes, 0),
      totalExtraActivities: extraActivities.length,
      schoolsAttended: schoolsAttendedSet.size,
    },
  };
}
