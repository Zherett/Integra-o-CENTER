import { useMemo, useState } from 'react';
import { Award, Filter, Medal, MinusCircle, PlusCircle, Search } from '../components/icons/GeoIcons';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import TeamBadge from '../components/common/TeamBadge';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { SERIES_ORIGEM, TEAM_MAP, TEAM_NAMES } from '../utils/constants';
import { formatPoints, getTodayISO, normalizeText } from '../utils/formatters';
import { computeStudentPointsMap, computeTeamScores } from '../utils/rules';

export default function PointsPage() {
  const { db, runAction, openStudentAudit } = useApp();

  const [filterSchool, setFilterSchool] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterSerie, setFilterSerie] = useState('');
  const [filterTeam, setFilterTeam] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Manual Points Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    id_escola: '',
    id_turma_proj: '',
    id_aluno: '',
    modo: 'Bonificacao', // 'Bonificacao' | 'Penalidade'
    quantidade: '20',
    data: getTodayISO(),
    descricao: '',
  });

  const escolaMap = useMemo(
    () => new Map(db.Escolas.map((e) => [e.id_escola, e.nome_escola])),
    [db.Escolas]
  );
  const turmaMap = useMemo(
    () => new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t])),
    [db.Turmas_Projeto]
  );

  const pointsByStudent = useMemo(
    () => computeStudentPointsMap(db.Extrato_Pontos),
    [db.Extrato_Pontos]
  );

  const filterClassOptions = useMemo(
    () =>
      db.Turmas_Projeto.filter(
        (t) => t.ativa !== false && (!filterSchool || t.id_escola === filterSchool)
      ),
    [db.Turmas_Projeto, filterSchool]
  );

  const teamComparison = useMemo(
    () =>
      computeTeamScores({
        extrato: db.Extrato_Pontos,
        alunos: db.Alunos,
        turmas: db.Turmas_Projeto,
        filters: {
          id_escola: filterSchool || undefined,
          id_turma_proj: filterClass || undefined,
          serie_origem: filterSerie || undefined,
        },
      }),
    [db.Extrato_Pontos, db.Alunos, db.Turmas_Projeto, filterSchool, filterClass, filterSerie]
  );

  const maxTeamPts = Math.max(1, ...teamComparison.map((t) => Math.max(0, t.pontos)));

  const rankedStudents = useMemo(() => {
    const q = normalizeText(searchTerm);
    return db.Alunos.filter((a) => {
      if (a.status !== 'Ativo') return false;
      if (filterSchool && a.id_escola !== filterSchool) return false;
      if (filterClass && a.id_turma_proj !== filterClass) return false;
      if (filterSerie && a.serie_origem !== filterSerie) return false;
      if (filterTeam && a.equipe !== filterTeam) return false;
      if (q && !normalizeText(`${a.nome_completo} ${a.turma_origem}`).includes(q)) return false;
      return true;
    })
      .map((a) => ({
        ...a,
        totalPoints: pointsByStudent.get(a.id_aluno) || 0,
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints || a.nome_completo.localeCompare(b.nome_completo));
  }, [db.Alunos, filterSchool, filterClass, filterSerie, filterTeam, searchTerm, pointsByStudent]);

  // Modal dependent dropdowns
  const modalClasses = useMemo(
    () =>
      db.Turmas_Projeto.filter(
        (t) => t.ativa !== false && (!form.id_escola || t.id_escola === form.id_escola)
      ),
    [db.Turmas_Projeto, form.id_escola]
  );

  const modalStudents = useMemo(
    () =>
      db.Alunos.filter(
        (a) => a.status === 'Ativo' && a.id_turma_proj === form.id_turma_proj
      ).sort((a, b) => a.nome_completo.localeCompare(b.nome_completo)),
    [db.Alunos, form.id_turma_proj]
  );

  const openManualModal = () => {
    const firstSchool = filterSchool || db.Escolas[0]?.id_escola || '';
    const firstClass =
      filterClass ||
      db.Turmas_Projeto.find((t) => t.id_escola === firstSchool && t.ativa !== false)
        ?.id_turma_proj ||
      '';
    const firstStudent =
      db.Alunos.find((a) => a.id_turma_proj === firstClass && a.status === 'Ativo')?.id_aluno || '';
    setForm({
      id_escola: firstSchool,
      id_turma_proj: firstClass,
      id_aluno: firstStudent,
      modo: 'Bonificacao',
      quantidade: '20',
      data: getTodayISO(),
      descricao: '',
    });
    setModalOpen(true);
  };

  const handleAssignPoints = async (e) => {
    e.preventDefault();
    const targetStudent = db.Alunos.find((a) => a.id_aluno === form.id_aluno);
    if (!targetStudent) return;

    setSaving(true);
    try {
      await runAction(
        () =>
          api.addManualPoints({
            id_aluno: targetStudent.id_aluno,
            id_turma_proj: targetStudent.id_turma_proj,
            equipe: targetStudent.equipe,
            modo: form.modo,
            quantidade: Number(form.quantidade),
            data: form.data,
            descricao: form.descricao,
          }),
        form.modo === 'Bonificacao'
          ? `+${form.quantidade} pontos bonificados para ${targetStudent.nome_completo}!`
          : `-${form.quantidade} pontos de penalidade registrados para ${targetStudent.nome_completo}.`
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header action + Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100">Ranking Geral e Pontuação Avulsa</h2>
          <p className="text-xs text-slate-400">
            Clique em qualquer aluno para abrir o extrato completo de auditoria
          </p>
        </div>
        <button
          type="button"
          onClick={openManualModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 transition-colors"
        >
          <PlusCircle className="h-4 w-4" />
          Atribuir Pontos
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Filter className="h-3.5 w-3.5 text-violet-400" />
          Filtrar Desempenho
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar aluno..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <select
            value={filterSchool}
            onChange={(e) => {
              setFilterSchool(e.target.value);
              setFilterClass('');
            }}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="">Todas as Escolas</option>
            {db.Escolas.map((esc) => (
              <option key={esc.id_escola} value={esc.id_escola}>
                {esc.nome_escola}
              </option>
            ))}
          </select>

          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="">Todas as Turmas</option>
            {filterClassOptions.map((t) => (
              <option key={t.id_turma_proj} value={t.id_turma_proj}>
                {t.nome_turma}
              </option>
            ))}
          </select>

          <select
            value={filterSerie}
            onChange={(e) => setFilterSerie(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="">Todas as Séries</option>
            {SERIES_ORIGEM.map((s) => (
              <option key={s} value={s}>
                {s} Ano
              </option>
            ))}
          </select>

          <select
            value={filterTeam}
            onChange={(e) => setFilterTeam(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="">Todas as Equipes</option>
            {TEAM_NAMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Team Comparison Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {teamComparison.map((item, idx) => {
          const info = TEAM_MAP[item.equipe];
          const pct = Math.max(4, Math.min(100, Math.round((Math.max(0, item.pontos) / maxTeamPts) * 100)));
          return (
            <div
              key={item.equipe}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <TeamBadge team={item.equipe} size="md" />
                <span className="text-xs font-extrabold text-slate-400">#{idx + 1} Geral</span>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-slate-100">
                  {formatPoints(item.pontos)}{' '}
                  <span className="text-xs font-normal text-slate-400">pts</span>
                </p>
                <p className="text-xs text-slate-400">
                  {item.membros} ativos • Média: {formatPoints(item.media)} pts/aluno
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: info.color }}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* Student Ranking */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-800 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Medal className="h-5 w-5 text-violet-400" />
            <h3 className="text-sm sm:text-base font-bold text-slate-100">
              Ranking Individual de Alunos ({rankedStudents.length})
            </h3>
          </div>
          <span className="text-xs text-slate-400 hidden sm:inline">
            Toque em um aluno para auditar lançamentos
          </span>
        </div>

        {rankedStudents.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Award}
              title="Nenhum aluno para exibir"
              description="Altere os filtros para visualizar o ranking individual."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {rankedStudents.map((aluno, index) => {
              const rank = index + 1;
              const turma = turmaMap.get(aluno.id_turma_proj);
              const badgeColor =
                rank === 1
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                  : rank === 2
                    ? 'bg-slate-300/20 text-slate-200 border-slate-300/40'
                    : rank === 3
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700';

              return (
                <button
                  key={aluno.id_aluno}
                  type="button"
                  onClick={() => openStudentAudit(aluno.id_aluno)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold ${badgeColor}`}
                    >
                      {rank}º
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-100">{aluno.nome_completo}</p>
                      <p className="truncate text-xs text-slate-400">
                        {escolaMap.get(aluno.id_escola)} • {turma?.nome_turma} • Origem:{' '}
                        {aluno.turma_origem}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:block">
                      <TeamBadge team={aluno.equipe} />
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-violet-300">
                        {formatPoints(aluno.totalPoints)}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">pontos</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: Atribuir Pontos Avulsos */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Atribuir Pontos Avulsos"
        subtitle="Lançamento direto no Extrato_Pontos com auditoria imediata"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAssignPoints} className="space-y-4">
          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, modo: 'Bonificacao' }))}
              className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition-all ${
                form.modo === 'Bonificacao'
                  ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100'
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              Bonificação (+)
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, modo: 'Penalidade' }))}
              className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition-all ${
                form.modo === 'Penalidade'
                  ? 'border-red-500 bg-red-600/20 text-red-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100'
              }`}
            >
              <MinusCircle className="h-4 w-4" />
              Penalidade (-)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Escola *
              </label>
              <select
                required
                value={form.id_escola}
                onChange={(e) => {
                  const nextSchool = e.target.value;
                  const firstClass =
                    db.Turmas_Projeto.find((t) => t.id_escola === nextSchool && t.ativa !== false)
                      ?.id_turma_proj || '';
                  const firstStudent =
                    db.Alunos.find((a) => a.id_turma_proj === firstClass && a.status === 'Ativo')
                      ?.id_aluno || '';
                  setForm((f) => ({
                    ...f,
                    id_escola: nextSchool,
                    id_turma_proj: firstClass,
                    id_aluno: firstStudent,
                  }));
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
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
                Turma *
              </label>
              <select
                required
                value={form.id_turma_proj}
                onChange={(e) => {
                  const nextClass = e.target.value;
                  const firstStudent =
                    db.Alunos.find((a) => a.id_turma_proj === nextClass && a.status === 'Ativo')
                      ?.id_aluno || '';
                  setForm((f) => ({ ...f, id_turma_proj: nextClass, id_aluno: firstStudent }));
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {modalClasses.map((t) => (
                  <option key={t.id_turma_proj} value={t.id_turma_proj}>
                    {t.nome_turma}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Aluno *
            </label>
            <select
              required
              value={form.id_aluno}
              onChange={(e) => setForm((f) => ({ ...f, id_aluno: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              <option value="">Selecione o aluno...</option>
              {modalStudents.map((s) => (
                <option key={s.id_aluno} value={s.id_aluno}>
                  {s.nome_completo} ({s.equipe})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Quantidade de Pontos *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={form.quantidade}
                onChange={(e) => setForm((f) => ({ ...f, quantidade: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-bold text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Data *
              </label>
              <input
                type="date"
                required
                value={form.data}
                onChange={(e) => setForm((f) => ({ ...f, data: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Motivo / Justificativa Obrigatória *
            </label>
            <textarea
              rows={3}
              required
              value={form.descricao}
              onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
              placeholder={
                form.modo === 'Bonificacao'
                  ? 'Ex.: Colaboração exemplar na montagem do kit robótico'
                  : 'Ex.: Descumprimento do combinado de segurança em bancada'
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !form.id_aluno}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold text-slate-100 disabled:opacity-50 ${
                form.modo === 'Bonificacao'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              {saving
                ? 'Registrando...'
                : form.modo === 'Bonificacao'
                  ? `Confirmar +${form.quantidade || 0} pts`
                  : `Confirmar -${form.quantidade || 0} pts`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
