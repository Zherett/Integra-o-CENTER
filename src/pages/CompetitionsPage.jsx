import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Gamepad2,
  History,
  Layers,
  Lock,
  Play,
  Plus,
  Trash2,
  Trophy,
} from '../components/icons/GeoIcons';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import TeamBadge from '../components/common/TeamBadge';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import {
  DEFAULT_COMPETITION_POINTS,
  PODIUM_OPTIONS,
  TEAM_MAP,
  TEAM_NAMES,
} from '../utils/constants';
import { formatDateBR, formatPoints, getTodayISO } from '../utils/formatters';
import {
  calculateCompetitionLedgerEntries,
  canClassExecuteModel,
  getAttendanceForClassDate,
  getPointsForRank,
  hasAnyParticipatingTeam,
  parsePodiumResult,
} from '../utils/rules';

const EMPTY_PODIUM = { Sparks: 1, Codex: 2, Nexus: 3, Logics: 4 };

export default function CompetitionsPage() {
  const { db, runAction, navigate } = useApp();

  // Strictly 3 separated entities via sub-tabs
  const [subTab, setSubTab] = useState('executions'); // 'executions' | 'models' | 'activities'

  // Activity form
  const [newActivityName, setNewActivityName] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);
  const [deletingActivityId, setDeletingActivityId] = useState(null);

  // Create Model modal (standalone from Models tab)
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [modelForm, setModelForm] = useState({
    nome_competicao: '',
    id_atividade: '',
    inline_activity: '',
    ...DEFAULT_COMPETITION_POINTS,
  });

  // Model History Lookup Modal
  const [selectedModelDetail, setSelectedModelDetail] = useState(null);

  // Execute / Edit Competition Modal
  const [execModalOpen, setExecModalOpen] = useState(false);
  const [editingExecution, setEditingExecution] = useState(null);
  const [execSourceMode, setExecSourceMode] = useState('existing'); // 'existing' | 'new'
  const [execForm, setExecForm] = useState({
    id_escola: '',
    id_turma_proj: '',
    data: getTodayISO(),
    id_modelo: '',
    podium: { ...EMPTY_PODIUM },
    assumeAllPresent: false,
    // Inline new model fields when execSourceMode === 'new'
    new_nome_competicao: '',
    new_id_atividade: '',
    new_inline_activity: '',
    pts_1: DEFAULT_COMPETITION_POINTS.pts_1,
    pts_2: DEFAULT_COMPETITION_POINTS.pts_2,
    pts_3: DEFAULT_COMPETITION_POINTS.pts_3,
    pts_4: DEFAULT_COMPETITION_POINTS.pts_4,
  });

  // Delete execution confirmation
  const [deleteExecTarget, setDeleteExecTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const escolaMap = useMemo(
    () => new Map(db.Escolas.map((e) => [e.id_escola, e.nome_escola])),
    [db.Escolas]
  );
  const turmaMap = useMemo(
    () => new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t])),
    [db.Turmas_Projeto]
  );
  const atividadeMap = useMemo(
    () => new Map(db.Atividades.map((a) => [a.id_atividade, a.nome_atividade])),
    [db.Atividades]
  );
  const modeloMap = useMemo(
    () => new Map(db.Modelos_Competicao.map((m) => [m.id_modelo, m])),
    [db.Modelos_Competicao]
  );

  const sortedExecutions = useMemo(
    () =>
      [...db.Execucoes_Competicao].sort((a, b) => {
        const cmp = String(b.data).localeCompare(String(a.data));
        return cmp !== 0 ? cmp : String(b.id_execucao).localeCompare(String(a.id_execucao));
      }),
    [db.Execucoes_Competicao]
  );

  const execClassesForSchool = useMemo(
    () =>
      db.Turmas_Projeto.filter(
        (t) => t.ativa !== false && (!execForm.id_escola || t.id_escola === execForm.id_escola)
      ),
    [db.Turmas_Projeto, execForm.id_escola]
  );

  // Active model preview (either selected existing model or inline new model draft)
  const previewModel = useMemo(() => {
    if (editingExecution) {
      return modeloMap.get(editingExecution.id_modelo) || null;
    }
    if (execSourceMode === 'existing') {
      return modeloMap.get(execForm.id_modelo) || null;
    }
    return {
      nome_competicao: execForm.new_nome_competicao || 'Nova Competição',
      pts_1: Number(execForm.pts_1) || 0,
      pts_2: Number(execForm.pts_2) || 0,
      pts_3: Number(execForm.pts_3) || 0,
      pts_4: Number(execForm.pts_4) || 0,
    };
  }, [editingExecution, execSourceMode, execForm, modeloMap]);

  // Check if selected existing model is blocked for selected class
  const repeatCheck = useMemo(() => {
    if (editingExecution || execSourceMode !== 'existing' || !execForm.id_turma_proj || !execForm.id_modelo) {
      return { allowed: true, existingExecution: null };
    }
    return canClassExecuteModel(
      db.Execucoes_Competicao,
      execForm.id_turma_proj,
      execForm.id_modelo
    );
  }, [db.Execucoes_Competicao, editingExecution, execSourceMode, execForm.id_turma_proj, execForm.id_modelo]);

  // Real-time attendance check + live calculation preview
  const attendanceInfo = useMemo(
    () => getAttendanceForClassDate(db.Chamada, execForm.id_turma_proj, execForm.data),
    [db.Chamada, execForm.id_turma_proj, execForm.data]
  );

  const liveCalculation = useMemo(() => {
    if (!execForm.id_turma_proj || !previewModel) return null;
    const historicalEntries = editingExecution
      ? db.Extrato_Pontos.filter(
          (l) => l.tipo === 'Competicao' && l.origem_id === editingExecution.id_execucao
        )
      : null;
    return calculateCompetitionLedgerEntries({
      id_execucao: editingExecution?.id_execucao || 'PREVIEW',
      data: execForm.data,
      id_turma_proj: execForm.id_turma_proj,
      modelo: previewModel,
      resultado: execForm.podium,
      alunos: db.Alunos,
      chamadas: db.Chamada,
      assumeAllPresent: execForm.assumeAllPresent,
      historicalEntries,
    });
  }, [
    execForm.id_turma_proj,
    execForm.data,
    execForm.podium,
    execForm.assumeAllPresent,
    previewModel,
    editingExecution,
    db.Alunos,
    db.Chamada,
    db.Extrato_Pontos,
  ]);

  // --- Handlers: Activities ---
  const handleAddActivity = async (e) => {
    e.preventDefault();
    if (!newActivityName.trim()) return;
    setSavingActivity(true);
    try {
      await runAction(
        () => api.createActivity({ nome_atividade: newActivityName }),
        'Atividade adicionada ao catálogo!'
      );
      setNewActivityName('');
    } finally {
      setSavingActivity(false);
    }
  };

  const handleDeleteActivity = async (id_atividade) => {
    if (deletingActivityId) return;
    setDeletingActivityId(id_atividade);
    try {
      await runAction(() => api.deleteActivity(id_atividade), 'Atividade removida.');
    } finally {
      setDeletingActivityId(null);
    }
  };

  // --- Handlers: Models ---
  const openNewModelModal = () => {
    setModelForm({
      nome_competicao: '',
      id_atividade: db.Atividades[0]?.id_atividade || '__new__',
      inline_activity: '',
      ...DEFAULT_COMPETITION_POINTS,
    });
    setModelModalOpen(true);
  };

  const handleCreateModelStandalone = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isNewAct = modelForm.id_atividade === '__new__';
      await runAction(
        () =>
          api.createCompetitionModel({
            nome_competicao: modelForm.nome_competicao,
            id_atividade: isNewAct ? '' : modelForm.id_atividade,
            nova_atividade: isNewAct ? modelForm.inline_activity : '',
            pts_1: Number(modelForm.pts_1),
            pts_2: Number(modelForm.pts_2),
            pts_3: Number(modelForm.pts_3),
            pts_4: Number(modelForm.pts_4),
          }),
        'Modelo de competição criado (parâmetros travados como imutáveis)!'
      );
      setModelModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  // --- Handlers: Start / Edit Execution ---
  const openStartCompetition = () => {
    const firstSchool = db.Escolas[0]?.id_escola || '';
    const firstClass =
      db.Turmas_Projeto.find((t) => t.id_escola === firstSchool && t.ativa !== false)
        ?.id_turma_proj || '';

    const firstAvailableModel =
      db.Modelos_Competicao.find(
        (m) => canClassExecuteModel(db.Execucoes_Competicao, firstClass, m.id_modelo).allowed
      )?.id_modelo || '';

    setEditingExecution(null);
    setExecSourceMode(db.Modelos_Competicao.length > 0 ? 'existing' : 'new');
    setExecForm({
      id_escola: firstSchool,
      id_turma_proj: firstClass,
      data: getTodayISO(),
      id_modelo: firstAvailableModel,
      podium: { ...EMPTY_PODIUM },
      assumeAllPresent: false,
      new_nome_competicao: '',
      new_id_atividade: db.Atividades[0]?.id_atividade || '__new__',
      new_inline_activity: '',
      ...DEFAULT_COMPETITION_POINTS,
    });
    setExecModalOpen(true);
  };

  const openEditExecution = (exec) => {
    setEditingExecution(exec);
    setExecSourceMode('existing');
    setExecForm({
      id_escola: exec.id_escola,
      id_turma_proj: exec.id_turma_proj,
      data: String(exec.data).slice(0, 10),
      id_modelo: exec.id_modelo,
      podium: parsePodiumResult(exec.resultado_json),
      assumeAllPresent: !getAttendanceForClassDate(db.Chamada, exec.id_turma_proj, exec.data)
        .hasAttendance,
      new_nome_competicao: '',
      new_id_atividade: '',
      new_inline_activity: '',
      ...DEFAULT_COMPETITION_POINTS,
    });
    setExecModalOpen(true);
  };

  const handleFinalizeCompetition = async (e) => {
    e.preventDefault();
    if (!attendanceInfo.hasAttendance && !execForm.assumeAllPresent) return;
    if (!hasAnyParticipatingTeam(execForm.podium)) return;

    setSaving(true);
    try {
      if (editingExecution) {
        await runAction(
          () =>
            api.updateCompetitionExecution({
              id_execucao: editingExecution.id_execucao,
              data: execForm.data,
              resultado: execForm.podium,
              assumeAllPresent: execForm.assumeAllPresent,
            }),
          'Competição atualizada! Lançamentos anteriores estornados e recalculados.'
        );
        setExecModalOpen(false);
        return;
      }

      if (execSourceMode === 'new') {
        const isNewAct = execForm.new_id_atividade === '__new__';
        await runAction(
          () =>
            api.createModelAndExecuteCompetition({
              nome_competicao: execForm.new_nome_competicao,
              id_atividade: isNewAct ? '' : execForm.new_id_atividade,
              nova_atividade: isNewAct ? execForm.new_inline_activity : '',
              pts_1: Number(execForm.pts_1),
              pts_2: Number(execForm.pts_2),
              pts_3: Number(execForm.pts_3),
              pts_4: Number(execForm.pts_4),
              id_escola: execForm.id_escola,
              id_turma_proj: execForm.id_turma_proj,
              data: execForm.data,
              resultado: execForm.podium,
              assumeAllPresent: execForm.assumeAllPresent,
            }),
          'Nova competição criada, finalizada e pontuação lançada no extrato!'
        );
      } else {
        await runAction(
          () =>
            api.executeCompetition({
              id_modelo: execForm.id_modelo,
              id_escola: execForm.id_escola,
              id_turma_proj: execForm.id_turma_proj,
              data: execForm.data,
              resultado: execForm.podium,
              assumeAllPresent: execForm.assumeAllPresent,
            }),
          'Competição finalizada e pontuação lançada no extrato dos alunos!'
        );
      }
      setExecModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteExecution = async () => {
    if (!deleteExecTarget) return;
    setSaving(true);
    try {
      await runAction(
        () => api.deleteCompetitionExecution(deleteExecTarget.id_execucao),
        'Competição excluída e todos os lançamentos de pontos foram estornados.'
      );
      setDeleteExecTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const goTakeAttendanceFirst = () => {
    setExecModalOpen(false);
    navigate('attendance', {
      id_escola: execForm.id_escola,
      id_turma_proj: execForm.id_turma_proj,
      data: execForm.data,
    });
  };

  const hasParticipatingTeam = hasAnyParticipatingTeam(execForm.podium);

  const canSubmitExecution =
    Boolean(execForm.id_escola && execForm.id_turma_proj && execForm.data) &&
    hasParticipatingTeam &&
    (attendanceInfo.hasAttendance || execForm.assumeAllPresent) &&
    (editingExecution
      ? true
      : execSourceMode === 'existing'
        ? Boolean(execForm.id_modelo) && repeatCheck.allowed
        : Boolean(
            execForm.new_nome_competicao.trim() &&
              (execForm.new_id_atividade !== '__new__'
                ? execForm.new_id_atividade
                : execForm.new_inline_activity.trim())
          ));

  // History for selected model modal
  const modelExecutionsHistory = useMemo(() => {
    if (!selectedModelDetail) return [];
    return db.Execucoes_Competicao.filter(
      (ex) => ex.id_modelo === selectedModelDetail.id_modelo
    ).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  }, [db.Execucoes_Competicao, selectedModelDetail]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs (Strictly 3 Entities) & Start Button */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap rounded-xl border border-slate-800 bg-slate-900 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('executions')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              subTab === 'executions'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <History className="h-4 w-4" />
            Executar / Histórico ({db.Execucoes_Competicao.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('models')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              subTab === 'models'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Layers className="h-4 w-4" />
            Modelos de Competição ({db.Modelos_Competicao.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('activities')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              subTab === 'activities'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
            Catálogo de Atividades ({db.Atividades.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {subTab === 'models' && (
            <button
              type="button"
              onClick={openNewModelModal}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2.5 text-sm font-bold text-violet-300 hover:bg-violet-500/25"
            >
              <Plus className="h-4 w-4" />
              Novo Modelo
            </button>
          )}
          <button
            type="button"
            onClick={openStartCompetition}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
          >
            <Play className="h-4 w-4" />
            Iniciar Competição
          </button>
        </div>
      </div>

      {/* TAB 1: EXECUTAR / HISTÓRICO */}
      {subTab === 'executions' && (
        <>
          {sortedExecutions.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="Nenhuma competição executada"
              description='Clique em "Iniciar Competição" para aplicar um modelo existente ou criar uma nova competição.'
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {sortedExecutions.map((ex) => {
                const modelo = modeloMap.get(ex.id_modelo);
                const activityName = modelo ? atividadeMap.get(modelo.id_atividade) : '—';
                const turma = turmaMap.get(ex.id_turma_proj);
                const podium = parsePodiumResult(ex.resultado_json);
                const ledgerCount = db.Extrato_Pontos.filter(
                  (l) => l.tipo === 'Competicao' && l.origem_id === ex.id_execucao
                ).length;

                return (
                  <div
                    key={ex.id_execucao}
                    className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-100">
                            {modelo?.nome_competicao || 'Competição'}
                          </h3>
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-violet-300">
                            {activityName}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {escolaMap.get(ex.id_escola)} •{' '}
                          <strong className="text-slate-200">{turma?.nome_turma}</strong>
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-violet-400" />
                            {formatDateBR(ex.data)}
                          </span>
                          <span>• {ledgerCount} lançamentos no extrato</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditExecution(ex)}
                          title="Editar pódio (com estorno automático)"
                          className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteExecTarget(ex)}
                          title="Excluir competição (com estorno automático)"
                          className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-red-400 hover:border-red-500/50 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Podium Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      {TEAM_NAMES.map((team) => {
                        const rank = podium[team];
                        const pts = getPointsForRank(modelo, rank);
                        return (
                          <div
                            key={team}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                              rank === 0
                                ? 'border-slate-800 bg-slate-950/40 opacity-60'
                                : 'border-slate-800 bg-slate-950/75'
                            }`}
                          >
                            <TeamBadge team={team} />
                            <div className="text-right">
                              <p
                                className={`text-xs font-extrabold ${
                                  rank === 0 ? 'text-slate-500' : 'text-slate-100'
                                }`}
                              >
                                {rank === 0 ? 'Ausente' : `${rank}º Lugar`}
                              </p>
                              <p className="text-[11px] text-violet-300">
                                {rank === 0 ? '0 pts' : `${pts} pts`}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: MODELOS DE COMPETIÇÃO (PRESETS IMUTÁVEIS) */}
      {subTab === 'models' && (
        <>
          <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs sm:text-sm text-violet-200 flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
            <span>
              <strong>Presets Imutáveis:</strong> Os valores de pontuação (1º ao 4º lugar) são
              travados após a criação. Clique em qualquer modelo para consultar todas as escolas e
              turmas que já o executaram.
            </span>
          </div>

          {db.Modelos_Competicao.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="Nenhum modelo criado"
              description="Crie um modelo definindo a atividade e as pontuações do 1º ao 4º lugar."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {db.Modelos_Competicao.map((modelo) => {
                const execCount = db.Execucoes_Competicao.filter(
                  (ex) => ex.id_modelo === modelo.id_modelo
                ).length;

                return (
                  <button
                    key={modelo.id_modelo}
                    type="button"
                    onClick={() => setSelectedModelDetail(modelo)}
                    className="group rounded-2xl border border-slate-800 bg-slate-900 p-5 text-left hover:border-violet-500/50 transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-100 group-hover:text-violet-300 transition-colors">
                          {modelo.nome_competicao}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Atividade: {atividadeMap.get(modelo.id_atividade) || '—'}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-300">
                        <Lock className="h-3 w-3 text-violet-400" />
                        Imutável
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      {[1, 2, 3, 4].map((pos) => (
                        <div
                          key={pos}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 py-2"
                        >
                          <p className="text-[10px] font-bold uppercase text-slate-500">{pos}º</p>
                          <p className="text-sm font-extrabold text-violet-300">
                            {modelo[`pts_${pos}`]}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs text-slate-400 border-t border-slate-800/80">
                      <span>Criado em {formatDateBR(modelo.criado_em)}</span>
                      <span className="font-bold text-violet-300">
                        {execCount} {execCount === 1 ? 'turma executou' : 'turmas executaram'} →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 3: CATÁLOGO DE ATIVIDADES (JOGOS) */}
      {subTab === 'activities' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddActivity}
            className="flex flex-col gap-2.5 sm:flex-row rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            <input
              type="text"
              required
              value={newActivityName}
              onChange={(e) => setNewActivityName(e.target.value)}
              placeholder="Nome da nova atividade / jogo (Ex.: Corrida de Robôs Autônomos)"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingActivity}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Adicionar Atividade
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {db.Atividades.map((atv) => {
              const linkedModels = db.Modelos_Competicao.filter(
                (m) => m.id_atividade === atv.id_atividade
              ).length;

              return (
                <div
                  key={atv.id_atividade}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-100">{atv.nome_atividade}</p>
                    <p className="text-xs text-slate-400">
                      Usada em {linkedModels}{' '}
                      {linkedModels === 1 ? 'modelo de competição' : 'modelos de competição'}
                    </p>
                  </div>
                  {linkedModels === 0 && (
                    <button
                      type="button"
                      disabled={deletingActivityId === atv.id_atividade}
                      onClick={() => handleDeleteActivity(atv.id_atividade)}
                      title="Remover atividade"
                      className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: INICIAR / EDITAR COMPETIÇÃO */}
      <Modal
        open={execModalOpen}
        onClose={() => setExecModalOpen(false)}
        title={editingExecution ? 'Editar Competição Finalizada' : 'Iniciar Competição'}
        subtitle={
          editingExecution
            ? 'Ao salvar, os pontos anteriores serão estornados e recalculados automaticamente'
            : 'Selecione um modelo existente ou crie um novo modelo imutável'
        }
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleFinalizeCompetition} className="space-y-5">
          {/* Choice: Existing vs New Model (only when creating a new execution) */}
          {!editingExecution && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setExecSourceMode('existing')}
                className={`rounded-xl border px-4 py-3 text-left transition-all ${
                  execSourceMode === 'existing'
                    ? 'border-violet-500 bg-violet-600/20 text-slate-100'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100'
                }`}
              >
                <p className="text-sm font-bold">Utilizar competição existente</p>
                <p className="text-xs opacity-80">Reaproveitar preset com pontuação travada</p>
              </button>
              <button
                type="button"
                onClick={() => setExecSourceMode('new')}
                className={`rounded-xl border px-4 py-3 text-left transition-all ${
                  execSourceMode === 'new'
                    ? 'border-violet-500 bg-violet-600/20 text-slate-100'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100'
                }`}
              >
                <p className="text-sm font-bold">Criar nova competição</p>
                <p className="text-xs opacity-80">Definir novo modelo, atividade e pontuação</p>
              </button>
            </div>
          )}

          {/* School, Class, Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Escola *
              </label>
              <select
                required
                disabled={Boolean(editingExecution)}
                value={execForm.id_escola}
                onChange={(e) => {
                  const nextSchool = e.target.value;
                  const firstClass =
                    db.Turmas_Projeto.find((t) => t.id_escola === nextSchool && t.ativa !== false)
                      ?.id_turma_proj || '';
                  const firstAvailableModel =
                    db.Modelos_Competicao.find(
                      (m) => canClassExecuteModel(db.Execucoes_Competicao, firstClass, m.id_modelo).allowed
                    )?.id_modelo || '';
                  setExecForm((f) => ({
                    ...f,
                    id_escola: nextSchool,
                    id_turma_proj: firstClass,
                    id_modelo: firstAvailableModel,
                    assumeAllPresent: false,
                  }));
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 disabled:opacity-60 focus:border-violet-500 focus:outline-none"
              >
                {db.Escolas.map((esc) => (
                  <option key={esc.id_escola} value={esc.id_escola}>
                    {esc.nome_escola}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Turma do Projeto *
              </label>
              <select
                required
                disabled={Boolean(editingExecution)}
                value={execForm.id_turma_proj}
                onChange={(e) => {
                  const nextClass = e.target.value;
                  const firstAvailableModel =
                    db.Modelos_Competicao.find(
                      (m) => canClassExecuteModel(db.Execucoes_Competicao, nextClass, m.id_modelo).allowed
                    )?.id_modelo || '';
                  setExecForm((f) => ({
                    ...f,
                    id_turma_proj: nextClass,
                    id_modelo: firstAvailableModel,
                    assumeAllPresent: false,
                  }));
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 disabled:opacity-60 focus:border-violet-500 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {execClassesForSchool.map((t) => (
                  <option key={t.id_turma_proj} value={t.id_turma_proj}>
                    {t.nome_turma} ({t.turno})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Data *
              </label>
              <input
                type="date"
                required
                value={execForm.data}
                onChange={(e) =>
                  setExecForm((f) => ({ ...f, data: e.target.value, assumeAllPresent: false }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Model Selection or Inline Creation */}
          {!editingExecution && execSourceMode === 'existing' ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Selecionar Modelo de Competição *
              </label>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {db.Modelos_Competicao.map((m) => {
                  const status = canClassExecuteModel(
                    db.Execucoes_Competicao,
                    execForm.id_turma_proj,
                    m.id_modelo
                  );
                  const selected = execForm.id_modelo === m.id_modelo;
                  return (
                    <button
                      key={m.id_modelo}
                      type="button"
                      disabled={!status.allowed}
                      onClick={() => setExecForm((f) => ({ ...f, id_modelo: m.id_modelo }))}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                        !status.allowed
                          ? 'border-slate-800 bg-slate-950/40 opacity-50 cursor-not-allowed'
                          : selected
                            ? 'border-violet-500 bg-violet-600/15'
                            : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-100 truncate">{m.nome_competicao}</p>
                        <p className="text-xs text-slate-400">
                          {atividadeMap.get(m.id_atividade)} •{' '}
                          <span className="text-violet-300">
                            1º: {m.pts_1} | 2º: {m.pts_2} | 3º: {m.pts_3} | 4º: {m.pts_4}
                          </span>
                        </p>
                      </div>
                      {!status.allowed ? (
                        <span className="shrink-0 rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-300">
                          Já aplicada nesta turma
                        </span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-300">
                          <Lock className="h-3 w-3 text-violet-400" />
                          Travado
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {!repeatCheck.allowed && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                  <strong>Repetição bloqueada:</strong> Esta turma já executou este modelo em{' '}
                  {formatDateBR(repeatCheck.existingExecution?.data)}. Selecione outro modelo ou
                  escolha <strong>“Criar nova competição”</strong> com um nome distinto (ex.: Etapa
                  2).
                </div>
              )}
            </div>
          ) : !editingExecution && execSourceMode === 'new' ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Novo Modelo de Competição (Imutável após criação)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Nome da Competição *
                  </label>
                  <input
                    type="text"
                    required
                    value={execForm.new_nome_competicao}
                    onChange={(e) =>
                      setExecForm((f) => ({ ...f, new_nome_competicao: e.target.value }))
                    }
                    placeholder="Ex.: Copa Memória — Etapa 2"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Atividade (Jogo) *
                  </label>
                  <select
                    value={execForm.new_id_atividade}
                    onChange={(e) =>
                      setExecForm((f) => ({ ...f, new_id_atividade: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    {db.Atividades.map((a) => (
                      <option key={a.id_atividade} value={a.id_atividade}>
                        {a.nome_atividade}
                      </option>
                    ))}
                    <option value="__new__">+ Criar nova atividade agora...</option>
                  </select>
                </div>
              </div>

              {execForm.new_id_atividade === '__new__' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-violet-300">
                    Nome da Nova Atividade *
                  </label>
                  <input
                    type="text"
                    required
                    value={execForm.new_inline_activity}
                    onChange={(e) =>
                      setExecForm((f) => ({ ...f, new_inline_activity: e.target.value }))
                    }
                    placeholder="Ex.: Labirinto Programável"
                    className="w-full rounded-xl border border-violet-500/40 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((pos) => (
                  <div key={pos}>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      {pos}º Lugar (pts)
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={execForm[`pts_${pos}`]}
                      onChange={(e) =>
                        setExecForm((f) => ({ ...f, [`pts_${pos}`]: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-center text-sm font-bold text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Locked Model Header during Edit */
            previewModel && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-100">{previewModel.nome_competicao}</p>
                  <p className="text-xs text-slate-400">
                    Pontuação travada: 1º {previewModel.pts_1} • 2º {previewModel.pts_2} • 3º{' '}
                    {previewModel.pts_3} • 4º {previewModel.pts_4}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-violet-300">
                  <Lock className="h-3.5 w-3.5" />
                  Preset Imutável
                </span>
              </div>
            )
          )}

          {/* Podium Selector (Supports Ties + Absent Team) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Definição do Pódio (Permite Empates e Equipe Ausente)
              </label>
              <span className="text-[11px] text-slate-400">
                Empatadas recebem pontuação integral da colocação
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {TEAM_NAMES.map((team) => {
                const rank = execForm.podium[team];
                const pts = getPointsForRank(previewModel, rank);
                return (
                  <div
                    key={team}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <TeamBadge team={team} size="md" />
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={rank}
                        onChange={(e) =>
                          setExecForm((f) => ({
                            ...f,
                            podium: { ...f.podium, [team]: Number(e.target.value) },
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-slate-100 focus:border-violet-500 focus:outline-none"
                      >
                        {PODIUM_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <span className="w-14 text-right text-xs font-extrabold text-violet-300">
                        {pts} pts
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {!hasParticipatingTeam && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                Selecione ao menos uma equipe participante (1º ao 4º lugar) antes de finalizar.
              </div>
            )}
          </div>

          {/* Attendance Cross-Check & 50% Rule Warning */}
          {execForm.id_turma_proj && (
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                attendanceInfo.hasAttendance
                  ? 'border-emerald-500/30 bg-emerald-500/10'
                  : 'border-amber-500/40 bg-amber-500/10'
              }`}
            >
              {attendanceInfo.hasAttendance ? (
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-bold">
                      Chamada encontrada para {formatDateBR(execForm.data)} — Regra dos 50% ativa!
                    </p>
                    {liveCalculation && (
                      <p className="mt-0.5 text-xs text-emerald-300/90">
                        Serão gerados <strong>{liveCalculation.summary.totalEntries}</strong>{' '}
                        lançamentos: <strong>{liveCalculation.summary.presentCount}</strong> aluno(s)
                        presente(s) (100%) e <strong>{liveCalculation.summary.absentCount}</strong>{' '}
                        faltante(s) (50%). Total distribuído:{' '}
                        <strong>{formatPoints(liveCalculation.summary.totalPointsAwarded)} pts</strong>.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-200">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                    <div>
                      <p className="font-bold">
                        Nenhuma chamada registrada para esta turma em {formatDateBR(execForm.data)}
                      </p>
                      <p className="mt-0.5 text-xs text-amber-200/80">
                        Para aplicar a regra dos 50% aos alunos faltantes, faça a chamada primeiro ou
                        confirme abaixo que todos os alunos ativos estiveram presentes.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-1">
                    <button
                      type="button"
                      onClick={goTakeAttendanceFirst}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Ir fazer a Chamada primeiro
                    </button>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={execForm.assumeAllPresent}
                        onChange={(e) =>
                          setExecForm((f) => ({ ...f, assumeAllPresent: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-600"
                      />
                      Confirmar todos como presentes (100%)
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExecModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !canSubmitExecution}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-40"
            >
              {saving
                ? 'Processando...'
                : editingExecution
                  ? 'Estornar e Salvar Novo Pódio'
                  : 'Finalizar e Lançar Pontos'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: NOVO MODELO DE COMPETIÇÃO */}
      <Modal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        title="Criar Modelo de Competição"
        subtitle="Os valores de pontuação ficam travados (imutáveis) após a criação"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateModelStandalone} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Nome da Competição *
            </label>
            <input
              type="text"
              required
              value={modelForm.nome_competicao}
              onChange={(e) => setModelForm((f) => ({ ...f, nome_competicao: e.target.value }))}
              placeholder="Ex.: Desafio Robótico — Fase 2"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Atividade (Jogo) *
            </label>
            <select
              value={modelForm.id_atividade}
              onChange={(e) => setModelForm((f) => ({ ...f, id_atividade: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              {db.Atividades.map((a) => (
                <option key={a.id_atividade} value={a.id_atividade}>
                  {a.nome_atividade}
                </option>
              ))}
              <option value="__new__">+ Criar nova atividade na hora...</option>
            </select>
          </div>

          {modelForm.id_atividade === '__new__' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-violet-300">
                Nome da Nova Atividade *
              </label>
              <input
                type="text"
                required
                value={modelForm.inline_activity}
                onChange={(e) => setModelForm((f) => ({ ...f, inline_activity: e.target.value }))}
                placeholder="Ex.: Batalha de Algoritmos"
                className="w-full rounded-xl border border-violet-500/40 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Pontuação do 1º ao 4º Lugar (Padrão: 100 / 80 / 60 / 40)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((pos) => (
                <div key={pos}>
                  <span className="mb-1 block text-center text-[11px] font-bold text-slate-400">
                    {pos}º Lugar
                  </span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={modelForm[`pts_${pos}`]}
                    onChange={(e) =>
                      setModelForm((f) => ({ ...f, [`pts_${pos}`]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-center text-sm font-bold text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModelModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Criar Modelo Imutável'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CONSULTA POR MODELO (HISTÓRICO DE TURMAS QUE EXECUTARAM) */}
      <Modal
        open={Boolean(selectedModelDetail)}
        onClose={() => setSelectedModelDetail(null)}
        title={selectedModelDetail?.nome_competicao || 'Detalhes do Modelo'}
        subtitle={`Atividade: ${atividadeMap.get(selectedModelDetail?.id_atividade) || '—'} • Criado em ${formatDateBR(selectedModelDetail?.criado_em)}`}
        maxWidth="max-w-2xl"
      >
        {selectedModelDetail && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2 text-center">
              {[1, 2, 3, 4].map((pos) => (
                <div
                  key={pos}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 py-2.5"
                >
                  <p className="text-[11px] font-bold text-slate-400">{pos}º Lugar</p>
                  <p className="text-lg font-extrabold text-violet-300">
                    {selectedModelDetail[`pts_${pos}`]} pts
                  </p>
                </div>
              ))}
            </div>

            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 pt-1">
              Escolas e Turmas que já executaram ({modelExecutionsHistory.length})
            </h4>

            {modelExecutionsHistory.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-sm text-slate-400">
                Nenhuma turma executou este modelo ainda.
              </p>
            ) : (
              <div className="space-y-3">
                {modelExecutionsHistory.map((ex) => {
                  const podium = parsePodiumResult(ex.resultado_json);
                  const turma = turmaMap.get(ex.id_turma_proj);
                  return (
                    <div
                      key={ex.id_execucao}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-100">
                            {escolaMap.get(ex.id_escola)} — {turma?.nome_turma}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-slate-400">
                          {formatDateBR(ex.data)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TEAM_NAMES.map((t) => (
                          <div
                            key={t}
                            className="flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs border border-slate-800"
                          >
                            <span className="flex items-center gap-1.5 font-medium text-slate-200">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: TEAM_MAP[t].color }}
                              />
                              {t}
                            </span>
                            <span className="font-bold text-violet-300">
                              {podium[t] === 0 ? 'Aus.' : `${podium[t]}º`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* CONFIRM DELETE EXECUTION WITH AUTOMATIC REVERSAL */}
      <ConfirmDialog
        open={Boolean(deleteExecTarget)}
        title="Excluir Competição e Estornar Pontos"
        variant="danger"
        confirmLabel="Excluir e Estornar"
        loading={saving}
        description="Tem certeza que deseja excluir esta execução? Todos os registros de pontuação vinculados a esta competição no Extrato_Pontos serão removidos/estornados automaticamente, e a turma voltará a poder executar este modelo."
        onConfirm={handleConfirmDeleteExecution}
        onCancel={() => setDeleteExecTarget(null)}
      />
    </div>
  );
}
