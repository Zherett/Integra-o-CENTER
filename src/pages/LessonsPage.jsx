import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Check,
  CheckCircle2,
  ImageIcon,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Tag,
  X,
} from '../components/icons/GeoIcons';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { DEFAULT_LESSON_PILLS, SEGMENT_MAP } from '../utils/constants';
import { formatDateBR, getTodayISO, safeJsonParse } from '../utils/formatters';
import { getLessonSchoolProgress } from '../utils/rules';

function LessonCover({ url, title, className = 'h-44 w-full' }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const failed = Boolean(url) && failedUrl === url;

  if (!url || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-violet-600/20 via-slate-900 to-indigo-600/20 text-violet-300 border-b border-slate-800 ${className}`}
      >
        <Sparkles className="h-9 w-9 mb-2 text-violet-400" />
        <span className="px-4 text-center text-xs font-semibold text-slate-300 line-clamp-1">
          {title || 'Bloco de Formação • Projeto Integração'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={title}
      onError={() => setFailedUrl(url)}
      className={`object-cover bg-slate-950 ${className}`}
    />
  );
}

export default function LessonsPage() {
  const { db, runAction } = useApp();

  // Reorder ("Organizar") mode
  const [reorderMode, setReorderMode] = useState(false);
  const [draftOrderedIds, setDraftOrderedIds] = useState([]);
  const [saving, setSaving] = useState(false);

  // Create / Edit Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [customPillInput, setCustomPillInput] = useState('');
  const [form, setForm] = useState({
    titulo: '',
    imagem_url: '',
    descricao: '',
    para_5_ano: true,
    para_6_a_9: true,
    pilulas: [],
  });

  // View Modal (Lesson details + School/Class Completion Checklist)
  const [viewingLessonId, setViewingLessonId] = useState(null);
  const [viewSchoolId, setViewSchoolId] = useState('');
  const [completionDate, setCompletionDate] = useState(() => getTodayISO());
  const [togglingClassId, setTogglingClassId] = useState(null);

  const orderedLessons = useMemo(() => {
    const base = [...db.Aulas].sort((a, b) => Number(a.ordem) - Number(b.ordem));
    if (!reorderMode || draftOrderedIds.length === 0) return base;
    const map = new Map(base.map((a) => [a.id_aula, a]));
    return draftOrderedIds.map((id) => map.get(id)).filter(Boolean);
  }, [db.Aulas, reorderMode, draftOrderedIds]);

  const viewingLesson = useMemo(
    () => db.Aulas.find((a) => a.id_aula === viewingLessonId) || null,
    [db.Aulas, viewingLessonId]
  );

  // Collect all known custom pills across existing lessons so user can reuse them easily
  const availablePills = useMemo(() => {
    const set = new Set(DEFAULT_LESSON_PILLS);
    for (const aula of db.Aulas) {
      const list = safeJsonParse(aula.pilulas_json, []);
      if (Array.isArray(list)) list.forEach((p) => p && set.add(p));
    }
    form.pilulas.forEach((p) => p && set.add(p));
    return Array.from(set);
  }, [db.Aulas, form.pilulas]);

  const startReorderMode = () => {
    const ids = [...db.Aulas]
      .sort((a, b) => Number(a.ordem) - Number(b.ordem))
      .map((a) => a.id_aula);
    setDraftOrderedIds(ids);
    setReorderMode(true);
  };

  const moveLesson = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= draftOrderedIds.length) return;
    setDraftOrderedIds((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const saveReorder = async () => {
    setSaving(true);
    try {
      await runAction(() => api.reorderLessons(draftOrderedIds), 'Ordem das aulas salva!');
      setReorderMode(false);
    } finally {
      setSaving(false);
    }
  };

  const openCreateModal = () => {
    setEditingLesson(null);
    setCustomPillInput('');
    setForm({
      titulo: '',
      imagem_url: '',
      descricao: '',
      para_5_ano: true,
      para_6_a_9: true,
      pilulas: [],
    });
    setFormModalOpen(true);
  };

  const openEditModal = (aula) => {
    setViewingLessonId(null);
    setEditingLesson(aula);
    setCustomPillInput('');
    setForm({
      titulo: aula.titulo || '',
      imagem_url: aula.imagem_url || '',
      descricao: aula.descricao || '',
      para_5_ano: Boolean(aula.para_5_ano),
      para_6_a_9: Boolean(aula.para_6_a_9),
      pilulas: safeJsonParse(aula.pilulas_json, []),
    });
    setFormModalOpen(true);
  };

  const openViewModal = (aula) => {
    if (reorderMode) return;
    setViewingLessonId(aula.id_aula);
    setViewSchoolId(db.Escolas[0]?.id_escola || '');
    setCompletionDate(getTodayISO());
  };

  const togglePill = (pill) => {
    setForm((f) => ({
      ...f,
      pilulas: f.pilulas.includes(pill)
        ? f.pilulas.filter((p) => p !== pill)
        : [...f.pilulas, pill],
    }));
  };

  const addCustomPill = () => {
    const clean = customPillInput.trim();
    if (!clean) return;
    if (!form.pilulas.includes(clean)) {
      setForm((f) => ({ ...f, pilulas: [...f.pilulas, clean] }));
    }
    setCustomPillInput('');
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingLesson) {
        await runAction(
          () => api.updateLesson(editingLesson.id_aula, form),
          'Aula atualizada com sucesso!'
        );
      } else {
        await runAction(() => api.createLesson(form), 'Nova aula adicionada ao final da lista!');
      }
      setFormModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleClassDone = async (turma, currentDone) => {
    if (!viewingLesson || togglingClassId) return;
    setTogglingClassId(turma.id_turma_proj);
    try {
      const targetDate = completionDate || getTodayISO();
      await runAction(
        () =>
          api.toggleLessonProgress({
            id_aula: viewingLesson.id_aula,
            id_escola: turma.id_escola,
            id_turma_proj: turma.id_turma_proj,
            concluida: !currentDone,
            data_conclusao: !currentDone ? targetDate : '',
          }),
        !currentDone
          ? `Aula marcada como concluída na turma ${turma.nome_turma} em ${formatDateBR(targetDate)}!`
          : `Conclusão removida da turma ${turma.nome_turma}.`
      );
    } finally {
      setTogglingClassId(null);
    }
  };

  const viewSchoolProgress = useMemo(() => {
    if (!viewingLesson || !viewSchoolId) return null;
    return getLessonSchoolProgress(viewingLesson, db.Turmas_Projeto, db.Aulas_Progresso, viewSchoolId);
  }, [viewingLesson, viewSchoolId, db.Turmas_Projeto, db.Aulas_Progresso]);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100">Blocos de Formação (Aulas)</h2>
          <p className="text-xs text-slate-400">
            Ordenadas por sequência curricular • Clique em uma aula para controlar conclusão por
            turma
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {reorderMode ? (
            <>
              <button
                type="button"
                onClick={() => setReorderMode(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveReorder}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Salvando...' : 'Salvar Nova Ordem'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={startReorderMode}
                disabled={orderedLessons.length < 2}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-slate-800 disabled:opacity-40"
              >
                <ArrowUpDown className="h-4 w-4 text-violet-400" />
                Organizar
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
              >
                <Plus className="h-4 w-4" />
                Nova Aula
              </button>
            </>
          )}
        </div>
      </div>

      {reorderMode && (
        <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-xs sm:text-sm text-violet-200">
          <strong>Modo de Organização Ativo:</strong> Use as setas laterais para subir ou descer cada
          aula e clique em <strong>Salvar Nova Ordem</strong> quando terminar.
        </div>
      )}

      {/* Lessons Ordered List */}
      {orderedLessons.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Nenhuma aula cadastrada"
          description='Clique em "Nova Aula" para iniciar a trilha pedagógica do ciclo 2027.'
        />
      ) : (
        <div className="space-y-3">
          {orderedLessons.map((aula, index) => {
            const pills = safeJsonParse(aula.pilulas_json, []);
            const globalProg = getLessonSchoolProgress(
              aula,
              db.Turmas_Projeto,
              db.Aulas_Progresso,
              null
            );

            return (
              <div
                key={aula.id_aula}
                onClick={() => openViewModal(aula)}
                className={`group flex items-stretch gap-3 rounded-2xl border bg-slate-900 p-3.5 sm:p-4 transition-all ${
                  reorderMode
                    ? 'border-violet-500/40'
                    : 'cursor-pointer border-slate-800 hover:border-violet-500/50 hover:bg-slate-900/90'
                }`}
              >
                {/* Reorder arrows (when Organizar is active) */}
                {reorderMode && (
                  <div className="flex flex-col items-center justify-center gap-1.5 pr-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveLesson(index, -1);
                      }}
                      aria-label="Subir aula"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-100 hover:border-violet-500 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === orderedLessons.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveLesson(index, 1);
                      }}
                      aria-label="Descer aula"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-100 hover:border-violet-500 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Order badge + Thumbnail */}
                <div className="hidden sm:block relative h-24 w-36 shrink-0 overflow-hidden rounded-xl border border-slate-800">
                  <LessonCover url={aula.imagem_url} title={aula.titulo} className="h-full w-full" />
                  <span className="absolute left-2 top-2 rounded-lg bg-slate-950/85 px-2 py-0.5 text-xs font-extrabold text-violet-300 border border-violet-500/30">
                    #{reorderMode ? index + 1 : aula.ordem}
                  </span>
                </div>

                {/* Content */}
                <div className="flex flex-1 flex-col justify-between min-w-0 gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="sm:hidden rounded-md bg-violet-500/20 px-2 py-0.5 text-xs font-extrabold text-violet-300">
                        Aula #{reorderMode ? index + 1 : aula.ordem}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-100 group-hover:text-violet-300 transition-colors">
                        {aula.titulo}
                      </h3>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs sm:text-sm text-slate-400">
                      {aula.descricao || 'Sem descrição cadastrada.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {aula.para_5_ano && (
                        <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                          5º Ano
                        </span>
                      )}
                      {aula.para_6_a_9 && (
                        <span className="rounded-md border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-300">
                          6º ao 9º Ano
                        </span>
                      )}
                      {Array.isArray(pills) &&
                        pills.map((pill) => (
                          <span
                            key={pill}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300"
                          >
                            <Tag className="h-2.5 w-2.5 text-violet-400" />
                            {pill}
                          </span>
                        ))}
                    </div>

                    <span className="text-xs font-semibold text-slate-400 shrink-0">
                      {globalProg.completed}/{globalProg.total} turmas concluídas
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL: VISUALIZAR AULA + CONTROLE DE CONCLUSÃO POR ESCOLA/TURMA */}
      <Modal
        open={Boolean(viewingLesson)}
        onClose={() => setViewingLessonId(null)}
        title={viewingLesson ? `Aula ${viewingLesson.ordem} — ${viewingLesson.titulo}` : ''}
        subtitle="Detalhes do bloco formativo e controle de conclusão por escola"
        maxWidth="max-w-3xl"
        headerActions={
          viewingLesson ? (
            <button
              type="button"
              onClick={() => openEditModal(viewingLesson)}
              title="Editar aula"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-violet-500/25"
            >
              <Pencil className="h-4 w-4" />
              <span className="hidden sm:inline">Editar</span>
            </button>
          ) : null
        }
      >
        {viewingLesson && (
          <div className="space-y-5">
            {/* Cover Image */}
            <div className="overflow-hidden rounded-2xl border border-slate-800">
              <LessonCover
                url={viewingLesson.imagem_url}
                title={viewingLesson.titulo}
                className="h-52 sm:h-60 w-full"
              />
            </div>

            {/* Segment badges & Content pills */}
            <div className="flex flex-wrap items-center gap-2">
              {viewingLesson.para_5_ano && (
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
                  Público: 5º Ano
                </span>
              )}
              {viewingLesson.para_6_a_9 && (
                <span className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-xs font-bold text-violet-300">
                  Público: 6º ao 9º Ano
                </span>
              )}
              {safeJsonParse(viewingLesson.pilulas_json, []).map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200"
                >
                  <Tag className="h-3 w-3 text-violet-400" />
                  {pill}
                </span>
              ))}
            </div>

            {/* Description */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
              <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                Descrição da Aula
              </h4>
              <p className="whitespace-pre-line text-sm text-slate-200 leading-relaxed">
                {viewingLesson.descricao || 'Nenhuma descrição informada.'}
              </p>
            </div>

            {/* School/Class Completion Tracker */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-100">
                    Controle de Conclusão por Escola e Turma
                  </h4>
                  <p className="text-xs text-slate-400">
                    Exibe apenas turmas compatíveis com o segmento marcado nesta aula
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                      Data de Conclusão
                    </label>
                    <input
                      type="date"
                      value={completionDate}
                      onChange={(e) => setCompletionDate(e.target.value)}
                      className="w-full sm:w-auto rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                      Escola
                    </label>
                    <select
                      value={viewSchoolId}
                      onChange={(e) => setViewSchoolId(e.target.value)}
                      className="w-full sm:w-auto rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-100 focus:border-violet-500 focus:outline-none"
                    >
                      {db.Escolas.map((esc) => (
                        <option key={esc.id_escola} value={esc.id_escola}>
                          {esc.nome_escola}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {viewSchoolProgress && (
                <>
                  {/* Explicit Progress Indicator */}
                  <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-bold text-violet-200">
                        {viewSchoolProgress.total === 0
                          ? 'Nenhuma turma compatível nesta escola'
                          : viewSchoolProgress.remaining === 0
                            ? `${viewSchoolProgress.completed} de ${viewSchoolProgress.total} turmas concluídas — todas finalizadas!`
                            : `${viewSchoolProgress.completed} de ${viewSchoolProgress.total} turmas concluídas — ${
                                viewSchoolProgress.remaining === 1
                                  ? 'falta 1'
                                  : `faltam ${viewSchoolProgress.remaining}`
                              }`}
                      </span>
                      <span className="font-extrabold text-violet-300">
                        {viewSchoolProgress.percent}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-600 to-emerald-400 transition-all duration-300"
                        style={{ width: `${viewSchoolProgress.percent}%` }}
                      />
                    </div>
                  </div>

                  {/* Checkboxes for compatible classes */}
                  {viewSchoolProgress.classes.length > 0 && (
                    <div className="space-y-2">
                      {viewSchoolProgress.classes.map(({ turma, concluida, data_conclusao }) => (
                        <button
                          key={turma.id_turma_proj}
                          type="button"
                          disabled={togglingClassId === turma.id_turma_proj}
                          onClick={() => handleToggleClassDone(turma, concluida)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all disabled:opacity-60 ${
                            concluida
                              ? 'border-emerald-500/40 bg-emerald-500/10'
                              : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                concluida
                                  ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                                  : 'border-slate-600 bg-slate-950 text-transparent'
                              }`}
                            >
                              <Check className="h-4 w-4 stroke-[3]" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-100">{turma.nome_turma}</p>
                              <p className="text-xs text-slate-400">
                                {SEGMENT_MAP[turma.segmento]?.label} • Turno {turma.turno}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            {concluida ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {formatDateBR(data_conclusao)}
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-400">
                                Pendente
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: CRIAR / EDITAR AULA */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingLesson ? 'Editar Aula' : 'Nova Aula'}
        subtitle="Configure capa por link externo, segmento e pílulas de conteúdo"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Nome da Aula *
            </label>
            <input
              type="text"
              required
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
              placeholder="Ex.: Oficina de Sensores Ultrassônicos"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              URL de Imagem Externa (Sem upload)
            </label>
            <div className="relative">
              <ImageIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="url"
                value={form.imagem_url}
                onChange={(e) => setForm((f) => ({ ...f, imagem_url: e.target.value }))}
                placeholder="https://exemplo.com/imagem-da-aula.jpg"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            {/* Live Preview with Fallback */}
            <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-800">
              <LessonCover
                url={form.imagem_url}
                title={form.titulo || 'Pré-visualização da capa'}
                className="h-36 w-full"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Descrição (Texto curto ou longo)
            </label>
            <textarea
              rows={4}
              value={form.descricao}
              onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
              placeholder="Objetivos pedagógicos, materiais necessários e passo a passo da dinâmica..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          {/* Segment Checkboxes (Both checked by default) */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-300">
              Público / Segmento *
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-100">
                <input
                  type="checkbox"
                  checked={form.para_5_ano}
                  onChange={(e) => setForm((f) => ({ ...f, para_5_ano: e.target.checked }))}
                  className="h-5 w-5 rounded border-slate-600 bg-slate-800 text-violet-600 focus:ring-violet-500"
                />
                5º Ano
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-100">
                <input
                  type="checkbox"
                  checked={form.para_6_a_9}
                  onChange={(e) => setForm((f) => ({ ...f, para_6_a_9: e.target.checked }))}
                  className="h-5 w-5 rounded border-slate-600 bg-slate-800 text-violet-600 focus:ring-violet-500"
                />
                6º ao 9º Ano
              </label>
            </div>
            {!form.para_5_ano && !form.para_6_a_9 && (
              <p className="mt-2 text-xs text-red-400">
                Marque pelo menos um segmento para a aula.
              </p>
            )}
          </div>

          {/* Content Pills */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
              Pílulas de Conteúdo (Tags)
            </label>
            <div className="flex flex-wrap gap-2">
              {availablePills.map((pill) => {
                const active = form.pilulas.includes(pill);
                return (
                  <button
                    key={pill}
                    type="button"
                    onClick={() => togglePill(pill)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Tag className="h-3 w-3" />
                    {pill}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customPillInput}
                onChange={(e) => setCustomPillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomPill();
                  }
                }}
                placeholder="Adicionar pílula personalizada (Ex.: Robótica Prática)"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomPill}
                className="rounded-xl border border-violet-500/40 bg-violet-500/15 px-3.5 py-2 text-xs font-bold text-violet-300 hover:bg-violet-500/25"
              >
                + Adicionar
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || (!form.para_5_ano && !form.para_6_a_9)}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Salvando...' : editingLesson ? 'Salvar Alterações' : 'Criar Aula'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
