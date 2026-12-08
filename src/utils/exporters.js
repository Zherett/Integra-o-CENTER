import * as XLSX from 'xlsx';
import { SEGMENT_MAP, TURNO_LABELS } from './constants';
import { formatDateBR, getTodayISO } from './formatters';
import {
  computeStudentPointsMap,
  computeTeamScores,
  groupWeeklyScheduleByDay,
  isLessonCompatibleWithClass,
} from './rules';

/**
 * Prevents CSV / Excel Formula Injection (DDE / spreadsheet formula execution)
 * by prefixing an apostrophe to string values beginning with =, +, -, @, tab, or CR.
 * Pure numbers and booleans remain untouched typed values.
 */
export function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function sanitizeRows(rows) {
  if (!rows || rows.length === 0) {
    return [{ Aviso: 'Sem dados para os filtros selecionados' }];
  }
  return rows.map((row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = sanitizeSpreadsheetCell(v);
    }
    return out;
  });
}

function escapeCsvField(value) {
  const safe = String(sanitizeSpreadsheetCell(value));
  if (/[;"\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function rowsToCsv(rows) {
  const safeRows =
    rows && rows.length > 0 ? rows : [{ Aviso: 'Sem dados para os filtros selecionados' }];
  const headers = Object.keys(safeRows[0]);
  const lines = [headers.map(escapeCsvField).join(';')];
  for (const row of safeRows) {
    lines.push(headers.map((h) => escapeCsvField(row[h])).join(';'));
  }
  return lines.join('\r\n');
}

function autoWidthColumns(rows) {
  if (!rows || rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = Math.max(key.length, ...rows.map((r) => String(r[key] ?? '').length));
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportSheets({ sheets, filenameBase, format = 'xlsx' }) {
  const stamp = getTodayISO();

  if (format === 'csv') {
    const primary = sheets[0];
    const csv = rowsToCsv(primary.rows);
    // UTF-8 BOM guarantees accented Portuguese characters open cleanly in Microsoft Excel
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `${filenameBase}_${stamp}.csv`);
    return;
  }

  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const safeRows = sanitizeRows(sheet.rows);
    const ws = XLSX.utils.json_to_sheet(safeRows);
    ws['!cols'] = autoWidthColumns(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(wb, `${filenameBase}_${stamp}.xlsx`);
}

export function buildAttendanceReportRows(db, filters = {}) {
  const { id_escola, segmento, id_turma_proj, data_inicio, data_fim } = filters;
  const escolaMap = new Map(db.Escolas.map((e) => [e.id_escola, e.nome_escola]));
  const turmaMap = new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t]));

  const filteredStudents = db.Alunos.filter((a) => {
    if (a.status !== 'Ativo') return false;
    if (id_escola && a.id_escola !== id_escola) return false;
    if (id_turma_proj && a.id_turma_proj !== id_turma_proj) return false;
    const turma = turmaMap.get(a.id_turma_proj);
    if (segmento && turma?.segmento !== segmento) return false;
    return true;
  });

  const filteredCalls = db.Chamada.filter((c) => {
    const d = String(c.data || '').slice(0, 10);
    if (data_inicio && d < data_inicio) return false;
    if (data_fim && d > data_fim) return false;
    return true;
  });

  const statsByStudent = new Map();
  for (const c of filteredCalls) {
    const curr = statsByStudent.get(c.id_aluno) || { presentes: 0, faltas: 0 };
    if (c.status === 'Presente') curr.presentes += 1;
    else curr.faltas += 1;
    statsByStudent.set(c.id_aluno, curr);
  }

  return filteredStudents
    .map((aluno) => {
      const turma = turmaMap.get(aluno.id_turma_proj);
      const st = statsByStudent.get(aluno.id_aluno) || { presentes: 0, faltas: 0 };
      const total = st.presentes + st.faltas;
      const pct = total > 0 ? Math.round((st.presentes / total) * 1000) / 10 : 0;
      return {
        Aluno: aluno.nome_completo,
        Escola: escolaMap.get(aluno.id_escola) || '—',
        'Turma Projeto': turma?.nome_turma || '—',
        Segmento: turma?.segmento === '5_ANO' ? '5º Ano' : '6º ao 9º Ano',
        'Turma Origem': aluno.turma_origem,
        Série: aluno.serie_origem,
        Equipe: aluno.equipe,
        Presenças: st.presentes,
        Faltas: st.faltas,
        'Total Chamadas': total,
        'Frequência (%)': total > 0 ? `${pct}%` : 'Sem registros',
      };
    })
    .sort(
      (a, b) =>
        a.Escola.localeCompare(b.Escola) ||
        a['Turma Projeto'].localeCompare(b['Turma Projeto']) ||
        a.Aluno.localeCompare(b.Aluno)
    );
}

export function buildPerformanceReportData(db, filters = {}) {
  const { id_escola, segmento, id_turma_proj, data_inicio, data_fim } = filters;
  const escolaMap = new Map(db.Escolas.map((e) => [e.id_escola, e.nome_escola]));
  const turmaMap = new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t]));

  const filteredExtrato = db.Extrato_Pontos.filter((e) => {
    const d = String(e.data || '').slice(0, 10);
    if (data_inicio && d < data_inicio) return false;
    if (data_fim && d > data_fim) return false;
    return true;
  });

  const pointsMap = computeStudentPointsMap(filteredExtrato);

  const filteredStudents = db.Alunos.filter((a) => {
    if (a.status !== 'Ativo') return false;
    if (id_escola && a.id_escola !== id_escola) return false;
    if (id_turma_proj && a.id_turma_proj !== id_turma_proj) return false;
    const turma = turmaMap.get(a.id_turma_proj);
    if (segmento && turma?.segmento !== segmento) return false;
    return true;
  });

  const studentRows = filteredStudents
    .map((aluno) => {
      const turma = turmaMap.get(aluno.id_turma_proj);
      const pontos = pointsMap.get(aluno.id_aluno) || 0;
      return {
        Posição: 0,
        Aluno: aluno.nome_completo,
        Escola: escolaMap.get(aluno.id_escola) || '—',
        'Turma Projeto': turma?.nome_turma || '—',
        'Turma Origem': aluno.turma_origem,
        Série: aluno.serie_origem,
        Equipe: aluno.equipe,
        'Pontuação Total': pontos,
      };
    })
    .sort((a, b) => b['Pontuação Total'] - a['Pontuação Total'] || a.Aluno.localeCompare(b.Aluno))
    .map((row, idx) => ({ ...row, Posição: idx + 1 }));

  // Uses the exact same unified rule as Dashboard & Points so totals match 100%
  const teamScores = computeTeamScores({
    extrato: db.Extrato_Pontos,
    alunos: db.Alunos,
    turmas: db.Turmas_Projeto,
    filters: {
      id_escola: id_escola || undefined,
      id_turma_proj: id_turma_proj || undefined,
      segmento: segmento || undefined,
      data_inicio: data_inicio || undefined,
      data_fim: data_fim || undefined,
    },
  });

  const teamRows = teamScores.map((t, idx) => ({
    Posição: idx + 1,
    Equipe: t.equipe,
    'Alunos Ativos': t.membros,
    'Pontuação Total': t.pontos,
    'Média por Aluno Ativo': t.media,
  }));

  return { studentRows, teamRows };
}

export function buildLessonsReportRows(db, filters = {}) {
  const {
    id_escola,
    segmento,
    id_turma_proj,
    data_inicio,
    data_fim,
    includePendingWithDateFilter = true,
  } = filters;
  const escolaMap = new Map(db.Escolas.map((e) => [e.id_escola, e.nome_escola]));

  const activeTurmas = db.Turmas_Projeto.filter((t) => {
    if (t.ativa === false) return false;
    if (id_escola && t.id_escola !== id_escola) return false;
    if (segmento && t.segmento !== segmento) return false;
    if (id_turma_proj && t.id_turma_proj !== id_turma_proj) return false;
    return true;
  });

  const orderedAulas = [...db.Aulas].sort((a, b) => Number(a.ordem) - Number(b.ordem));
  const progressMap = new Map(
    db.Aulas_Progresso.map((p) => [`${p.id_aula}__${p.id_turma_proj}`, p])
  );
  const hasDateRange = Boolean(data_inicio || data_fim);

  const rows = [];
  for (const turma of activeTurmas) {
    for (const aula of orderedAulas) {
      if (!isLessonCompatibleWithClass(aula, turma)) continue;
      const prog = progressMap.get(`${aula.id_aula}__${turma.id_turma_proj}`);
      const concluida = Boolean(prog?.concluida);
      const dataConc = prog?.data_conclusao ? String(prog.data_conclusao).slice(0, 10) : '';

      if (hasDateRange) {
        if (!concluida && !includePendingWithDateFilter) continue;
        if (concluida) {
          if (data_inicio && (!dataConc || dataConc < data_inicio)) continue;
          if (data_fim && (!dataConc || dataConc > data_fim)) continue;
        }
      }

      rows.push({
        Escola: escolaMap.get(turma.id_escola) || '—',
        'Turma Projeto': turma.nome_turma,
        Segmento: turma.segmento === '5_ANO' ? '5º Ano' : '6º ao 9º Ano',
        Turno: turma.turno,
        'Ordem Aula': aula.ordem,
        Aula: aula.titulo,
        Status: concluida ? 'Concluída' : 'Pendente',
        'Data Conclusão': concluida ? formatDateBR(dataConc) : '—',
      });
    }
  }

  return rows;
}

export function exportAttendanceReport(db, filters, format = 'xlsx') {
  const rows = buildAttendanceReportRows(db, filters);
  exportSheets({
    sheets: [{ name: 'Frequencia', rows }],
    filenameBase: 'relatorio_frequencia_integracao_2027',
    format,
  });
}

export function exportPerformanceReport(db, filters, format = 'xlsx') {
  const { studentRows, teamRows } = buildPerformanceReportData(db, filters);
  exportSheets({
    sheets: [
      { name: 'Ranking_Alunos', rows: studentRows },
      { name: 'Ranking_Equipes', rows: teamRows },
    ],
    filenameBase: 'ranking_desempenho_integracao_2027',
    format,
  });
}

export function exportPerformanceTeamsCsv(db, filters) {
  const { teamRows } = buildPerformanceReportData(db, filters);
  exportSheets({
    sheets: [{ name: 'Ranking_Equipes', rows: teamRows }],
    filenameBase: 'ranking_equipes_integracao_2027',
    format: 'csv',
  });
}

export function exportLessonsReport(db, filters, format = 'xlsx') {
  const rows = buildLessonsReportRows(db, filters);
  exportSheets({
    sheets: [{ name: 'Execucao_Aulas', rows }],
    filenameBase: 'relatorio_execucao_aulas_integracao_2027',
    format,
  });
}

export function buildWeeklyScheduleReportRows(db) {
  const grouped = groupWeeklyScheduleByDay(
    db.Agenda_Semanal || [],
    db.Escolas || [],
    db.Turmas_Projeto || []
  );
  const rows = [];

  for (const dayBlock of grouped) {
    if (dayBlock.schools.length === 0 && dayBlock.internalEntries.length === 0) {
      rows.push({
        'Dia da Semana': dayBlock.day.upperLabel,
        'Escola / Atividade': 'Sem programação definida',
        Turno: '—',
        Turma: '—',
        Segmento: '—',
        Tempo: '—',
        Horário: '—',
        Observação: '',
      });
      continue;
    }

    for (const sch of dayBlock.schools) {
      for (const item of sch.items) {
        rows.push({
          'Dia da Semana': dayBlock.day.upperLabel,
          'Escola / Atividade': sch.escola?.nome_escola || 'Escola removida',
          Turno: TURNO_LABELS[item.turno] || item.turno || '—',
          Turma: item.turma?.nome_turma || 'Turma não encontrada',
          Segmento: item.turma ? SEGMENT_MAP[item.turma.segmento]?.label || '' : '—',
          Tempo: item.tempo || '—',
          Horário: item.horario || '—',
          Observação: item.observacao || '',
        });
      }
    }

    for (const internal of dayBlock.internalEntries) {
      rows.push({
        'Dia da Semana': dayBlock.day.upperLabel,
        'Escola / Atividade': internal.observacao || 'Atividade no Prédio / Outras atividades',
        Turno: '—',
        Turma: '—',
        Segmento: '—',
        Tempo: internal.tempo || '—',
        Horário: internal.horario || '—',
        Observação: 'Atividade Interna',
      });
    }
  }

  return rows;
}

export function exportWeeklyScheduleReport(db, format = 'xlsx') {
  const rows = buildWeeklyScheduleReportRows(db);
  exportSheets({
    sheets: [{ name: 'Agenda_Semanal', rows }],
    filenameBase: 'agenda_semanal_integracao_2027',
    format,
  });
}
