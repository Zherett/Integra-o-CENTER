import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  Building2,
  Eye,
  Filter,
  GraduationCap,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
  Users,
} from '../components/icons/GeoIcons';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import TeamBadge from '../components/common/TeamBadge';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { SEGMENTS, SEGMENT_MAP, SERIES_ORIGEM, TEAM_NAMES, TURNOS } from '../utils/constants';
import { formatPoints, normalizeText } from '../utils/formatters';
import { computeStudentPointsMap } from '../utils/rules';

export default function SchoolsStudentsPage() {
  const { db, runAction, openStudentAudit } = useApp();

  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'structure'

  // Filters
  const [filterSchool, setFilterSchool] = useState('');
  const [filterSegment, setFilterSegment] = useState('');
  const [filterSerie, setFilterSerie] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterTeam, setFilterTeam] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Modals
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState(null);
  const [schoolName, setSchoolName] = useState('');
  const [schoolActive, setSchoolActive] = useState(true);

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [classForm, setClassForm] = useState({
    id_escola: '',
    nome_turma: '',
    segmento: '5_ANO',
    turno: 'Manhã',
    ativa: true,
  });

  const [editStudentTarget, setEditStudentTarget] = useState(null);
  const [editStudentForm, setEditStudentForm] = useState({
    nome_completo: '',
    turma_origem: '',
    serie_origem: '5º',
    equipe: 'Sparks',
    migrateLedgerTeam: true,
  });

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentMode, setStudentMode] = useState('single'); // 'single' | 'batch'
  const [studentForm, setStudentForm] = useState({
    nome_completo: '',
    batch_names: '',
    id_escola: '',
    id_turma_proj: '',
    turma_origem: '',
    serie_origem: '5º',
    equipe: 'Sparks',
  });

  const [transferStudentTarget, setTransferStudentTarget] = useState(null);
  const [transferForm, setTransferForm] = useState({
    id_escola: '',
    id_turma_proj: '',
    turma_origem: '',
    serie_origem: '',
  });

  const [archiveTarget, setArchiveTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const escolaMap = useMemo(
    () => new Map(db.Escolas.map((e) => [e.id_escola, e])),
    [db.Escolas]
  );
  const turmaMap = useMemo(
    () => new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t])),
    [db.Turmas_Projeto]
  );
  const pointsMap = useMemo(() => computeStudentPointsMap(db.Extrato_Pontos), [db.Extrato_Pontos]);

  const filterClassesOptions = useMemo(() => {
    return db.Turmas_Projeto.filter((t) => {
      if (t.ativa === false) return false;
      if (filterSchool && t.id_escola !== filterSchool) return false;
      if (filterSegment && t.segmento !== filterSegment) return false;
      return true;
    });
  }, [db.Turmas_Projeto, filterSchool, filterSegment]);

  const filteredStudents = useMemo(() => {
    const q = normalizeText(searchTerm);
    return db.Alunos.filter((a) => {
      if (!showArchived && a.status === 'Arquivado') return false;
      if (filterSchool && a.id_escola !== filterSchool) return false;
      if (filterClass && a.id_turma_proj !== filterClass) return false;
      if (filterSerie && a.serie_origem !== filterSerie) return false;
      if (filterTeam && a.equipe !== filterTeam) return false;
      if (filterSegment) {
        const turma = turmaMap.get(a.id_turma_proj);
        if (!turma || turma.segmento !== filterSegment) return false;
      }
      if (q) {
        const hay = normalizeText(`${a.nome_completo} ${a.turma_origem} ${a.equipe}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => a.nome_completo.localeCompare(b.nome_completo));
  }, [
    db.Alunos,
    showArchived,
    filterSchool,
    filterClass,
    filterSerie,
    filterTeam,
    filterSegment,
    searchTerm,
    turmaMap,
  ]);

  const studentFormClasses = useMemo(
    () =>
      db.Turmas_Projeto.filter(
        (t) => t.ativa !== false && (!studentForm.id_escola || t.id_escola === studentForm.id_escola)
      ),
    [db.Turmas_Projeto, studentForm.id_escola]
  );

  const transferClasses = useMemo(
    () =>
      db.Turmas_Projeto.filter(
        (t) => t.ativa !== false && (!transferForm.id_escola || t.id_escola === transferForm.id_escola)
      ),
    [db.Turmas_Projeto, transferForm.id_escola]
  );

  const selectedStudentClass = turmaMap.get(studentForm.id_turma_proj) || null;
  const allowedStudentSeries =
    selectedStudentClass?.segmento === '5_ANO'
      ? ['5º']
      : selectedStudentClass?.segmento === '6_A_9_ANO'
        ? ['6º', '7º', '8º', '9º']
        : SERIES_ORIGEM;

  const selectedTransferClass = turmaMap.get(transferForm.id_turma_proj) || null;
  const allowedTransferSeries =
    selectedTransferClass?.segmento === '5_ANO'
      ? ['5º']
      : selectedTransferClass?.segmento === '6_A_9_ANO'
        ? ['6º', '7º', '8º', '9º']
        : SERIES_ORIGEM;

  const openNewStudentModal = (mode = 'single') => {
    const firstSchool = db.Escolas[0]?.id_escola || '';
    const firstClass = db.Turmas_Projeto.find((t) => t.id_escola === firstSchool)?.id_turma_proj || '';
    const cls = turmaMap.get(firstClass);
    setStudentMode(mode);
    setStudentForm({
      nome_completo: '',
      batch_names: '',
      id_escola: firstSchool,
      id_turma_proj: firstClass,
      turma_origem: cls?.segmento === '5_ANO' ? cls.nome_turma : '6º Ano A',
      serie_origem: cls?.segmento === '5_ANO' ? '5º' : '6º',
      equipe: 'Sparks',
    });
    setStudentModalOpen(true);
  };

  const openNewSchoolModal = () => {
    setEditingSchool(null);
    setSchoolName('');
    setSchoolActive(true);
    setSchoolModalOpen(true);
  };

  const openEditSchoolModal = (escola) => {
    setEditingSchool(escola);
    setSchoolName(escola.nome_escola || '');
    setSchoolActive(escola.ativa !== false);
    setSchoolModalOpen(true);
  };

  const openNewClassModal = (preselectedSchool = '') => {
    setEditingClass(null);
    setClassForm({
      id_escola: preselectedSchool || db.Escolas[0]?.id_escola || '',
      nome_turma: '',
      segmento: '5_ANO',
      turno: 'Manhã',
      ativa: true,
    });
    setClassModalOpen(true);
  };

  const openEditClassModal = (turma) => {
    setEditingClass(turma);
    setClassForm({
      id_escola: turma.id_escola,
      nome_turma: turma.nome_turma || '',
      segmento: turma.segmento || '5_ANO',
      turno: turma.turno || 'Manhã',
      ativa: turma.ativa !== false,
    });
    setClassModalOpen(true);
  };

  const openEditStudentModal = (aluno) => {
    setEditStudentTarget(aluno);
    setEditStudentForm({
      nome_completo: aluno.nome_completo || '',
      turma_origem: aluno.turma_origem || '',
      serie_origem: aluno.serie_origem || '5º',
      equipe: aluno.equipe || 'Sparks',
      migrateLedgerTeam: true,
    });
  };

  const handleSaveSchool = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingSchool) {
        await runAction(
          () =>
            api.updateSchool(editingSchool.id_escola, {
              nome_escola: schoolName.trim(),
              ativa: schoolActive,
            }),
          'Escola atualizada com sucesso!'
        );
      } else {
        await runAction(
          () => api.createSchool({ nome_escola: schoolName }),
          'Escola cadastrada com sucesso!'
        );
      }
      setSchoolName('');
      setEditingSchool(null);
      setSchoolModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingClass) {
        await runAction(
          () =>
            api.updateClass(editingClass.id_turma_proj, {
              nome_turma: classForm.nome_turma.trim(),
              segmento: classForm.segmento,
              turno: classForm.turno,
              ativa: classForm.ativa,
            }),
          'Turma atualizada com sucesso!'
        );
      } else {
        await runAction(() => api.createClass(classForm), 'Turma do projeto criada!');
      }
      setEditingClass(null);
      setClassModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStudent = async (e) => {
    e.preventDefault();
    if (!editStudentTarget) return;
    setSaving(true);
    try {
      await runAction(
        () =>
          api.updateStudent(editStudentTarget.id_aluno, {
            nome_completo: editStudentForm.nome_completo.trim(),
            turma_origem: editStudentForm.turma_origem.trim(),
            serie_origem: editStudentForm.serie_origem,
            equipe: editStudentForm.equipe,
            migrateLedgerTeam: editStudentForm.migrateLedgerTeam,
          }),
        'Cadastro do aluno atualizado com sucesso!'
      );
      setEditStudentTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStudents = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload = [];
      if (studentMode === 'single') {
        payload = [
          {
            nome_completo: studentForm.nome_completo,
            id_escola: studentForm.id_escola,
            id_turma_proj: studentForm.id_turma_proj,
            turma_origem: studentForm.turma_origem,
            serie_origem: studentForm.serie_origem,
            equipe: studentForm.equipe,
          },
        ];
      } else {
        const lines = studentForm.batch_names
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        payload = lines.map((line) => ({
          nome_completo: line,
          id_escola: studentForm.id_escola,
          id_turma_proj: studentForm.id_turma_proj,
          turma_origem: studentForm.turma_origem,
          serie_origem: studentForm.serie_origem,
          equipe: studentForm.equipe,
        }));
      }

      await runAction(
        () => api.createStudentsBatch(payload),
        payload.length > 1
          ? `${payload.length} alunos importados com sucesso!`
          : 'Aluno cadastrado com sucesso!'
      );
      setStudentModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const openTransferModal = (aluno) => {
    setTransferStudentTarget(aluno);
    setTransferForm({
      id_escola: aluno.id_escola,
      id_turma_proj: aluno.id_turma_proj,
      turma_origem: aluno.turma_origem,
      serie_origem: aluno.serie_origem,
    });
  };

  const handleTransferStudent = async (e) => {
    e.preventDefault();
    if (!transferStudentTarget) return;
    setSaving(true);
    try {
      await runAction(
        () =>
          api.transferStudent({
            id_aluno: transferStudentTarget.id_aluno,
            ...transferForm,
          }),
        `${transferStudentTarget.nome_completo} transferido(a) mantendo 100% da pontuação!`
      );
      setTransferStudentTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmArchiveToggle = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      const isArchived = archiveTarget.status === 'Arquivado';
      await runAction(
        () =>
          isArchived
            ? api.reactivateStudent(archiveTarget.id_aluno)
            : api.archiveStudent(archiveTarget.id_aluno),
        isArchived
          ? 'Aluno reativado com sucesso!'
          : 'Aluno arquivado. Histórico e pontos preservados.'
      );
      setArchiveTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const parsedBatchCount = studentForm.batch_names
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Top Sub-tabs & Primary Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'students'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Users className="h-4 w-4" />
            Alunos ({db.Alunos.filter((a) => a.status === 'Ativo').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('structure')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'structure'
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Escolas e Turmas ({db.Turmas_Projeto.filter((t) => t.ativa !== false).length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewSchoolModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-slate-800"
          >
            <Building2 className="h-4 w-4 text-violet-400" />
            Nova Escola
          </button>
          <button
            type="button"
            onClick={() => openNewClassModal()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-slate-800"
          >
            <GraduationCap className="h-4 w-4 text-violet-400" />
            Nova Turma
          </button>
          <button
            type="button"
            onClick={() => openNewStudentModal('single')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
          >
            <UserPlus className="h-4 w-4" />
            Cadastrar Aluno(s)
          </button>
        </div>
      </div>

      {activeTab === 'students' ? (
        <>
          {/* Filters Bar */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Filter className="h-3.5 w-3.5 text-violet-400" />
                Filtros Combinados
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-600 focus:ring-violet-500"
                />
                Mostrar alunos arquivados
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nome ou turma origem..."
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
                value={filterSegment}
                onChange={(e) => {
                  setFilterSegment(e.target.value);
                  setFilterClass('');
                }}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                <option value="">Todos Segmentos</option>
                {SEGMENTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>

              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                <option value="">Todas as Turmas</option>
                {filterClassesOptions.map((t) => (
                  <option key={t.id_turma_proj} value={t.id_turma_proj}>
                    {t.nome_turma} ({t.turno})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={filterSerie}
                  onChange={(e) => setFilterSerie(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Série</option>
                  {SERIES_ORIGEM.map((s) => (
                    <option key={s} value={s}>
                      {s} Ano
                    </option>
                  ))}
                </select>
                <select
                  value={filterTeam}
                  onChange={(e) => setFilterTeam(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Equipe</option>
                  {TEAM_NAMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Students List */}
          {filteredStudents.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nenhum aluno encontrado"
              description="Ajuste os filtros acima ou cadastre novos alunos individualmente ou em lote."
            />
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                {filteredStudents.map((aluno) => {
                  const escola = escolaMap.get(aluno.id_escola);
                  const turma = turmaMap.get(aluno.id_turma_proj);
                  const pts = pointsMap.get(aluno.id_aluno) || 0;
                  const isArchived = aluno.status === 'Arquivado';

                  return (
                    <div
                      key={aluno.id_aluno}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        isArchived
                          ? 'border-amber-500/30 bg-slate-900/60 opacity-85'
                          : 'border-slate-800 bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openStudentAudit(aluno.id_aluno)}
                          className="text-left min-w-0 flex-1"
                        >
                          <p className="text-sm font-bold text-slate-100 hover:text-violet-300">
                            {aluno.nome_completo}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {escola?.nome_escola} • {turma?.nome_turma}
                          </p>
                          <p className="text-xs text-slate-500">
                            Origem: {aluno.turma_origem} ({aluno.serie_origem})
                          </p>
                        </button>
                        <div className="text-right shrink-0">
                          <p className="text-base font-extrabold text-violet-300">
                            {formatPoints(pts)} pts
                          </p>
                          {isArchived && (
                            <span className="text-[10px] font-bold uppercase text-amber-400">
                              Arquivado
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                        <TeamBadge team={aluno.equipe} />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openStudentAudit(aluno.id_aluno)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200"
                          >
                            Extrato
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStudentModal(aluno)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200"
                          >
                            Editar
                          </button>
                          {!isArchived && (
                            <button
                              type="button"
                              onClick={() => openTransferModal(aluno)}
                              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-violet-300"
                            >
                              Transferir
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(aluno)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-amber-300"
                          >
                            {isArchived ? 'Reativar' : 'Arquivar'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3.5">Aluno</th>
                        <th className="px-4 py-3.5">Escola / Turma Projeto</th>
                        <th className="px-4 py-3.5">Origem</th>
                        <th className="px-4 py-3.5">Equipe</th>
                        <th className="px-4 py-3.5 text-right">Pontos</th>
                        <th className="px-4 py-3.5 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredStudents.map((aluno) => {
                        const escola = escolaMap.get(aluno.id_escola);
                        const turma = turmaMap.get(aluno.id_turma_proj);
                        const pts = pointsMap.get(aluno.id_aluno) || 0;
                        const isArchived = aluno.status === 'Arquivado';

                        return (
                          <tr
                            key={aluno.id_aluno}
                            className={`hover:bg-slate-800/40 transition-colors ${
                              isArchived ? 'opacity-70' : ''
                            }`}
                          >
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => openStudentAudit(aluno.id_aluno)}
                                className="font-semibold text-slate-100 hover:text-violet-300 text-left flex items-center gap-2"
                              >
                                <span>{aluno.nome_completo}</span>
                                {isArchived && (
                                  <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                    Arquivado
                                  </span>
                                )}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-slate-200 font-medium">{turma?.nome_turma || '—'}</p>
                              <p className="text-xs text-slate-400">{escola?.nome_escola || '—'}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-slate-200">{aluno.turma_origem}</p>
                              <p className="text-xs text-slate-500">{aluno.serie_origem} ano</p>
                            </td>
                            <td className="px-4 py-3">
                              <TeamBadge team={aluno.equipe} />
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold text-violet-300">
                              {formatPoints(pts)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openStudentAudit(aluno.id_aluno)}
                                  title="Ver perfil e extrato de pontos"
                                  className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditStudentModal(aluno)}
                                  title="Editar dados cadastrais do aluno"
                                  className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                {!isArchived && (
                                  <button
                                    type="button"
                                    onClick={() => openTransferModal(aluno)}
                                    title="Transferir de turma/escola"
                                    className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-violet-300 hover:border-violet-500/50 hover:bg-violet-500/10"
                                  >
                                    <ArrowRightLeft className="h-4 w-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setArchiveTarget(aluno)}
                                  title={isArchived ? 'Reativar aluno' : 'Arquivar aluno'}
                                  className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-amber-300 hover:border-amber-500/50 hover:bg-amber-500/10"
                                >
                                  {isArchived ? (
                                    <RotateCcw className="h-4 w-4" />
                                  ) : (
                                    <Archive className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        /* Schools & Classes Structure View */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {db.Escolas.map((escola) => {
            const turmas = db.Turmas_Projeto.filter((t) => t.id_escola === escola.id_escola);
            const activeCount = db.Alunos.filter(
              (a) => a.id_escola === escola.id_escola && a.status === 'Ativo'
            ).length;

            return (
              <div
                key={escola.id_escola}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-100">{escola.nome_escola}</h3>
                      {escola.ativa === false && (
                        <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          Inativa
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      {turmas.length} turmas do projeto • {activeCount} alunos ativos
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditSchoolModal(escola)}
                      title="Editar escola"
                      className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewClassModal(escola.id_escola)}
                      className="inline-flex items-center gap-1 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-bold text-violet-300 hover:bg-violet-500/25"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Turma
                    </button>
                  </div>
                </div>

                {turmas.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                    Nenhuma turma cadastrada nesta escola.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {turmas.map((turma) => {
                      const qtd = db.Alunos.filter(
                        (a) => a.id_turma_proj === turma.id_turma_proj && a.status === 'Ativo'
                      ).length;
                      return (
                        <div
                          key={turma.id_turma_proj}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-slate-100">{turma.nome_turma}</p>
                              {turma.ativa === false && (
                                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                  Inativa
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-semibold ${
                                  turma.segmento === '5_ANO'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-violet-500/15 text-violet-300'
                                }`}
                              >
                                {SEGMENT_MAP[turma.segmento]?.label || turma.segmento}
                              </span>
                              <span>• Turno: {turma.turno}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200">
                              {qtd} alunos
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditClassModal(turma)}
                              title="Editar turma"
                              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-violet-500/50 hover:text-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Nova / Editar Escola */}
      <Modal
        open={schoolModalOpen}
        onClose={() => {
          setSchoolModalOpen(false);
          setEditingSchool(null);
        }}
        title={editingSchool ? 'Editar Escola' : 'Cadastrar Nova Escola'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveSchool} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Nome da Escola *
            </label>
            <input
              type="text"
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="Ex.: EMEF Carlos Drummond de Andrade"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          {editingSchool && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={schoolActive}
                onChange={(e) => setSchoolActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-600"
              />
              Escola ativa no ciclo 2027
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setSchoolModalOpen(false);
                setEditingSchool(null);
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Salvando...' : editingSchool ? 'Salvar Alterações' : 'Salvar Escola'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Nova / Editar Turma do Projeto */}
      <Modal
        open={classModalOpen}
        onClose={() => {
          setClassModalOpen(false);
          setEditingClass(null);
        }}
        title={editingClass ? 'Editar Turma do Projeto' : 'Cadastrar Turma do Projeto'}
        subtitle="Separe entre turmas regulares de 5º Ano e turmas mistas de Robótica (6º ao 9º)"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveClass} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Escola *
            </label>
            <select
              required
              disabled={Boolean(editingClass)}
              value={classForm.id_escola}
              onChange={(e) => setClassForm((f) => ({ ...f, id_escola: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 disabled:opacity-60 focus:border-violet-500 focus:outline-none"
            >
              <option value="">Selecione uma escola</option>
              {db.Escolas.map((esc) => (
                <option key={esc.id_escola} value={esc.id_escola}>
                  {esc.nome_escola}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Segmento *
              </label>
              <select
                value={classForm.segmento}
                onChange={(e) => setClassForm((f) => ({ ...f, segmento: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {SEGMENTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Turno *
              </label>
              <select
                value={classForm.turno}
                onChange={(e) => setClassForm((f) => ({ ...f, turno: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {TURNOS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Nome da Turma do Projeto *
            </label>
            <input
              type="text"
              required
              value={classForm.nome_turma}
              onChange={(e) => setClassForm((f) => ({ ...f, nome_turma: e.target.value }))}
              placeholder={
                classForm.segmento === '5_ANO'
                  ? 'Ex.: 5º Ano C'
                  : 'Ex.: Turma 3 Manhã ou Turma 2 Tarde'
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          {editingClass && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={classForm.ativa}
                onChange={(e) => setClassForm((f) => ({ ...f, ativa: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-600"
              />
              Turma ativa no projeto
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setClassModalOpen(false);
                setEditingClass(null);
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Salvando...' : editingClass ? 'Salvar Alterações' : 'Criar Turma'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Cadastrar Aluno (Individual ou Lote) */}
      <Modal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title="Cadastrar Alunos"
        subtitle="Suporte a inclusão individual ou importação em lote linha por linha"
        maxWidth="max-w-xl"
      >
        <div className="mb-4 inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => setStudentMode('single')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
              studentMode === 'single' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Cadastro Individual
          </button>
          <button
            type="button"
            onClick={() => setStudentMode('batch')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
              studentMode === 'batch' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Importação em Lote
          </button>
        </div>

        <form onSubmit={handleSaveStudents} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Escola *
              </label>
              <select
                required
                value={studentForm.id_escola}
                onChange={(e) => {
                  const nextSchool = e.target.value;
                  const firstClsObj =
                    db.Turmas_Projeto.find((t) => t.id_escola === nextSchool && t.ativa !== false) ||
                    null;
                  const nextSerie =
                    firstClsObj?.segmento === '5_ANO'
                      ? '5º'
                      : studentForm.serie_origem === '5º'
                        ? '6º'
                        : studentForm.serie_origem;
                  setStudentForm((f) => ({
                    ...f,
                    id_escola: nextSchool,
                    id_turma_proj: firstClsObj?.id_turma_proj || '',
                    serie_origem: nextSerie,
                    turma_origem:
                      firstClsObj?.segmento === '5_ANO'
                        ? firstClsObj.nome_turma
                        : f.turma_origem === '5º Ano A' || f.turma_origem === '5º Ano B'
                          ? '6º Ano A'
                          : f.turma_origem,
                  }));
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                <option value="">Selecione...</option>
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
                value={studentForm.id_turma_proj}
                onChange={(e) => {
                  const nextClass = e.target.value;
                  const cls = turmaMap.get(nextClass);
                  setStudentForm((f) => ({
                    ...f,
                    id_turma_proj: nextClass,
                    ...(cls?.segmento === '5_ANO'
                      ? { serie_origem: '5º', turma_origem: cls.nome_turma }
                      : cls?.segmento === '6_A_9_ANO' && f.serie_origem === '5º'
                        ? { serie_origem: '6º', turma_origem: '6º Ano A' }
                        : {}),
                  }));
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {studentFormClasses.map((t) => (
                  <option key={t.id_turma_proj} value={t.id_turma_proj}>
                    {t.nome_turma} ({SEGMENT_MAP[t.segmento]?.shortLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Turma de Origem *
              </label>
              <input
                type="text"
                required
                value={studentForm.turma_origem}
                onChange={(e) => setStudentForm((f) => ({ ...f, turma_origem: e.target.value }))}
                placeholder="Ex.: 6º Ano A"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Série de Origem *
              </label>
              <select
                required
                value={studentForm.serie_origem}
                onChange={(e) => setStudentForm((f) => ({ ...f, serie_origem: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {allowedStudentSeries.map((s) => (
                  <option key={s} value={s}>
                    {s} Ano
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Equipe *
              </label>
              <select
                required
                value={studentForm.equipe}
                onChange={(e) => setStudentForm((f) => ({ ...f, equipe: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {TEAM_NAMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {studentMode === 'single' ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Nome Completo do Aluno *
              </label>
              <input
                type="text"
                required
                value={studentForm.nome_completo}
                onChange={(e) => setStudentForm((f) => ({ ...f, nome_completo: e.target.value }))}
                placeholder="Ex.: Maria Eduarda Silva"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Lista de Nomes (um por linha) *
                </label>
                <span className="text-xs font-bold text-violet-300">
                  {parsedBatchCount} aluno(s) detectado(s)
                </span>
              </div>
              <textarea
                rows={6}
                required
                value={studentForm.batch_names}
                onChange={(e) => setStudentForm((f) => ({ ...f, batch_names: e.target.value }))}
                placeholder={'Cole um nome por linha:\nJoão Victor Pereira\nLuana Mendes Castro\nPedro Augusto Ramos'}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStudentModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving
                ? 'Salvando...'
                : studentMode === 'batch'
                  ? `Importar ${parsedBatchCount || ''} Aluno(s)`
                  : 'Salvar Aluno'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Transferir Turma */}
      <Modal
        open={Boolean(transferStudentTarget)}
        onClose={() => setTransferStudentTarget(null)}
        title="Transferir Aluno de Turma"
        subtitle={transferStudentTarget?.nome_completo}
        maxWidth="max-w-lg"
      >
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 leading-relaxed">
          <strong>Garantia de Integridade:</strong> A transferência move o aluno para a nova turma
          (na mesma escola ou em outra escola cadastrada) preservando <strong>100% do saldo</strong>{' '}
          e de todo o <strong>extrato histórico de pontos</strong> vinculados ao ID do aluno.
        </div>

        <form onSubmit={handleTransferStudent} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Escola de Destino *
            </label>
            <select
              required
              value={transferForm.id_escola}
              onChange={(e) => {
                const nextEsc = e.target.value;
                const firstClsObj =
                  db.Turmas_Projeto.find((t) => t.id_escola === nextEsc && t.ativa !== false) ||
                  null;
                setTransferForm((f) => ({
                  ...f,
                  id_escola: nextEsc,
                  id_turma_proj: firstClsObj?.id_turma_proj || '',
                  serie_origem:
                    firstClsObj?.segmento === '5_ANO'
                      ? '5º'
                      : firstClsObj?.segmento === '6_A_9_ANO' && f.serie_origem === '5º'
                        ? '6º'
                        : f.serie_origem,
                }));
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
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
              Turma do Projeto de Destino *
            </label>
            <select
              required
              value={transferForm.id_turma_proj}
              onChange={(e) => {
                const nextCls = e.target.value;
                const cls = turmaMap.get(nextCls);
                setTransferForm((f) => ({
                  ...f,
                  id_turma_proj: nextCls,
                  serie_origem:
                    cls?.segmento === '5_ANO'
                      ? '5º'
                      : cls?.segmento === '6_A_9_ANO' && f.serie_origem === '5º'
                        ? '6º'
                        : f.serie_origem,
                }));
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              <option value="">Selecione a turma...</option>
              {transferClasses.map((t) => (
                <option key={t.id_turma_proj} value={t.id_turma_proj}>
                  {t.nome_turma} ({t.turno})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Turma de Origem
              </label>
              <input
                type="text"
                value={transferForm.turma_origem}
                onChange={(e) => setTransferForm((f) => ({ ...f, turma_origem: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Série de Origem
              </label>
              <select
                value={transferForm.serie_origem}
                onChange={(e) => setTransferForm((f) => ({ ...f, serie_origem: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {allowedTransferSeries.map((s) => (
                  <option key={s} value={s}>
                    {s} Ano
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTransferStudentTarget(null)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !transferForm.id_turma_proj}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Transferindo...' : 'Confirmar Transferência'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Editar Cadastro do Aluno */}
      <Modal
        open={Boolean(editStudentTarget)}
        onClose={() => setEditStudentTarget(null)}
        title="Editar Cadastro do Aluno"
        subtitle="Corrija nome, turma de origem, série ou equipe do aluno"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpdateStudent} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Nome Completo *
            </label>
            <input
              type="text"
              required
              value={editStudentForm.nome_completo}
              onChange={(e) =>
                setEditStudentForm((f) => ({ ...f, nome_completo: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Turma de Origem *
              </label>
              <input
                type="text"
                required
                value={editStudentForm.turma_origem}
                onChange={(e) =>
                  setEditStudentForm((f) => ({ ...f, turma_origem: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Série de Origem *
              </label>
              <select
                required
                value={editStudentForm.serie_origem}
                onChange={(e) =>
                  setEditStudentForm((f) => ({ ...f, serie_origem: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {(turmaMap.get(editStudentTarget?.id_turma_proj)?.segmento === '5_ANO'
                  ? ['5º']
                  : turmaMap.get(editStudentTarget?.id_turma_proj)?.segmento === '6_A_9_ANO'
                    ? ['6º', '7º', '8º', '9º']
                    : SERIES_ORIGEM
                ).map((s) => (
                  <option key={s} value={s}>
                    {s} Ano
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Equipe *
              </label>
              <select
                required
                value={editStudentForm.equipe}
                onChange={(e) =>
                  setEditStudentForm((f) => ({ ...f, equipe: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
              >
                {TEAM_NAMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {editStudentTarget && editStudentForm.equipe !== editStudentTarget.equipe && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2">
              <p className="text-xs text-amber-200 leading-relaxed">
                Você está alterando a equipe de <strong>{editStudentTarget.equipe}</strong> para{' '}
                <strong>{editStudentForm.equipe}</strong>.
              </p>
              <label className="inline-flex cursor-pointer items-start gap-2 text-xs font-semibold text-slate-100">
                <input
                  type="checkbox"
                  checked={editStudentForm.migrateLedgerTeam}
                  onChange={(e) =>
                    setEditStudentForm((f) => ({ ...f, migrateLedgerTeam: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-600"
                />
                Migrar lançamentos anteriores do aluno no Extrato_Pontos para a nova equipe
                (recomendado para correção de erro de cadastro)
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditStudentTarget(null)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Archive / Reactivate */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={
          archiveTarget?.status === 'Arquivado' ? 'Reativar Aluno' : 'Arquivar Aluno (Sem Exclusão)'
        }
        variant={archiveTarget?.status === 'Arquivado' ? 'primary' : 'danger'}
        confirmLabel={archiveTarget?.status === 'Arquivado' ? 'Reativar' : 'Arquivar Aluno'}
        loading={saving}
        description={
          archiveTarget?.status === 'Arquivado'
            ? `Deseja reativar ${archiveTarget?.nome_completo}? O aluno voltará a aparecer nas chamadas e listagens ativas.`
            : `Deseja arquivar ${archiveTarget?.nome_completo}? O aluno sairá das chamadas e listagens ativas, mas todo o histórico de frequência e pontos será preservado permanentemente.`
        }
        onConfirm={handleConfirmArchiveToggle}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
}
