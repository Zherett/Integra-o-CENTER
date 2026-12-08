import { beforeEach, describe, expect, it } from 'vitest';
import { api, normalizeSheetsData } from '../src/services/api';
import { sha256Sync } from '../src/utils/crypto';
import {
  buildActivityReportDocxBlob,
  buildActivityReportPdfDoc,
} from '../src/utils/documentExporters';
import {
  buildPerformanceReportData,
  buildWeeklyScheduleReportRows,
  rowsToCsv,
  sanitizeSpreadsheetCell,
} from '../src/utils/exporters';
import {
  calculateCompetitionLedgerEntries,
  canClassExecuteModel,
  compileActivityReport,
  computeStudentAudit,
  computeStudentPointsMap,
  computeTeamScores,
  findWeeklyScheduleConflicts,
  getLessonSchoolProgress,
  getWeekBoundsMonFri,
  groupWeeklyScheduleByDay,
  isLessonCompatibleWithClass,
} from '../src/utils/rules';

// Minimal localStorage mock for Node Vitest environment
const memoryStorage = (() => {
  let store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
  };
})();

globalThis.localStorage = memoryStorage;

describe('Motor de Regras Matemáticas — Projeto Integração 2027', () => {
  beforeEach(async () => {
    memoryStorage.clear();
    await api.resetDemoData();
  });

  it('gera SHA-256 exato para senha padrão 123456', () => {
    expect(sha256Sync('123456')).toBe(
      '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92'
    );
  });

  it('aplica empates com pontuação integral e equipe ausente com 0 pts sem gerar lançamentos', () => {
    const modelo = {
      id_modelo: 'MOD_TEST',
      nome_competicao: 'Teste Empate',
      pts_1: 100,
      pts_2: 80,
      pts_3: 60,
      pts_4: 40,
    };
    const alunos = [
      { id_aluno: 'A1', id_turma_proj: 'T1', equipe: 'Sparks', status: 'Ativo' },
      { id_aluno: 'A2', id_turma_proj: 'T1', equipe: 'Codex', status: 'Ativo' },
      { id_aluno: 'A3', id_turma_proj: 'T1', equipe: 'Nexus', status: 'Ativo' },
      { id_aluno: 'A4', id_turma_proj: 'T1', equipe: 'Logics', status: 'Ativo' },
      { id_aluno: 'A5', id_turma_proj: 'T1', equipe: 'Sparks', status: 'Arquivado' },
    ];
    const chamadas = [
      { id_turma_proj: 'T1', data: '2027-03-10', id_aluno: 'A1', status: 'Presente' },
      { id_turma_proj: 'T1', data: '2027-03-10', id_aluno: 'A2', status: 'Presente' },
      { id_turma_proj: 'T1', data: '2027-03-10', id_aluno: 'A3', status: 'Falta' },
      { id_turma_proj: 'T1', data: '2027-03-10', id_aluno: 'A4', status: 'Presente' },
    ];

    // Empate em 1º (Sparks e Codex = 100 pts cada), Nexus em 2º com Falta (50% de 80 = 40 pts), Logics Ausente (0 pts, sem lançamento)
    const { entries, summary } = calculateCompetitionLedgerEntries({
      id_execucao: 'EXE_TEST',
      data: '2027-03-10',
      id_turma_proj: 'T1',
      modelo,
      resultado: { Sparks: 1, Codex: 1, Nexus: 2, Logics: 0 },
      alunos,
      chamadas,
    });

    expect(entries).toHaveLength(3); // A4 (Logics ausente) e A5 (Arquivado) não geram lançamento
    expect(entries.find((e) => e.id_aluno === 'A1').pontos).toBe(100);
    expect(entries.find((e) => e.id_aluno === 'A2').pontos).toBe(100);
    expect(entries.find((e) => e.id_aluno === 'A3').pontos).toBe(40); // 50% de 80 pts
    expect(entries.find((e) => e.id_aluno === 'A4')).toBeUndefined();
    expect(summary.absentTeams).toEqual(['Logics']);
    expect(summary.totalPointsAwarded).toBe(240);
  });

  it('bloqueia repetição do mesmo modelo de competição na mesma turma', async () => {
    const db = await api.fetchAllData();
    // Seed já executou MOD_01 na TRM_01
    expect(canClassExecuteModel(db.Execucoes_Competicao, 'TRM_01', 'MOD_01').allowed).toBe(false);
    // Mas TRM_02 ainda pode executar MOD_01
    expect(canClassExecuteModel(db.Execucoes_Competicao, 'TRM_02', 'MOD_01').allowed).toBe(true);

    await expect(
      api.executeCompetition({
        id_modelo: 'MOD_01',
        id_escola: 'ESC_01',
        id_turma_proj: 'TRM_01',
        data: '2027-04-01',
        resultado: { Sparks: 1, Codex: 2, Nexus: 3, Logics: 4 },
        assumeAllPresent: true,
      })
    ).rejects.toThrow(/já executou este modelo/i);
  });

  it('estorna pontos automaticamente ao editar e ao excluir uma competição', async () => {
    const before = await api.fetchAllData();
    const initialExecEntries = before.Extrato_Pontos.filter(
      (e) => e.tipo === 'Competicao' && e.origem_id === 'EXE_01'
    );
    expect(initialExecEntries.length).toBeGreaterThan(0);

    // Editar EXE_01 colocando todas as equipes em Ausente exceto Logics em 1º
    await api.updateCompetitionExecution({
      id_execucao: 'EXE_01',
      data: before.Execucoes_Competicao.find((x) => x.id_execucao === 'EXE_01').data,
      resultado: { Sparks: 0, Codex: 0, Nexus: 0, Logics: 1 },
      assumeAllPresent: false,
    });

    const afterEdit = await api.fetchAllData();
    const editedEntries = afterEdit.Extrato_Pontos.filter(
      (e) => e.tipo === 'Competicao' && e.origem_id === 'EXE_01'
    );
    // Apenas ALU_06 (Logics em TRM_01) deve receber 100 pts; Sparks/Codex/Nexus foram estornados
    expect(editedEntries).toHaveLength(1);
    expect(editedEntries[0].id_aluno).toBe('ALU_06');
    expect(editedEntries[0].pontos).toBe(100);

    // Excluir EXE_01 -> todos lançamentos da execução devem sumir e modelo fica liberado
    await api.deleteCompetitionExecution('EXE_01');
    const afterDelete = await api.fetchAllData();
    expect(
      afterDelete.Extrato_Pontos.filter((e) => e.origem_id === 'EXE_01')
    ).toHaveLength(0);
    expect(
      canClassExecuteModel(afterDelete.Execucoes_Competicao, 'TRM_01', 'MOD_01').allowed
    ).toBe(true);
  });

  it('evita duplicidade na Chamada ao salvar duas vezes para a mesma turma e data', async () => {
    const date = '2027-05-20';
    await api.saveAttendanceBatch({
      data: date,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_01',
      id_aula: 'AUL_01',
      registros: [
        { id_aluno: 'ALU_01', status: 'Presente' },
        { id_aluno: 'ALU_02', status: 'Falta' },
      ],
    });

    await api.saveAttendanceBatch({
      data: date,
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_01',
      id_aula: 'AUL_02',
      registros: [
        { id_aluno: 'ALU_01', status: 'Falta' },
        { id_aluno: 'ALU_02', status: 'Presente' },
      ],
    });

    const db = await api.fetchAllData();
    const rows = db.Chamada.filter((c) => c.id_turma_proj === 'TRM_01' && c.data === date);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id_aluno === 'ALU_01').status).toBe('Falta');
    expect(rows.find((r) => r.id_aluno === 'ALU_02').status).toBe('Presente');
    expect(rows[0].id_aula).toBe('AUL_02');
  });

  it('preserva 100% do saldo e extrato do aluno após transferência entre escolas', async () => {
    const before = await api.fetchAllData();
    const saldoAntes = computeStudentPointsMap(before.Extrato_Pontos).get('ALU_01');
    const auditAntes = computeStudentAudit('ALU_01', before.Extrato_Pontos);

    expect(saldoAntes).toBeGreaterThan(0);

    await api.transferStudent({
      id_aluno: 'ALU_01',
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_04',
      turma_origem: '5º Ano B',
      serie_origem: '5º',
    });

    const after = await api.fetchAllData();
    const moved = after.Alunos.find((a) => a.id_aluno === 'ALU_01');
    const saldoDepois = computeStudentPointsMap(after.Extrato_Pontos).get('ALU_01');
    const auditDepois = computeStudentAudit('ALU_01', after.Extrato_Pontos);

    expect(moved.id_escola).toBe('ESC_02');
    expect(moved.id_turma_proj).toBe('TRM_04');
    expect(saldoDepois).toBe(saldoAntes);
    expect(auditDepois.rows).toHaveLength(auditAntes.rows.length);
  });

  it('filtra estritamente as turmas compatíveis com o segmento da aula', async () => {
    const db = await api.fetchAllData();
    const aulaSo5 = db.Aulas.find((a) => a.id_aula === 'AUL_02'); // para_5_ano=true, para_6_a_9=false
    const aulaSo6a9 = db.Aulas.find((a) => a.id_aula === 'AUL_03'); // para_5_ano=false, para_6_a_9=true

    const turma5 = db.Turmas_Projeto.find((t) => t.id_turma_proj === 'TRM_01');
    const turma6a9 = db.Turmas_Projeto.find((t) => t.id_turma_proj === 'TRM_02');

    expect(isLessonCompatibleWithClass(aulaSo5, turma5)).toBe(true);
    expect(isLessonCompatibleWithClass(aulaSo5, turma6a9)).toBe(false);
    expect(isLessonCompatibleWithClass(aulaSo6a9, turma5)).toBe(false);
    expect(isLessonCompatibleWithClass(aulaSo6a9, turma6a9)).toBe(true);

    const progEsc1Aula5 = getLessonSchoolProgress(
      aulaSo5,
      db.Turmas_Projeto,
      db.Aulas_Progresso,
      'ESC_01'
    );
    expect(progEsc1Aula5.total).toBe(1); // apenas TRM_01 (5º Ano A) na ESC_01
    expect(progEsc1Aula5.completed).toBe(1);
    expect(progEsc1Aula5.remaining).toBe(0);
  });

  it('registra bonificações (+) e penalidades (-) corretamente no extrato e auditoria do aluno', async () => {
    const before = await api.fetchAllData();
    const initialTotal = computeStudentAudit('ALU_06', before.Extrato_Pontos).totals.total;

    await api.addManualPoints({
      id_aluno: 'ALU_06',
      id_turma_proj: 'TRM_01',
      equipe: 'Logics',
      modo: 'Bonificacao',
      quantidade: 35,
      data: '2027-06-01',
      descricao: 'Destaque colaborativo',
    });

    await api.addManualPoints({
      id_aluno: 'ALU_06',
      id_turma_proj: 'TRM_01',
      equipe: 'Logics',
      modo: 'Penalidade',
      quantidade: 10,
      data: '2027-06-02',
      descricao: 'Atraso na devolução do kit',
    });

    const after = await api.fetchAllData();
    const audit = computeStudentAudit('ALU_06', after.Extrato_Pontos);
    expect(audit.totals.total).toBe(initialTotal + 25);
    expect(audit.totals.bonificacao).toBe(35);
    expect(audit.totals.penalidade).toBe(-10);
  });

  it('reordena aulas mantendo sequência contínua 1..N e permite alterar senha de admin', async () => {
    const db = await api.fetchAllData();
    const originalIds = [...db.Aulas]
      .sort((a, b) => a.ordem - b.ordem)
      .map((a) => a.id_aula);
    const reversed = [...originalIds].reverse();

    const updated = await api.reorderLessons(reversed);
    expect(updated.map((a) => a.id_aula)).toEqual(reversed);
    expect(updated.map((a) => a.ordem)).toEqual([1, 2, 3, 4, 5]);

    await api.updateAdminUser({
      id_usuario: 'USR_01',
      nome_exibicao: 'Coordenador Atualizado',
      nova_senha: 'novaSenha2027',
    });

    await expect(api.login('admin1', '123456')).rejects.toThrow(/inválidos/i);
    const session = await api.login('admin1', 'novaSenha2027');
    expect(session.user.nome_exibicao).toBe('Coordenador Atualizado');
  });

  it('mantém consistência exata de pontuação de equipes entre Dashboard, filtro por Escola e Relatório', async () => {
    const db = await api.fetchAllData();
    const globalScores = computeTeamScores({
      extrato: db.Extrato_Pontos,
      alunos: db.Alunos,
      turmas: db.Turmas_Projeto,
    });
    const esc1Scores = computeTeamScores({
      extrato: db.Extrato_Pontos,
      alunos: db.Alunos,
      turmas: db.Turmas_Projeto,
      filters: { id_escola: 'ESC_01' },
    });
    const esc2Scores = computeTeamScores({
      extrato: db.Extrato_Pontos,
      alunos: db.Alunos,
      turmas: db.Turmas_Projeto,
      filters: { id_escola: 'ESC_02' },
    });
    const reportData = buildPerformanceReportData(db);

    for (const eq of ['Sparks', 'Codex', 'Nexus', 'Logics']) {
      const g = globalScores.find((t) => t.equipe === eq).pontos;
      const s1 = esc1Scores.find((t) => t.equipe === eq).pontos;
      const s2 = esc2Scores.find((t) => t.equipe === eq).pontos;
      const r = reportData.teamRows.find((t) => t.Equipe === eq)['Pontuação Total'];

      expect(s1 + s2).toBe(g);
      expect(r).toBe(g);
    }
  });

  it('preserva snapshot histórico de participantes ao editar competição após transferência ou arquivamento', async () => {
    const initial = await api.fetchAllData();
    const exec = initial.Execucoes_Competicao.find((x) => x.id_execucao === 'EXE_01');

    // Transferir ALU_01 (Sparks, estava na TRM_01) para ESC_02 e arquivar ALU_03 (Codex)
    await api.transferStudent({
      id_aluno: 'ALU_01',
      id_escola: 'ESC_02',
      id_turma_proj: 'TRM_04',
    });
    await api.archiveStudent('ALU_03');

    // Matricular um aluno novo na TRM_01 depois da competição
    const [newStudent] = await api.createStudentsBatch([
      {
        nome_completo: 'Aluno Recém Chegado',
        id_escola: 'ESC_01',
        id_turma_proj: 'TRM_01',
        turma_origem: '5º Ano A',
        serie_origem: '5º',
        equipe: 'Sparks',
      },
    ]);

    // Editar pódio da EXE_01 (Sparks agora em 2º = 80 pts, Codex em 1º = 100 pts)
    await api.updateCompetitionExecution({
      id_execucao: 'EXE_01',
      data: exec.data,
      resultado: { Sparks: 2, Codex: 1, Nexus: 3, Logics: 4 },
      assumeAllPresent: false,
    });

    const after = await api.fetchAllData();
    const entries = after.Extrato_Pontos.filter(
      (l) => l.tipo === 'Competicao' && l.origem_id === 'EXE_01'
    );

    // ALU_01 (transferido depois) e ALU_03 (arquivado depois) mantêm sua participação recalculada
    expect(entries.find((e) => e.id_aluno === 'ALU_01')?.pontos).toBe(80);
    expect(entries.find((e) => e.id_aluno === 'ALU_03')?.pontos).toBe(100);
    // Aluno recém chegado NÃO ganha pontos retroativamente
    expect(entries.find((e) => e.id_aluno === newStudent.id_aluno)).toBeUndefined();
  });

  it('bloqueia pódio com todas as equipes ausentes e cria modelo+execução atomicamente sem órfãos', async () => {
    await expect(
      api.executeCompetition({
        id_modelo: 'MOD_01',
        id_escola: 'ESC_01',
        id_turma_proj: 'TRM_02',
        data: '2027-07-01',
        resultado: { Sparks: 0, Codex: 0, Nexus: 0, Logics: 0 },
        assumeAllPresent: true,
      })
    ).rejects.toThrow(/ao menos uma equipe participante/i);

    // Falha por nome de atividade duplicado NÃO deve deixar modelo órfão
    const modelsBefore = (await api.fetchAllData()).Modelos_Competicao.length;
    await expect(
      api.createModelAndExecuteCompetition({
        nome_competicao: 'Competição Teste Falha',
        id_atividade: '',
        nova_atividade: 'Jogo da Memória Lógica', // já existe no seed
        pts_1: 100,
        pts_2: 80,
        pts_3: 60,
        pts_4: 40,
        id_escola: 'ESC_01',
        id_turma_proj: 'TRM_02',
        data: '2027-07-01',
        resultado: { Sparks: 1, Codex: 2, Nexus: 3, Logics: 4 },
        assumeAllPresent: true,
      })
    ).rejects.toThrow(/Já existe uma atividade/i);

    const modelsAfter = (await api.fetchAllData()).Modelos_Competicao.length;
    expect(modelsAfter).toBe(modelsBefore);
  });

  it('normaliza strings booleanas/numéricas do Google Sheets e sanitiza Formula Injection em CSV', () => {
    const normalized = normalizeSheetsData({
      Aulas: [{ id_aula: 'A1', ordem: '3', para_5_ano: 'TRUE', para_6_a_9: 'FALSE' }],
      Aulas_Progresso: [{ id_progresso: 'P1', concluida: 'FALSE' }],
      Extrato_Pontos: [{ id_lancamento: 'L1', pontos: '50' }],
    });

    expect(normalized.Aulas[0].ordem).toBe(3);
    expect(normalized.Aulas[0].para_5_ano).toBe(true);
    expect(normalized.Aulas[0].para_6_a_9).toBe(false);
    expect(normalized.Aulas_Progresso[0].concluida).toBe(false);
    expect(normalized.Extrato_Pontos[0].pontos).toBe(50);

    expect(sanitizeSpreadsheetCell('=HYPERLINK("http://evil")')).toBe('\'=HYPERLINK("http://evil")');
    expect(sanitizeSpreadsheetCell('+100')).toBe("'+100");
    expect(sanitizeSpreadsheetCell(-15)).toBe(-15); // números puros permanecem numéricos
    expect(rowsToCsv([{ Nome: '=CMD()', Pontos: 100 }])).toContain("'=CMD();100");
  });

  it('agrupa agenda semanal respeitando ordem das escolas/turmas, detecta conflito (dia+turno+tempo) e salva atomicamente', async () => {
    const db = await api.fetchAllData();
    const grouped = groupWeeklyScheduleByDay(db.Agenda_Semanal, db.Escolas, db.Turmas_Projeto);
    expect(grouped).toHaveLength(5); // Segunda a Sexta

    // Quinta no seed possui 2 escolas ordenadas (ESC_01 primeiro, ESC_02 segundo)
    const quinta = grouped.find((d) => d.day.id === 'QUINTA');
    expect(quinta.schools).toHaveLength(2);
    expect(quinta.schools[0].id_escola).toBe('ESC_01');
    expect(quinta.schools[1].id_escola).toBe('ESC_02');

    // Sexta no seed é Atividade Interna
    const sexta = grouped.find((d) => d.day.id === 'SEXTA');
    expect(sexta.isInternalOnly).toBe(true);
    expect(sexta.internalEntries[0].observacao).toMatch(/Atividade no Prédio/i);

    // Conflito: duas turmas na mesma SEGUNDA + Manhã + 1º TEMPO deve ser bloqueado
    const conflictingEntries = [
      {
        id_agenda: 'C1',
        dia_semana: 'SEGUNDA',
        tipo_registro: 'ESCOLA',
        ordem_escola: 1,
        id_escola: 'ESC_01',
        id_turma_proj: 'TRM_01',
        turno: 'Manhã',
        tempo: '1º TEMPO',
        horario: '07:30 - 08:20',
        ordem_atendimento: 1,
      },
      {
        id_agenda: 'C2',
        dia_semana: 'SEGUNDA',
        tipo_registro: 'ESCOLA',
        ordem_escola: 1,
        id_escola: 'ESC_01',
        id_turma_proj: 'TRM_02',
        turno: 'Manhã',
        tempo: '1º TEMPO',
        horario: '07:30 - 08:20',
        ordem_atendimento: 2,
      },
    ];
    expect(findWeeklyScheduleConflicts(conflictingEntries).hasConflicts).toBe(true);
    await expect(api.saveWeeklySchedule(conflictingEntries)).rejects.toThrow(/Conflito na agenda/i);

    // Mesmo tempo em turnos diferentes (Manhã vs Tarde) é permitido e salva normalmente
    const validEntries = [
      conflictingEntries[0],
      { ...conflictingEntries[1], turno: 'Tarde', horario: '13:30 - 14:20' },
    ];
    await api.saveWeeklySchedule(validEntries);
    const updatedDb = await api.fetchAllData();
    expect(updatedDb.Agenda_Semanal).toHaveLength(2);
    expect(buildWeeklyScheduleReportRows(updatedDb).length).toBeGreaterThanOrEqual(2);
  });

  it('migra localStorage antigo (11 abas sem Agenda_Semanal) sem apagar dados existentes', async () => {
    const db = await api.fetchAllData();
    await api.createSchool({ nome_escola: 'EMEF Escola Preservada' });
    const raw = JSON.parse(globalThis.localStorage.getItem('pi2027_demo_db_v1'));
    delete raw.Agenda_Semanal;
    globalThis.localStorage.setItem('pi2027_demo_db_v1', JSON.stringify(raw));

    const migrated = await api.fetchAllData();
    expect(Array.isArray(migrated.Agenda_Semanal)).toBe(true);
    expect(migrated.Agenda_Semanal.length).toBeGreaterThan(0);
    expect(migrated.Escolas.some((e) => e.nome_escola === 'EMEF Escola Preservada')).toBe(true);
    expect(migrated.Escolas.length).toBe(db.Escolas.length + 1);
  });

  it('compila relatório de atividades sem repetição (agrupando turmas/datas), inclui competições e atividades extras e calcula semana Seg-Sex', async () => {
    // 2027-03-10 é quarta-feira -> Seg = 2027-03-08, Sex = 2027-03-12
    expect(getWeekBoundsMonFri('2027-03-10')).toEqual({
      startDate: '2027-03-08',
      endDate: '2027-03-12',
    });
    // 2027-03-14 é domingo -> pertence à semana Seg 2027-03-08 a Sex 2027-03-12
    expect(getWeekBoundsMonFri('2027-03-14')).toEqual({
      startDate: '2027-03-08',
      endDate: '2027-03-12',
    });

    // Registrar uma atividade extra e testar CRUD
    const createdExtra = await api.createExtraActivity({
      nome: 'Palestra de Robótica na Secretaria',
      data: '2027-03-11',
      descricao: 'Apresentação de boas práticas do Projeto Integração.',
    });
    await api.updateExtraActivity(createdExtra.id_atividade_extra, {
      nome: 'Palestra de Robótica Atualizada',
      data: '2027-03-11',
      descricao: 'Descrição atualizada para o relatório.',
    });

    const db = await api.fetchAllData();
    // No seed, AUL_01 foi aplicada em 5 turmas (TRM_01..TRM_05) nos últimos 14 dias -> deve aparecer 1 vez com totalAplicacoes = 5
    const fullReport = compileActivityReport(db, {
      startDate: '2020-01-01',
      endDate: '2030-12-31',
    });

    const aul01 = fullReport.lessons.find((l) => l.id_aula === 'AUL_01');
    expect(aul01).toBeDefined();
    expect(aul01.totalAplicacoes).toBe(5);
    expect(aul01.aplicacoes).toHaveLength(5);

    // Filtrando por ESC_01, AUL_01 aparece 1 vez com 3 aplicações (TRM_01, TRM_02, TRM_03)
    const esc1Report = compileActivityReport(db, {
      startDate: '2020-01-01',
      endDate: '2030-12-31',
      id_escola: 'ESC_01',
    });
    expect(esc1Report.lessons.find((l) => l.id_aula === 'AUL_01').totalAplicacoes).toBe(3);

    // Atividade extra aparece no período da semana 2027-03-08..2027-03-12
    const weekReport = compileActivityReport(db, {
      startDate: '2027-03-08',
      endDate: '2027-03-12',
    });
    expect(weekReport.extraActivities).toHaveLength(1);
    expect(weekReport.extraActivities[0].nome).toBe('Palestra de Robótica Atualizada');

    await api.deleteExtraActivity(createdExtra.id_atividade_extra);
    const afterDelete = await api.fetchAllData();
    expect(
      afterDelete.Atividades_Extras.some(
        (e) => e.id_atividade_extra === createdExtra.id_atividade_extra
      )
    ).toBe(false);
  });

  it('gera binários válidos de Word (.DOCX) e PDF (.PDF) a partir do relatório compilado', async () => {
    const db = await api.fetchAllData();
    const report = compileActivityReport(db, {
      startDate: '2020-01-01',
      endDate: '2030-12-31',
    });

    const docxBlob = await buildActivityReportDocxBlob(report, {
      reportType: 'custom',
      schoolLabel: 'EMEF Prof.ª Helena Silveira — Teste Escopo Longo',
    });
    expect(docxBlob.size).toBeGreaterThan(2000);

    const pdfDoc = await buildActivityReportPdfDoc(report, {
      reportType: 'custom',
      schoolLabel: 'EMEF Prof.ª Helena Silveira — Teste Escopo Longo',
    });
    const pdfOutput = pdfDoc.output('datauristring');
    expect(pdfOutput.startsWith('data:application/pdf')).toBe(true);
    expect(pdfDoc.internal.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('edita equipe do aluno com migração opcional do extrato, grava data manual de aula e valida backup/restore JSON', async () => {
    // 1. Edição de aluno com migrateLedgerTeam = true
    await api.updateStudent('ALU_01', {
      nome_completo: 'Ana Clara Mendonça Editada',
      equipe: 'Logics',
      migrateLedgerTeam: true,
    });
    const afterTeamEdit = await api.fetchAllData();
    const editedStudent = afterTeamEdit.Alunos.find((a) => a.id_aluno === 'ALU_01');
    expect(editedStudent.nome_completo).toBe('Ana Clara Mendonça Editada');
    expect(editedStudent.equipe).toBe('Logics');
    const studentLedger = afterTeamEdit.Extrato_Pontos.filter((l) => l.id_aluno === 'ALU_01');
    expect(studentLedger.length).toBeGreaterThan(0);
    expect(studentLedger.every((l) => l.equipe === 'Logics')).toBe(true);

    // 2. Data manual na conclusão da aula refletindo na semana correta do relatório
    await api.toggleLessonProgress({
      id_aula: 'AUL_05',
      id_escola: 'ESC_01',
      id_turma_proj: 'TRM_02',
      concluida: true,
      data_conclusao: '2027-08-10',
    });
    const afterLesson = await api.fetchAllData();
    const augustReport = compileActivityReport(afterLesson, {
      startDate: '2027-08-09',
      endDate: '2027-08-13',
    });
    expect(augustReport.lessons.some((l) => l.id_aula === 'AUL_05')).toBe(true);

    // 3. Export & Import Backup JSON (e rejeição de payload inválido)
    const backup = api.exportDemoBackup();
    await api.resetDemoData();
    const afterReset = await api.fetchAllData();
    expect(afterReset.Alunos.find((a) => a.id_aluno === 'ALU_01').nome_completo).toBe(
      'Ana Clara Mendonça'
    );

    await api.importDemoBackup(backup);
    const afterRestore = await api.fetchAllData();
    expect(afterRestore.Alunos.find((a) => a.id_aluno === 'ALU_01').nome_completo).toBe(
      'Ana Clara Mendonça Editada'
    );

    await expect(api.importDemoBackup({ invalid: true })).rejects.toThrow(/Backup incompatível/i);
  });

  it('recalcula competição após alteração da Chamada na mesma data aplicando a regra dos 50%', async () => {
    const before = await api.fetchAllData();
    const exec = before.Execucoes_Competicao.find((x) => x.id_execucao === 'EXE_01');
    // No seed, ALU_01 estava Presente na data de EXE_01 (1º lugar Sparks = 100 pts)
    const ptsBefore = before.Extrato_Pontos.find(
      (l) => l.origem_id === 'EXE_01' && l.id_aluno === 'ALU_01'
    ).pontos;
    expect(ptsBefore).toBe(100);

    // Alterar chamada daquela data marcando ALU_01 como Falta
    await api.saveAttendanceBatch({
      data: exec.data,
      id_escola: exec.id_escola,
      id_turma_proj: exec.id_turma_proj,
      id_aula: 'AUL_01',
      registros: [{ id_aluno: 'ALU_01', status: 'Falta' }],
    });

    // Disparar recálculo da execução
    await api.updateCompetitionExecution({
      id_execucao: exec.id_execucao,
      data: exec.data,
      resultado: JSON.parse(exec.resultado_json),
      assumeAllPresent: false,
    });

    const after = await api.fetchAllData();
    const ptsAfter = after.Extrato_Pontos.find(
      (l) => l.origem_id === 'EXE_01' && l.id_aluno === 'ALU_01'
    ).pontos;
    expect(ptsAfter).toBe(50);
  });
});
