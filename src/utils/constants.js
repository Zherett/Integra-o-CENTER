export const TEAMS = [
  {
    id: 'Sparks',
    name: 'Sparks',
    color: '#22c55e',
    bgSoft: 'bg-green-500/15',
    text: 'text-green-400',
    border: 'border-green-500/40',
    ring: 'ring-green-500/40',
    solidBg: 'bg-green-500',
  },
  {
    id: 'Codex',
    name: 'Codex',
    color: '#eab308',
    bgSoft: 'bg-yellow-500/15',
    text: 'text-yellow-400',
    border: 'border-yellow-500/40',
    ring: 'ring-yellow-500/40',
    solidBg: 'bg-yellow-500',
  },
  {
    id: 'Nexus',
    name: 'Nexus',
    color: '#ef4444',
    bgSoft: 'bg-red-500/15',
    text: 'text-red-400',
    border: 'border-red-500/40',
    ring: 'ring-red-500/40',
    solidBg: 'bg-red-500',
  },
  {
    id: 'Logics',
    name: 'Logics',
    color: '#3b82f6',
    bgSoft: 'bg-blue-500/15',
    text: 'text-blue-400',
    border: 'border-blue-500/40',
    ring: 'ring-blue-500/40',
    solidBg: 'bg-blue-500',
  },
];

export const TEAM_MAP = Object.fromEntries(TEAMS.map((t) => [t.id, t]));

export const TEAM_NAMES = TEAMS.map((t) => t.id);

export const SEGMENTS = [
  { id: '5_ANO', label: '5º Ano', shortLabel: '5º Ano', description: 'Turmas regulares do 5º ano' },
  {
    id: '6_A_9_ANO',
    label: '6º ao 9º Ano',
    shortLabel: '6º ao 9º',
    description: 'Turmas mistas de robótica (6º ao 9º ano)',
  },
];

export const SEGMENT_MAP = Object.fromEntries(SEGMENTS.map((s) => [s.id, s]));

export const TURNOS = ['Manhã', 'Tarde'];

export const TURNO_LABELS = {
  Manhã: 'Manhã (Matutino)',
  Tarde: 'Tarde (Vespertino)',
};

export const WEEKDAYS = [
  { id: 'SEGUNDA', label: 'Segunda-feira', shortLabel: 'Seg', upperLabel: 'SEGUNDA', jsDay: 1 },
  { id: 'TERCA', label: 'Terça-feira', shortLabel: 'Ter', upperLabel: 'TERÇA', jsDay: 2 },
  { id: 'QUARTA', label: 'Quarta-feira', shortLabel: 'Qua', upperLabel: 'QUARTA', jsDay: 3 },
  { id: 'QUINTA', label: 'Quinta-feira', shortLabel: 'Qui', upperLabel: 'QUINTA', jsDay: 4 },
  { id: 'SEXTA', label: 'Sexta-feira', shortLabel: 'Sex', upperLabel: 'SEXTA', jsDay: 5 },
];

export const WEEKDAY_MAP = Object.fromEntries(WEEKDAYS.map((d) => [d.id, d]));

export const DEFAULT_TIME_SLOTS = [
  '1º TEMPO',
  '2º TEMPO',
  '3º TEMPO',
  '4º TEMPO',
  '5º TEMPO',
  '6º TEMPO',
];

export const DEFAULT_INTERNAL_ACTIVITY_LABEL = 'Atividade no Prédio / Outras atividades';

export const SERIES_ORIGEM = ['5º', '6º', '7º', '8º', '9º'];

export const DEFAULT_LESSON_PILLS = [
  'Atividade para casa',
  'Atividade em grupo',
  'Atividade individual',
  'Atividade competitiva',
];

export const PODIUM_OPTIONS = [
  { value: 1, label: '1º Lugar', shortLabel: '1º' },
  { value: 2, label: '2º Lugar', shortLabel: '2º' },
  { value: 3, label: '3º Lugar', shortLabel: '3º' },
  { value: 4, label: '4º Lugar', shortLabel: '4º' },
  { value: 0, label: 'Equipe Ausente (0 pts)', shortLabel: 'Ausente' },
];

export const DEFAULT_COMPETITION_POINTS = {
  pts_1: 100,
  pts_2: 80,
  pts_3: 60,
  pts_4: 40,
};

export const SHEET_NAMES = [
  'Usuarios',
  'Escolas',
  'Turmas_Projeto',
  'Alunos',
  'Chamada',
  'Atividades',
  'Modelos_Competicao',
  'Execucoes_Competicao',
  'Extrato_Pontos',
  'Aulas',
  'Aulas_Progresso',
  'Agenda_Semanal',
  'Atividades_Extras',
];

export const STORAGE_KEYS = {
  DB: 'pi2027_demo_db_v1',
  CONFIG: 'pi2027_config_v1',
  SESSION: 'pi2027_session_v1',
};
