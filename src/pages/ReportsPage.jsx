import { useMemo, useState } from 'react';
import {
  Award,
  BookCheck,
  BookOpen,
  Calendar,
  CalendarRange,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
} from '../components/icons/GeoIcons';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { SEGMENTS } from '../utils/constants';
import {
  buildAttendanceReportRows,
  buildLessonsReportRows,
  buildPerformanceReportData,
  exportAttendanceReport,
  exportLessonsReport,
  exportPerformanceReport,
  exportPerformanceTeamsCsv,
} from '../utils/exporters';
import { formatDateBR, getTodayISO } from '../utils/formatters';
import { compileActivityReport, getWeekBoundsMonFri, shiftIsoDate } from '../utils/rules';

const PREVIEW_LIMIT = 100;

export default function ReportsPage() {
  const { db, runAction, addToast } = useApp();

  // Top-level sub-tabs inside Relatórios
  const [mainTab, setMainTab] = useState('activities'); // 'activities' | 'spreadsheets'

  // =========================================================================
  // SUB-TAB 1 STATE: RELATÓRIO DE ATIVIDADES (WORD / PDF) + ATIVIDADES EXTRAS
  // =========================================================================
  const today = useMemo(() => getTodayISO(), []);
  const currentWeek = useMemo(() => getWeekBoundsMonFri(today), [today]);

  const [reportMode, setReportMode] = useState('weekly'); // 'weekly' | 'custom'
  const [weekRefDate, setWeekRefDate] = useState(today);
  const [customStart, setCustomStart] = useState(() => shiftIsoDate(today, -30));
  const [customEnd, setCustomEnd] = useState(today);
  const [activitySchoolFilter, setActivitySchoolFilter] = useState('');
  const [showAllExtras, setShowAllExtras] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null); // 'docx' | 'pdf' | null

  // Extra Activity Modal (Create / Edit)
  const [extraModalOpen, setExtraModalOpen] = useState(false);
  const [editingExtra, setEditingExtra] = useState(null);
  const [extraForm, setExtraForm] = useState({ nome: '', data: today, descricao: '' });
  const [savingExtra, setSavingExtra] = useState(false);
  const [deleteExtraTarget, setDeleteExtraTarget] = useState(null);

  const activePeriod = useMemo(() => {
    if (reportMode === 'weekly') {
      return getWeekBoundsMonFri(weekRefDate);
    }
    return { startDate: customStart, endDate: customEnd };
  }, [reportMode, weekRefDate, customStart, customEnd]);

  const isInvalidCustomRange =
    reportMode === 'custom' &&
    Boolean(customStart && customEnd) &&
    customStart > customEnd;

  const allExtraActivitiesSorted = useMemo(
    () =>
      [...(db.Atividades_Extras || [])].sort(
        (a, b) => String(b.data).localeCompare(String(a.data)) || a.nome.localeCompare(b.nome)
      ),
    [db.Atividades_Extras]
  );

  const compiledReport = useMemo(
    () =>
      compileActivityReport(db, {
        startDate: activePeriod.startDate,
        endDate: activePeriod.endDate,
        id_escola: activitySchoolFilter,
      }),
    [db, activePeriod, activitySchoolFilter]
  );

  const displayedExtraActivities = showAllExtras
    ? allExtraActivitiesSorted
    : compiledReport.extraActivities;

  const selectedSchoolLabel = useMemo(() => {
    if (!activitySchoolFilter) return 'Todas as Escolas';
    return (
      db.Escolas.find((e) => e.id_escola === activitySchoolFilter)?.nome_escola ||
      'Escola selecionada'
    );
  }, [db.Escolas, activitySchoolFilter]);

  const openCreateExtraModal = () => {
    setEditingExtra(null);
    setExtraForm({ nome: '', data: getTodayISO(), descricao: '' });
    setExtraModalOpen(true);
  };

  const openEditExtraModal = (ext) => {
    setEditingExtra(ext);
    setExtraForm({
      nome: ext.nome || '',
      data: String(ext.data || getTodayISO()).slice(0, 10),
      descricao: ext.descricao || '',
    });
    setExtraModalOpen(true);
  };

  const handleSaveExtra = async (e) => {
    e.preventDefault();
    setSavingExtra(true);
    try {
      if (editingExtra) {
        await runAction(
          () => api.updateExtraActivity(editingExtra.id_atividade_extra, extraForm),
          'Atividade extra atualizada com sucesso!'
        );
      } else {
        await runAction(
          () => api.createExtraActivity(extraForm),
          'Atividade extra registrada e disponível para relatórios!'
        );
      }
      setExtraModalOpen(false);
    } finally {
      setSavingExtra(false);
    }
  };

  const handleConfirmDeleteExtra = async () => {
    if (!deleteExtraTarget) return;
    setSavingExtra(true);
    try {
      await runAction(
        () => api.deleteExtraActivity(deleteExtraTarget.id_atividade_extra),
        'Atividade extra excluída.'
      );
      setDeleteExtraTarget(null);
    } finally {
      setSavingExtra(false);
    }
  };

  const applyCustomPreset = (daysBack) => {
    setReportMode('custom');
    setCustomStart(shiftIsoDate(today, -daysBack));
    setCustomEnd(today);
  };

  const applyCurrentMonthPreset = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    setReportMode('custom');
    setCustomStart(`${y}-${m}-01`);
    setCustomEnd(today);
  };

  const handleExportDocument = async (format) => {
    if (exportingFormat) return;
    setExportingFormat(format);
    try {
      const { exportActivityReportDocx, exportActivityReportPdf } = await import(
        '../utils/documentExporters'
      );
      const meta = {
        reportType: reportMode,
        schoolLabel: selectedSchoolLabel,
      };
      if (format === 'docx') {
        await exportActivityReportDocx(compiledReport, meta);
        addToast('Relatório Word (.DOCX) gerado com sucesso!', 'success');
      } else {
        await exportActivityReportPdf(compiledReport, meta);
        addToast('Relatório PDF (.PDF) gerado com sucesso!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Erro ao gerar documento.', 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  // =========================================================================
  // SUB-TAB 2 STATE: PLANILHAS DE DADOS (.XLSX / .CSV)
  // =========================================================================
  const [filters, setFilters] = useState({
    id_escola: '',
    segmento: '',
    id_turma_proj: '',
    data_inicio: '',
    data_fim: '',
    includePendingWithDateFilter: true,
  });
  const [previewTab, setPreviewTab] = useState('attendance');

  const filteredClasses = useMemo(
    () =>
      db.Turmas_Projeto.filter((t) => {
        if (t.ativa === false) return false;
        if (filters.id_escola && t.id_escola !== filters.id_escola) return false;
        if (filters.segmento && t.segmento !== filters.segmento) return false;
        return true;
      }),
    [db.Turmas_Projeto, filters.id_escola, filters.segmento]
  );

  const attendanceRows = useMemo(() => buildAttendanceReportRows(db, filters), [db, filters]);
  const performanceData = useMemo(() => buildPerformanceReportData(db, filters), [db, filters]);
  const lessonsRows = useMemo(() => buildLessonsReportRows(db, filters), [db, filters]);

  const handleSpreadsheetDownload = (type, format) => {
    try {
      if (type === 'attendance') exportAttendanceReport(db, filters, format);
      else if (type === 'performance') exportPerformanceReport(db, filters, format);
      else if (type === 'performance_teams_csv') exportPerformanceTeamsCsv(db, filters);
      else exportLessonsReport(db, filters, format);
      addToast(`Relatório exportado em .${format.toUpperCase()} com sucesso!`, 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao gerar planilha.', 'error');
    }
  };

  const reportCards = [
    {
      id: 'attendance',
      title: 'Relatório de Frequência',
      description: 'Presenças, faltas e percentual de frequência por aluno e turma.',
      count: `${attendanceRows.length} alunos`,
      icon: CheckSquare,
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
    },
    {
      id: 'performance',
      title: 'Ranking de Desempenho',
      description:
        'Pontuação individual com turma de origem, equipe e ranking das equipes (.XLSX com 2 abas).',
      count: `${performanceData.studentRows.length} alunos • 4 equipes`,
      icon: Award,
      accent: 'text-violet-400 bg-violet-500/15 border-violet-500/30',
    },
    {
      id: 'lessons',
      title: 'Execução de Aulas',
      description: 'Matriz de aulas concluídas vs. pendentes por escola e turma.',
      count: `${lessonsRows.length} registros`,
      icon: BookCheck,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    },
  ];

  const activePreviewRows =
    previewTab === 'attendance'
      ? attendanceRows
      : previewTab === 'performance'
        ? performanceData.studentRows
        : lessonsRows;

  const previewColumns = activePreviewRows.length > 0 ? Object.keys(activePreviewRows[0]) : [];
  const hasDateFilter = Boolean(filters.data_inicio || filters.data_fim);

  return (
    <div className="space-y-6">
      {/* Main Sub-tabs + Quick "+ Atividade Extra" */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-800 bg-slate-900 p-1 gap-1">
          <button
            type="button"
            onClick={() => setMainTab('activities')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
              mainTab === 'activities'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <FileText className="h-4 w-4" />
            Relatório de Atividades (Word / PDF)
          </button>
          <button
            type="button"
            onClick={() => setMainTab('spreadsheets')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
              mainTab === 'spreadsheets'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Planilhas de Dados (.XLSX / .CSV)
          </button>
        </div>

        {mainTab === 'activities' && (
          <button
            type="button"
            onClick={openCreateExtraModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Atividade Extra
          </button>
        )}
      </div>

      {/* =================================================================== */}
      {/* SUB-TAB 1: RELATÓRIO DE ATIVIDADES (WORD / PDF) + ATIVIDADES EXTRAS */}
      {/* =================================================================== */}
      {mainTab === 'activities' ? (
        <div className="space-y-6">
          {/* Mode & Period Selector Card */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Weekly vs Custom Toggle */}
              <div className="grid grid-cols-2 gap-2 sm:inline-flex">
                <button
                  type="button"
                  onClick={() => setReportMode('weekly')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                    reportMode === 'weekly'
                      ? 'border-violet-500 bg-violet-600/20 text-slate-100'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Calendar className="h-4 w-4 text-violet-400" />
                  Relatório Semanal
                </button>
                <button
                  type="button"
                  onClick={() => setReportMode('custom')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                    reportMode === 'custom'
                      ? 'border-violet-500 bg-violet-600/20 text-slate-100'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <CalendarRange className="h-4 w-4 text-violet-400" />
                  Relatório Personalizado
                </button>
              </div>

              {/* Export Buttons */}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  type="button"
                  disabled={Boolean(exportingFormat) || isInvalidCustomRange}
                  onClick={() => handleExportDocument('docx')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 transition-colors"
                >
                  <FileDown className="h-4 w-4" />
                  {exportingFormat === 'docx' ? 'Gerando...' : 'Baixar Word (.DOCX)'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(exportingFormat) || isInvalidCustomRange}
                  onClick={() => handleExportDocument('pdf')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-rose-600/20 hover:bg-rose-500 disabled:opacity-50 transition-colors"
                >
                  <FileDown className="h-4 w-4" />
                  {exportingFormat === 'pdf' ? 'Gerando...' : 'Baixar PDF (.PDF)'}
                </button>
              </div>
            </div>

            {/* Period Controls + Optional School Filter */}
            <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-4 lg:grid-cols-12 lg:items-end">
              {reportMode === 'weekly' ? (
                <div className="lg:col-span-8 space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Semana Selecionada (Segunda a Sexta)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWeekRefDate((d) => shiftIsoDate(d, -7))}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-violet-500/50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Anterior
                    </button>

                    <div className="flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/10 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-violet-200">
                      <Calendar className="h-4 w-4 text-violet-400" />
                      {formatDateBR(activePeriod.startDate)} a {formatDateBR(activePeriod.endDate)}
                    </div>

                    <button
                      type="button"
                      onClick={() => setWeekRefDate((d) => shiftIsoDate(d, 7))}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-violet-500/50"
                    >
                      Próxima
                      <ChevronRight className="h-4 w-4" />
                    </button>

                    {activePeriod.startDate !== currentWeek.startDate && (
                      <button
                        type="button"
                        onClick={() => setWeekRefDate(today)}
                        className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-violet-300 hover:bg-slate-700"
                      >
                        Semana Atual
                      </button>
                    )}

                    <input
                      type="date"
                      value={weekRefDate}
                      onChange={(e) => e.target.value && setWeekRefDate(e.target.value)}
                      title="Ir para a semana de uma data específica"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="lg:col-span-8 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Período Personalizado (Início e Fim)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyCustomPreset(15)}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-violet-500/50"
                      >
                        Últimos 15 dias
                      </button>
                      <button
                        type="button"
                        onClick={applyCurrentMonthPreset}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-violet-500/50"
                      >
                        Este Mês
                      </button>
                      <button
                        type="button"
                        onClick={() => applyCustomPreset(90)}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-violet-300 hover:border-violet-500/50"
                      >
                        Últimos 3 Meses
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                  {isInvalidCustomRange && (
                    <p className="text-xs font-semibold text-red-400">
                      A data de início não pode ser posterior à data de fim.
                    </p>
                  )}
                </div>
              )}

              {/* Optional School Filter (defaults to All Schools) */}
              <div className="lg:col-span-4">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Filtrar por Escola (Opcional)
                </label>
                <select
                  value={activitySchoolFilter}
                  onChange={(e) => setActivitySchoolFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Todas as Escolas (Padrão)</option>
                  {db.Escolas.map((esc) => (
                    <option key={esc.id_escola} value={esc.id_escola}>
                      {esc.nome_escola}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Compiled Summary Metrics */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Aulas Distintas', value: compiledReport.summary.distinctLessons, color: 'text-violet-300' },
              {
                label: 'Aplicações em Sala',
                value: compiledReport.summary.totalLessonApplications,
                color: 'text-emerald-300',
              },
              {
                label: 'Competições',
                value: compiledReport.summary.totalCompetitionApplications,
                color: 'text-amber-300',
              },
              {
                label: 'Atividades Extras',
                value: compiledReport.summary.totalExtraActivities,
                color: 'text-cyan-300',
              },
              {
                label: 'Escolas Atendidas',
                value: compiledReport.summary.schoolsAttended,
                color: 'text-purple-300',
              },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 text-center"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {m.label}
                </p>
                <p className={`mt-1 text-2xl font-extrabold ${m.color}`}>{m.value}</p>
              </div>
            ))}
          </section>

          {/* SECTION 1: DEDUPLICATED CLASSROOM LESSONS */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-violet-400" />
                <h3 className="text-sm sm:text-base font-bold text-slate-100">
                  1. Atividades e Aulas Realizadas em Sala ({compiledReport.lessons.length}{' '}
                  distintas)
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                Agrupadas sem repetição com turmas e datas aplicadas
              </span>
            </div>

            {compiledReport.lessons.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="Nenhuma aula concluída neste período"
                description="Altere a semana/período acima ou marque aulas como concluídas no módulo Aulas."
              />
            ) : (
              <div className="space-y-3">
                {compiledReport.lessons.map((lesson, idx) => (
                  <div
                    key={lesson.id_aula}
                    className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm sm:text-base font-bold text-slate-100">
                          {idx + 1}. {lesson.titulo}
                        </h4>
                        {lesson.descricao && (
                          <p className="mt-1 text-xs sm:text-sm text-slate-400 leading-relaxed">
                            {lesson.descricao}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-xs font-extrabold text-violet-200">
                        {lesson.totalAplicacoes === 1
                          ? 'Aplicada 1 vez'
                          : `Aplicada ${lesson.totalAplicacoes} vezes`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                      {lesson.aplicacoes.map((app, i) => (
                        <div
                          key={`${app.id_turma_proj}_${app.data}_${i}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-200">{app.nome_turma}</p>
                            <p className="truncate text-[11px] text-slate-400">{app.nome_escola}</p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-slate-800 px-2 py-1 font-semibold text-violet-300">
                            {formatDateBR(app.data)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 2: DEDUPLICATED COMPETITIONS */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <h3 className="text-sm sm:text-base font-bold text-slate-100">
                  2. Competições Realizadas em Sala ({compiledReport.competitions.length} distintas)
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                Cada modelo aparece uma única vez com as turmas participantes
              </span>
            </div>

            {compiledReport.competitions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-sm text-slate-400">
                Nenhuma competição executada neste período.
              </p>
            ) : (
              <div className="space-y-3">
                {compiledReport.competitions.map((comp, idx) => (
                  <div
                    key={comp.id_modelo}
                    className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm sm:text-base font-bold text-slate-100">
                          {idx + 1}. {comp.nome_competicao}
                        </h4>
                        {comp.nome_atividade && (
                          <p className="text-xs text-slate-400">Atividade: {comp.nome_atividade}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-200">
                        {comp.totalAplicacoes === 1
                          ? 'Realizada 1 vez'
                          : `Realizada ${comp.totalAplicacoes} vezes`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {comp.aplicacoes.map((app, i) => (
                        <div
                          key={`${app.id_turma_proj}_${app.data}_${i}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-200">
                              {app.nome_escola} • {app.nome_turma}
                            </p>
                            {app.podiumResumo && (
                              <p className="truncate text-[11px] text-slate-400">
                                {app.podiumResumo}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-lg bg-slate-800 px-2 py-1 font-semibold text-amber-300">
                            {formatDateBR(app.data)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 3: EXTRA ACTIVITIES */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-cyan-400" />
                <h3 className="text-sm sm:text-base font-bold text-slate-100">
                  3. Atividades Extras e Eventos Institucionais (
                  {compiledReport.extraActivities.length} no período)
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {allExtraActivitiesSorted.length > compiledReport.extraActivities.length && (
                  <button
                    type="button"
                    onClick={() => setShowAllExtras((v) => !v)}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                  >
                    {showAllExtras
                      ? `Mostrar apenas do período (${compiledReport.extraActivities.length})`
                      : `Ver todas cadastradas (${allExtraActivitiesSorted.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateExtraModal}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-bold text-violet-200 hover:bg-violet-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Atividade Extra
                </button>
              </div>
            </div>

            {showAllExtras && (
              <p className="text-xs text-amber-300/90">
                Exibindo todas as atividades extras salvas para gerenciamento. O arquivo exportado
                (.DOCX / .PDF) incluirá apenas as atividades dentro do período selecionado.
              </p>
            )}

            {displayedExtraActivities.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Nenhuma atividade extra neste período"
                description='Clique em "Atividade Extra" para registrar palestras, inaugurações, reuniões de alinhamento ou eventos institucionais.'
              />
            ) : (
              <div className="space-y-2.5">
                {displayedExtraActivities.map((ext) => (
                  <div
                    key={ext.id_atividade_extra}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-bold text-cyan-300">
                          {formatDateBR(ext.data)}
                        </span>
                        <h4 className="text-sm sm:text-base font-bold text-slate-100">{ext.nome}</h4>
                      </div>
                      <p className="whitespace-pre-line text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {ext.descricao}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditExtraModal(ext)}
                        title="Editar atividade extra"
                        className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteExtraTarget(ext)}
                        title="Excluir atividade extra"
                        className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-red-400 hover:border-red-500/50 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* ================================================================= */
        /* SUB-TAB 2: PLANILHAS DE DADOS (.XLSX / .CSV)                      */
        /* ================================================================= */
        <div className="space-y-6">
          {/* Filters */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Filter className="h-3.5 w-3.5 text-violet-400" />
                Filtros das Planilhas
              </div>
              <button
                type="button"
                onClick={() =>
                  setFilters({
                    id_escola: '',
                    segmento: '',
                    id_turma_proj: '',
                    data_inicio: '',
                    data_fim: '',
                    includePendingWithDateFilter: true,
                  })
                }
                className="text-xs font-semibold text-violet-300 hover:underline"
              >
                Limpar filtros
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                  Escola
                </label>
                <select
                  value={filters.id_escola}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, id_escola: e.target.value, id_turma_proj: '' }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Todas as Escolas</option>
                  {db.Escolas.map((esc) => (
                    <option key={esc.id_escola} value={esc.id_escola}>
                      {esc.nome_escola}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                  Segmento
                </label>
                <select
                  value={filters.segmento}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, segmento: e.target.value, id_turma_proj: '' }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Todos Segmentos</option>
                  {SEGMENTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                  Turma do Projeto
                </label>
                <select
                  value={filters.id_turma_proj}
                  onChange={(e) => setFilters((f) => ({ ...f, id_turma_proj: e.target.value }))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Todas as Turmas</option>
                  {filteredClasses.map((t) => (
                    <option key={t.id_turma_proj} value={t.id_turma_proj}>
                      {t.nome_turma}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                  Data Início
                </label>
                <input
                  type="date"
                  value={filters.data_inicio}
                  onChange={(e) => setFilters((f) => ({ ...f, data_inicio: e.target.value }))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                  Data Fim
                </label>
                <input
                  type="date"
                  value={filters.data_fim}
                  onChange={(e) => setFilters((f) => ({ ...f, data_fim: e.target.value }))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>

            {hasDateFilter && (
              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={filters.includePendingWithDateFilter}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, includePendingWithDateFilter: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-600"
                />
                Incluir aulas pendentes no Relatório de Execução de Aulas ao filtrar por período
              </label>
            )}
          </section>

          {/* 3 Export Cards */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {reportCards.map((card) => {
              const Icon = card.icon;
              const active = previewTab === card.id;
              return (
                <div
                  key={card.id}
                  onClick={() => setPreviewTab(card.id)}
                  className={`cursor-pointer rounded-2xl border p-5 space-y-4 transition-all ${
                    active
                      ? 'border-violet-500 bg-slate-900 shadow-lg shadow-violet-600/10'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border ${card.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-300">
                      {card.count}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-100">{card.title}</h3>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      {card.description}
                    </p>
                  </div>

                  <div className="space-y-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpreadsheetDownload(card.id, 'xlsx')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-violet-500 transition-colors"
                      >
                        <FileSpreadsheet className="h-4 w-4" />
                        Baixar .XLSX
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpreadsheetDownload(card.id, 'csv')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 transition-colors"
                      >
                        <FileText className="h-4 w-4" />
                        {card.id === 'performance' ? 'Alunos .CSV' : 'Baixar .CSV'}
                      </button>
                    </div>

                    {card.id === 'performance' && (
                      <button
                        type="button"
                        onClick={() => handleSpreadsheetDownload('performance_teams_csv', 'csv')}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-violet-300 hover:border-violet-500/40 hover:bg-slate-800 transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Baixar Ranking das Equipes (.CSV)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          {/* On-Screen Live Data Preview */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 text-violet-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  Pré-visualização:{' '}
                  {reportCards.find((c) => c.id === previewTab)?.title} ({activePreviewRows.length}{' '}
                  linhas)
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                CSV UTF-8 BOM (;) protegido contra Formula Injection
              </span>
            </div>

            {activePreviewRows.length > PREVIEW_LIMIT && (
              <div className="border-b border-amber-500/30 bg-amber-500/10 px-5 py-2.5 text-xs text-amber-200">
                Exibindo as primeiras <strong>{PREVIEW_LIMIT}</strong> de{' '}
                <strong>{activePreviewRows.length}</strong> linhas na pré-visualização. O arquivo
                exportado inclui 100% dos registros filtrados.
              </div>
            )}

            {activePreviewRows.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                Nenhum dado encontrado para os filtros aplicados.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="sticky top-0 border-b border-slate-800 bg-slate-950 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      {previewColumns.map((col) => (
                        <th key={col} className="whitespace-nowrap px-4 py-3">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {activePreviewRows.slice(0, PREVIEW_LIMIT).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/40">
                        {previewColumns.map((col) => (
                          <td key={col} className="whitespace-nowrap px-4 py-2.5 text-slate-200">
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODAL: CADASTRAR / EDITAR ATIVIDADE EXTRA */}
      <Modal
        open={extraModalOpen}
        onClose={() => setExtraModalOpen(false)}
        title={editingExtra ? 'Editar Atividade Extra' : 'Registrar Atividade Extra'}
        subtitle="Eventos institucionais, palestras, inaugurações ou reuniões de alinhamento"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveExtra} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Nome da Atividade / Evento *
            </label>
            <input
              type="text"
              required
              value={extraForm.nome}
              onChange={(e) => setExtraForm((f) => ({ ...f, nome: e.target.value }))}
              placeholder="Ex.: Participação em Palestra de Robótica Educacional"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Data *
            </label>
            <input
              type="date"
              required
              value={extraForm.data}
              onChange={(e) => setExtraForm((f) => ({ ...f, data: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Descrição *
            </label>
            <textarea
              rows={4}
              required
              value={extraForm.descricao}
              onChange={(e) => setExtraForm((f) => ({ ...f, descricao: e.target.value }))}
              placeholder="Descreva o que foi realizado, participantes ou resultados relevantes para constar no relatório..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExtraModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingExtra}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {savingExtra
                ? 'Salvando...'
                : editingExtra
                  ? 'Salvar Alterações'
                  : 'Salvar Atividade Extra'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE EXTRA ACTIVITY */}
      <ConfirmDialog
        open={Boolean(deleteExtraTarget)}
        title="Excluir Atividade Extra"
        variant="danger"
        confirmLabel="Excluir"
        loading={savingExtra}
        description={`Deseja excluir "${deleteExtraTarget?.nome}"? Ela deixará de aparecer nos relatórios futuros daquele período.`}
        onConfirm={handleConfirmDeleteExtra}
        onCancel={() => setDeleteExtraTarget(null)}
      />
    </div>
  );
}
