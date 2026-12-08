import { useMemo, useState } from 'react';
import integracaoLogo from '../assets/integracao-logo.png';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChartGeo,
  BookCheck,
  Building2,
  Calendar,
  GraduationCap,
  StarGeo,
  Users,
} from '../components/icons/GeoIcons';
import { useApp } from '../context/useApp';
import { useTheme } from '../context/useTheme';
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
  const { isLight } = useTheme();
  const [trendMetric, setTrendMetric] = useState('attendance'); // 'attendance' | 'points'

  const activeSchools = useMemo(
    () => (db.Escolas || []).filter((e) => e.ativa !== false),
    [db.Escolas]
  );
  const activeClasses = useMemo(
    () => (db.Turmas_Projeto || []).filter((t) => t.ativa !== false),
    [db.Turmas_Projeto]
  );
  const activeStudents = useMemo(
    () => (db.Alunos || []).filter((a) => a.status === 'Ativo'),
    [db.Alunos]
  );

  const schoolProgress = useMemo(
    () =>
      computeSchoolCurricularSummary(
        db.Escolas,
        db.Turmas_Projeto,
        db.Aulas,
        db.Aulas_Progresso
      ),
    [db.Escolas, db.Turmas_Projeto, db.Aulas, db.Aulas_Progresso]
  );

  const completedLessonsCount = useMemo(
    () => schoolProgress.reduce((sum, item) => sum + item.completedSlots, 0),
    [schoolProgress]
  );

  const totalCompetitions = (db.Execucoes_Competicao || []).length;
  const attendanceStats = useMemo(() => computeAttendanceRate(db.Chamada), [db.Chamada]);

  const teamScores = useMemo(
    () =>
      computeTeamScores({
        extrato: db.Extrato_Pontos,
        alunos: db.Alunos,
        turmas: db.Turmas_Projeto,
      }),
    [db.Extrato_Pontos, db.Alunos, db.Turmas_Projeto]
  );

  const teamChartData = useMemo(
    () =>
      TEAM_NAMES.map((name) => {
        const found = teamScores.find((t) => t.equipe === name);
        return {
          equipe: name,
          pontos: Math.max(0, found?.pontos || 0),
          rawPontos: found?.pontos || 0,
          membros: found?.membros || 0,
          color: TEAM_MAP[name].color,
        };
      }),
    [teamScores]
  );

  const totalTeamPoints = useMemo(
    () => teamChartData.reduce((acc, item) => acc + item.pontos, 0),
    [teamChartData]
  );

  // Chronological trend data for the signature glowing purple area chart
  const attendanceTrend = useMemo(() => {
    const byDate = new Map();
    (db.Chamada || []).forEach((c) => {
      const dateKey = String(c.data || '').slice(0, 10);
      if (!dateKey) return;
      if (!byDate.has(dateKey)) {
        byDate.set(dateKey, { date: dateKey, present: 0, total: 0 });
      }
      const bucket = byDate.get(dateKey);
      bucket.total += 1;
      if (c.status === 'Presente') bucket.present += 1;
    });
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10)
      .map((item) => ({
        date: item.date,
        label: formatDateBR(item.date).slice(0, 5),
        value: item.total > 0 ? Math.round((item.present / item.total) * 100) : 0,
        detail: `${item.present}/${item.total} presentes`,
      }));
  }, [db.Chamada]);

  const pointsTrend = useMemo(() => {
    const byDate = new Map();
    (db.Extrato_Pontos || []).forEach((entry) => {
      const dateKey = String(entry.data || '').slice(0, 10);
      if (!dateKey) return;
      byDate.set(dateKey, (byDate.get(dateKey) || 0) + (Number(entry.pontos) || 0));
    });
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10)
      .map(([date, pts]) => ({
        date,
        label: formatDateBR(date).slice(0, 5),
        value: Math.round(pts * 100) / 100,
        detail: `${formatPoints(pts)} pts`,
      }));
  }, [db.Extrato_Pontos]);

  const activeTrendData = trendMetric === 'attendance' ? attendanceTrend : pointsTrend;

  // Bar chart data for Curricular Progress by School (bottom-right purple bars)
  const schoolBarData = useMemo(
    () =>
      schoolProgress.map((item) => {
        const shortName =
          item.escola.nome_escola.length > 14
            ? `${item.escola.nome_escola.slice(0, 13).trim()}…`
            : item.escola.nome_escola;
        return {
          id: item.escola.id_escola,
          name: shortName,
          fullName: item.escola.nome_escola,
          percent: item.percent,
          completedSlots: item.completedSlots,
          totalSlots: item.totalSlots,
        };
      }),
    [schoolProgress]
  );

  const recentCompetitions = useMemo(
    () =>
      [...(db.Execucoes_Competicao || [])]
        .sort((a, b) => String(b.data).localeCompare(String(a.data)))
        .slice(0, 5),
    [db.Execucoes_Competicao]
  );

  const escolaMap = useMemo(
    () => new Map((db.Escolas || []).map((e) => [e.id_escola, e.nome_escola])),
    [db.Escolas]
  );
  const turmaMap = useMemo(
    () => new Map((db.Turmas_Projeto || []).map((t) => [t.id_turma_proj, t.nome_turma])),
    [db.Turmas_Projeto]
  );
  const modeloMap = useMemo(
    () => new Map((db.Modelos_Competicao || []).map((m) => [m.id_modelo, m])),
    [db.Modelos_Competicao]
  );

  // Theme-aware Recharts tokens
  const chartGridColor = isLight ? '#e6eaf8' : '#1f264c';
  const chartTickColor = isLight ? '#53608a' : '#8b96c9';
  const tooltipStyle = {
    backgroundColor: isLight ? '#ffffff' : '#11152e',
    border: `1px solid ${isLight ? '#d1d8f0' : '#2a3361'}`,
    borderRadius: '14px',
    color: isLight ? '#151a38' : '#f2f4fc',
    boxShadow: isLight
      ? '0 10px 25px rgba(26, 34, 82, 0.10)'
      : '0 12px 28px rgba(4, 6, 18, 0.55)',
    fontSize: '12px',
  };

  // 6 KPI Cards in the exact vibrant rounded-square geometric style of the reference
  const kpis = [
    {
      label: 'Escolas Ativas',
      value: activeSchools.length,
      sub: 'unidades na rede',
      icon: Building2,
      tileBg: 'bg-gradient-to-br from-violet-600 to-purple-500 shadow-violet-600/30',
      onClick: () => navigate('schools'),
    },
    {
      label: 'Turmas Ativas',
      value: activeClasses.length,
      sub: '5º ao 9º ano',
      icon: GraduationCap,
      tileBg: 'bg-gradient-to-br from-indigo-600 to-violet-500 shadow-indigo-600/30',
      onClick: () => navigate('schools'),
    },
    {
      label: 'Alunos Ativos',
      value: activeStudents.length,
      sub: 'participantes',
      icon: Users,
      tileBg: 'bg-gradient-to-br from-emerald-500 to-teal-500 shadow-emerald-500/30',
      onClick: () => navigate('schools'),
    },
    {
      label: 'Aulas Concluídas',
      value: completedLessonsCount,
      sub: 'soma das turmas',
      icon: BookCheck,
      tileBg: 'bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/30',
      onClick: () => navigate('lessons'),
    },
    {
      label: 'Competições',
      value: totalCompetitions,
      sub: 'execuções salvas',
      icon: StarGeo,
      tileBg: 'bg-gradient-to-br from-blue-500 to-sky-500 shadow-blue-500/30',
      onClick: () => navigate('competitions'),
    },
    {
      label: 'Frequência Média',
      value: `${attendanceStats.taxa}%`,
      sub: `${attendanceStats.presentes}P / ${attendanceStats.faltas}F`,
      icon: BarChartGeo,
      tileBg: 'bg-gradient-to-br from-fuchsia-600 to-violet-600 shadow-fuchsia-600/30',
      onClick: () => navigate('attendance'),
    },
  ];

  return (
    <div className="relative">
      {/* Subtle official Projeto Integração watermark (Dashboard only) */}
      <div className="pointer-events-none fixed inset-0 top-16 lg:left-64 z-0 flex items-center justify-center overflow-hidden p-8">
        <img
          src={integracaoLogo}
          alt=""
          aria-hidden="true"
          className="pi-watermark-img w-[min(78vw,700px)] max-w-none object-contain opacity-[0.055]"
        />
      </div>

      <div className="relative z-10 space-y-5">
      {/* Row 1: 6 Horizontal KPI Cards with Vibrant Rounded Geometric Icon Tiles */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="geo-card group flex items-center gap-3.5 rounded-2xl border p-4 text-left hover:border-violet-500/45 transition-all"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg ${kpi.tileBg} group-hover:scale-105 transition-transform`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-slate-400">{kpi.label}</p>
                <p className="mt-0.5 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-100 leading-none">
                  {kpi.value}
                </p>
                {kpi.sub && (
                  <p className="mt-1 truncate text-[10px] font-medium text-slate-500">{kpi.sub}</p>
                )}
              </div>
            </button>
          );
        })}
      </section>

      {/* Row 2: Glowing Area Trend Chart (7 cols) + Team Donut Chart (5 cols) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Smooth Glowing Violet Area Chart */}
        <div className="geo-card xl:col-span-7 rounded-2xl border p-5 flex flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTrendMetric('attendance')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  trendMetric === 'attendance'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-100'
                }`}
              >
                Evolução da Frequência
              </button>
              <button
                type="button"
                onClick={() => setTrendMetric('points')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  trendMetric === 'points'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-100'
                }`}
              >
                Pontos por Data
              </button>
            </div>

            <span className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-[11px] font-bold text-violet-300">
              {trendMetric === 'attendance'
                ? `Média geral: ${attendanceStats.taxa}%`
                : `Total acumulado: ${formatPoints(totalTeamPoints)} pts`}
            </span>
          </div>

          {activeTrendData.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-400">
              Ainda não há registros suficientes para exibir a linha de evolução.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeTrendData} margin={{ top: 12, right: 16, left: -16, bottom: 2 }}>
                  <defs>
                    <linearGradient id="piAreaViolet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity={isLight ? 0.34 : 0.45} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 4" stroke={chartGridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: chartTickColor, fontSize: 11, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: chartTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    domain={
                      trendMetric === 'attendance'
                        ? [0, 100]
                        : [
                            activeTrendData.some((d) => d.value < 0) ? 'auto' : 0,
                            'auto',
                          ]
                    }
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={{ color: isLight ? '#5b21b6' : '#c4b5fd', fontWeight: 700 }}
                    formatter={(val) => [
                      trendMetric === 'attendance' ? `${val}%` : `${formatPoints(val)} pts`,
                      trendMetric === 'attendance' ? 'Frequência' : 'Pontos no dia',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#8b5cf6"
                    strokeWidth={3}
                    fill="url(#piAreaViolet)"
                    dot={{
                      r: 4.5,
                      fill: isLight ? '#ffffff' : '#f5f3ff',
                      stroke: '#7c3aed',
                      strokeWidth: 2.5,
                    }}
                    activeDot={{
                      r: 6.5,
                      fill: '#a78bfa',
                      stroke: '#ffffff',
                      strokeWidth: 2.5,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Donut Chart for 4 Official Teams + Side Legend */}
        <div className="geo-card xl:col-span-5 rounded-2xl border p-5 flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-100">Equipes do Projeto</h2>
              <p className="text-[11px] text-slate-400">Distribuição oficial de pontos</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('points')}
              className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-[11px] font-bold text-violet-300 hover:border-violet-500/45 transition-colors"
            >
              Ranking
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 my-auto py-2">
            <div className="relative h-40 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [`${formatPoints(value)} pts`, name]}
                  />
                  <Pie
                    data={
                      totalTeamPoints > 0
                        ? teamChartData
                        : [{ equipe: 'Sem pontos', pontos: 1, color: chartGridColor }]
                    }
                    dataKey="pontos"
                    nameKey="equipe"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={70}
                    paddingAngle={totalTeamPoints > 0 ? 3 : 0}
                    stroke="none"
                  >
                    {(totalTeamPoints > 0
                      ? teamChartData
                      : [{ equipe: 'Sem pontos', color: chartGridColor }]
                    ).map((entry) => (
                      <Cell key={entry.equipe} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total
                </span>
                <span className="text-base font-extrabold text-slate-100">
                  {formatPoints(totalTeamPoints)}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 w-full space-y-2">
              {teamScores.map((item, idx) => (
                <div
                  key={item.equipe}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: TEAM_MAP[item.equipe].color }}
                    />
                    <span className="truncate text-xs font-bold text-slate-100">
                      {idx + 1}º {item.equipe}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold text-violet-300">
                    {formatPoints(item.pontos)} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Recent Competitions Pill Rows (7 cols) + Purple Gradient Progress Bars (5 cols) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Sleek Activity / Competition Rows with Geometric Dots & Pills */}
        <div className="geo-card xl:col-span-7 rounded-2xl border p-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-100">
                Últimas Competições Finalizadas
              </h2>
              <p className="text-[11px] text-slate-400">
                Pódios recentes registrados nas turmas do projeto
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('competitions')}
              className="rounded-full bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-violet-600/25 hover:bg-violet-500 transition-colors"
            >
              Gerenciar
            </button>
          </div>

          {recentCompetitions.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-800 py-10 text-xs text-slate-400">
              Nenhuma competição executada até o momento.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentCompetitions.map((ex) => {
                const modelo = modeloMap.get(ex.id_modelo);
                const podium = parsePodiumResult(ex.resultado_json);
                const winnerTeam =
                  TEAM_NAMES.find((t) => podium[t] === 1) ||
                  TEAM_NAMES.find((t) => podium[t] > 0) ||
                  null;
                const winnerColor = winnerTeam ? TEAM_MAP[winnerTeam].color : '#8b5cf6';

                return (
                  <div
                    key={ex.id_execucao}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/55 px-3.5 py-3 hover:border-violet-500/35 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-violet-500/15"
                        style={{ backgroundColor: winnerColor }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs sm:text-sm font-bold text-slate-100">
                          {modelo?.nome_competicao || 'Competição'}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {escolaMap.get(ex.id_escola)} • {turmaMap.get(ex.id_turma_proj)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {winnerTeam && (
                        <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                          1º {winnerTeam}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 border border-violet-500/25 px-2.5 py-1 text-[11px] font-semibold text-violet-300">
                        <Calendar className="h-3 w-3" />
                        {formatDateBR(ex.data)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Purple Vertical Gradient Bar Chart — Curricular Progress by School */}
        <div className="geo-card xl:col-span-5 rounded-2xl border p-5 flex flex-col justify-between">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-100">Progresso Curricular</h2>
              <p className="text-[11px] text-slate-400">% de aulas concluídas por escola</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('lessons')}
              className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-[11px] font-bold text-violet-300 hover:border-violet-500/45 transition-colors"
            >
              Abrir Aulas
            </button>
          </div>

          {schoolBarData.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-400">
              Nenhuma escola cadastrada ainda.
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={schoolBarData}
                    margin={{ top: 8, right: 8, left: -20, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="piBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a78bfa" />
                        <stop offset="100%" stopColor="#5b21b6" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: chartTickColor, fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: chartTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(139, 92, 246, 0.10)' }}
                      contentStyle={tooltipStyle}
                      labelStyle={{ color: isLight ? '#5b21b6' : '#c4b5fd', fontWeight: 700 }}
                      formatter={(val, _name, item) => [
                        `${val}% (${item?.payload?.completedSlots || 0}/${item?.payload?.totalSlots || 0})`,
                        item?.payload?.fullName || 'Progresso',
                      ]}
                    />
                    <Bar dataKey="percent" fill="url(#piBarGrad)" radius={[8, 8, 2, 2]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {schoolProgress.map((item) => (
                  <span
                    key={item.escola.id_escola}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                  >
                    <span className="h-2 w-2 rounded-full bg-violet-500" />
                    <span className="max-w-[130px] truncate">{item.escola.nome_escola}</span>
                    <strong className="text-violet-300">{item.percent}%</strong>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
