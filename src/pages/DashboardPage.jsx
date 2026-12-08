import {
  BookCheck,
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Trophy,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import TeamBadge from '../components/common/TeamBadge';
import { useApp } from '../context/useApp';
import { TEAM_MAP, TEAM_NAMES } from '../utils/constants';
import { formatDateBR, formatPoints } from '../utils/formatters';
import {
  computeAttendanceRate,
  computeSchoolCurricularSummary,
  computeTeamScores,
  parsePodiumResult,
} from '../utils/rules';

export default function DashboardPage() {
  const { db, navigate } = useApp();

  const activeSchools = db.Escolas.filter((e) => e.ativa !== false);
  const activeClasses = db.Turmas_Projeto.filter((t) => t.ativa !== false);
  const activeStudents = db.Alunos.filter((a) => a.status === 'Ativo');
  const schoolProgress = computeSchoolCurricularSummary(
    db.Escolas,
    db.Turmas_Projeto,
    db.Aulas,
    db.Aulas_Progresso
  );

  // Derived strictly from active classes & compatible lesson segments so KPI always matches progress bars
  const completedLessonsCount = schoolProgress.reduce((sum, item) => sum + item.completedSlots, 0);
  const totalCompetitions = db.Execucoes_Competicao.length;
  const attendanceStats = computeAttendanceRate(db.Chamada);

  const teamScores = computeTeamScores({
    extrato: db.Extrato_Pontos,
    alunos: db.Alunos,
    turmas: db.Turmas_Projeto,
  });

  // Preserve fixed official order for chart comparison
  const teamChartData = TEAM_NAMES.map((name) => {
    const found = teamScores.find((t) => t.equipe === name);
    return {
      equipe: name,
      pontos: found?.pontos || 0,
      membros: found?.membros || 0,
      color: TEAM_MAP[name].color,
    };
  });

  const recentCompetitions = [...db.Execucoes_Competicao]
    .sort((a, b) => String(b.data).localeCompare(String(a.data)))
    .slice(0, 6);

  const escolaMap = new Map(db.Escolas.map((e) => [e.id_escola, e.nome_escola]));
  const turmaMap = new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t.nome_turma]));
  const modeloMap = new Map(db.Modelos_Competicao.map((m) => [m.id_modelo, m]));

  const kpis = [
    {
      label: 'Escolas Ativas',
      value: activeSchools.length,
      icon: Building2,
      accent: 'text-violet-400 bg-violet-500/15 border-violet-500/30',
      onClick: () => navigate('schools'),
    },
    {
      label: 'Turmas Ativas',
      value: activeClasses.length,
      icon: GraduationCap,
      accent: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
      onClick: () => navigate('schools'),
    },
    {
      label: 'Alunos Ativos',
      value: activeStudents.length,
      icon: Users,
      accent: 'text-blue-400 bg-blue-500/15 border-blue-500/30',
      onClick: () => navigate('schools'),
    },
    {
      label: 'Aulas Concluídas',
      value: completedLessonsCount,
      sub: 'soma das turmas',
      icon: BookCheck,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
      onClick: () => navigate('lessons'),
    },
    {
      label: 'Competições Realizadas',
      value: totalCompetitions,
      icon: Trophy,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
      onClick: () => navigate('competitions'),
    },
    {
      label: 'Frequência Média',
      value: `${attendanceStats.taxa}%`,
      sub: `${attendanceStats.presentes}P / ${attendanceStats.faltas}F`,
      icon: CheckCircle2,
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
      onClick: () => navigate('attendance'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4 text-left hover:border-violet-500/40 hover:bg-slate-900/90 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-400 leading-tight">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${kpi.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {kpi.value}
                </p>
                {kpi.sub && <p className="mt-0.5 text-[11px] text-slate-500">{kpi.sub}</p>}
              </div>
            </button>
          );
        })}
      </section>

      {/* Main Charts & Curricular Progress */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        {/* 4-Team Bar Chart */}
        <div className="xl:col-span-3 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Pontuação Total das Equipes</h2>
              <p className="text-xs text-slate-400">
                Acumulado oficial de competições, bonificações e penalidades
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('points')}
              className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-slate-800"
            >
              Ver Ranking Completo
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teamChartData} margin={{ top: 10, right: 12, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="equipe"
                  tick={{ fill: '#cbd5e1', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(139, 92, 246, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '13px',
                  }}
                  labelStyle={{ color: '#c4b5fd', fontWeight: 700, marginBottom: '4px' }}
                  itemStyle={{ color: '#f8fafc', fontWeight: 600 }}
                  formatter={(value) => [`${formatPoints(value)} pts`, 'Pontuação']}
                />
                <Bar dataKey="pontos" radius={[10, 10, 0, 0]} maxBarSize={64}>
                  {teamChartData.map((entry) => (
                    <Cell key={entry.equipe} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 4 team mini scoreboard */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {teamScores.map((item, index) => (
              <div
                key={item.equipe}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="flex items-center justify-between gap-1">
                  <TeamBadge team={item.equipe} />
                  <span className="text-[11px] font-bold text-slate-500">#{index + 1}</span>
                </div>
                <p className="mt-2 text-lg font-extrabold text-white">
                  {formatPoints(item.pontos)}{' '}
                  <span className="text-xs font-normal text-slate-400">pts</span>
                </p>
                <p className="text-[11px] text-slate-500">{item.membros} alunos ativos</p>
              </div>
            ))}
          </div>
        </div>

        {/* Curricular Progress by School */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Progresso Curricular</h2>
              <p className="text-xs text-slate-400">% de aulas concluídas por escola</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('lessons')}
              className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-slate-800"
            >
              Abrir Aulas
            </button>
          </div>

          <div className="space-y-4 flex-1">
            {schoolProgress.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhuma escola cadastrada ainda.</p>
            ) : (
              schoolProgress.map((item) => (
                <div
                  key={item.escola.id_escola}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {item.escola.nome_escola}
                      </p>
                      <p className="text-xs text-slate-400">
                        {item.turmasCount} turmas • {item.completedSlots} de {item.totalSlots}{' '}
                        aplicações concluídas
                      </p>
                    </div>
                    <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs font-extrabold text-violet-300">
                      {item.percent}%
                    </span>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-purple-400 transition-all duration-500"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Recent Completed Competitions */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-white">Últimas Competições Finalizadas</h2>
            <p className="text-xs text-slate-400">
              Pódios recentes registrados nas turmas do projeto
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('competitions')}
            className="rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500 transition-colors"
          >
            Gerenciar Competições
          </button>
        </div>

        {recentCompetitions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-sm text-slate-400">
            Nenhuma competição executada até o momento.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recentCompetitions.map((ex) => {
              const modelo = modeloMap.get(ex.id_modelo);
              const podium = parsePodiumResult(ex.resultado_json);
              return (
                <div
                  key={ex.id_execucao}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {modelo?.nome_competicao || 'Competição'}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {escolaMap.get(ex.id_escola)} • {turmaMap.get(ex.id_turma_proj)}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300">
                      <Calendar className="h-3 w-3 text-violet-400" />
                      {formatDateBR(ex.data)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {TEAM_NAMES.map((team) => {
                      const rank = podium[team];
                      return (
                        <div
                          key={team}
                          className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/80 px-2.5 py-1.5 text-xs"
                        >
                          <span className="flex items-center gap-1.5 font-medium text-slate-200">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: TEAM_MAP[team].color }}
                            />
                            {team}
                          </span>
                          <span
                            className={`font-bold ${
                              rank === 0 ? 'text-slate-500' : 'text-violet-300'
                            }`}
                          >
                            {rank === 0 ? 'Ausente' : `${rank}º`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
