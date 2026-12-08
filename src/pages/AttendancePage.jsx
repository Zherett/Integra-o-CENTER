import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCheck,
  CheckSquare,
  Info,
  Save,
  UserCheck,
  UserX,
  X,
} from '../components/icons/GeoIcons';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import TeamBadge from '../components/common/TeamBadge';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { SEGMENT_MAP } from '../utils/constants';
import { formatDateBR, getTodayISO } from '../utils/formatters';
import {
  getAttendanceForClassDate,
  isLessonCompatibleWithClass,
  parsePodiumResult,
} from '../utils/rules';

export default function AttendancePage() {
  const { db, runAction, pageContext } = useApp();

  // Initialize from optional deep-link pageContext (e.g., from Competitions "Ir fazer a Chamada primeiro")
  const [schoolChoice, setSchoolChoice] = useState(() => pageContext?.id_escola || '');
  const [classChoice, setClassChoice] = useState(() => pageContext?.id_turma_proj || '');
  const [selectedDate, setSelectedDate] = useState(() => pageContext?.data || getTodayISO());

  // Keyed drafts so changing (class, date) seamlessly loads saved attendance without effect cascades
  const [lessonDrafts, setLessonDrafts] = useState({});
  const [statusDrafts, setStatusDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [recalcExecutions, setRecalcExecutions] = useState([]);
  const [recalculating, setRecalculating] = useState(false);

  const selectedSchool = useMemo(() => {
    if (schoolChoice && db.Escolas.some((e) => e.id_escola === schoolChoice)) {
      return schoolChoice;
    }
    return db.Escolas[0]?.id_escola || '';
  }, [schoolChoice, db.Escolas]);

  const schoolClasses = useMemo(
    () =>
      db.Turmas_Projeto.filter(
        (t) => t.ativa !== false && (!selectedSchool || t.id_escola === selectedSchool)
      ),
    [db.Turmas_Projeto, selectedSchool]
  );

  const selectedClass = useMemo(() => {
    if (classChoice && schoolClasses.some((t) => t.id_turma_proj === classChoice)) {
      return classChoice;
    }
    return schoolClasses[0]?.id_turma_proj || '';
  }, [classChoice, schoolClasses]);

  const currentClass = useMemo(
    () => db.Turmas_Projeto.find((t) => t.id_turma_proj === selectedClass) || null,
    [db.Turmas_Projeto, selectedClass]
  );

  const compatibleLessons = useMemo(() => {
    if (!currentClass) return [];
    return [...db.Aulas]
      .filter((aula) => isLessonCompatibleWithClass(aula, currentClass))
      .sort((a, b) => Number(a.ordem) - Number(b.ordem));
  }, [db.Aulas, currentClass]);

  const activeStudents = useMemo(
    () =>
      db.Alunos.filter(
        (a) => a.id_turma_proj === selectedClass && a.status === 'Ativo'
      ).sort((a, b) => a.nome_completo.localeCompare(b.nome_completo)),
    [db.Alunos, selectedClass]
  );

  // Anti-duplication: check existing records for (selectedClass, selectedDate)
  const existingAttendance = useMemo(
    () => getAttendanceForClassDate(db.Chamada, selectedClass, selectedDate),
    [db.Chamada, selectedClass, selectedDate]
  );

  const draftKey = `${selectedClass}__${selectedDate}`;

  const selectedLesson = useMemo(() => {
    if (draftKey in lessonDrafts) return lessonDrafts[draftKey];
    if (existingAttendance.hasAttendance) {
      return existingAttendance.records.find((r) => r.id_aula)?.id_aula || '';
    }
    return '';
  }, [draftKey, lessonDrafts, existingAttendance]);

  const statusMap = useMemo(() => {
    const overrides = statusDrafts[draftKey] || {};
    const resolved = {};
    for (const student of activeStudents) {
      if (student.id_aluno in overrides) {
        resolved[student.id_aluno] = overrides[student.id_aluno];
      } else if (
        existingAttendance.hasAttendance &&
        existingAttendance.attendanceByStudent.has(student.id_aluno)
      ) {
        resolved[student.id_aluno] = existingAttendance.attendanceByStudent.get(student.id_aluno);
      } else {
        resolved[student.id_aluno] = 'Presente';
      }
    }
    return resolved;
  }, [activeStudents, existingAttendance, statusDrafts, draftKey]);

  const toggleStudentStatus = (id_aluno, nextStatus) => {
    setStatusDrafts((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] || {}),
        [id_aluno]: nextStatus,
      },
    }));
  };

  const markAllPresent = () => {
    const all = {};
    for (const s of activeStudents) {
      all[s.id_aluno] = 'Presente';
    }
    setStatusDrafts((prev) => ({
      ...prev,
      [draftKey]: all,
    }));
  };

  const presentCount = activeStudents.filter((s) => statusMap[s.id_aluno] !== 'Falta').length;
  const absentCount = activeStudents.length - presentCount;

  const handleSave = async () => {
    if (!selectedSchool || !selectedClass || activeStudents.length === 0) return;
    setSaving(true);
    try {
      const registros = activeStudents.map((s) => ({
        id_aluno: s.id_aluno,
        status: statusMap[s.id_aluno] === 'Falta' ? 'Falta' : 'Presente',
      }));

      await runAction(
        () =>
          api.saveAttendanceBatch({
            data: selectedDate,
            id_escola: selectedSchool,
            id_turma_proj: selectedClass,
            id_aula: selectedLesson,
            registros,
          }),
        existingAttendance.hasAttendance
          ? `Chamada de ${formatDateBR(selectedDate)} atualizada sem duplicidade!`
          : `Chamada de ${formatDateBR(selectedDate)} salva (${presentCount} presentes, ${absentCount} faltas).`
      );
      setStatusDrafts((prev) => {
        const copy = { ...prev };
        delete copy[draftKey];
        return copy;
      });

      // Detect competitions already executed on this (class, date) so monitor can auto-recalculate 50% rule
      const affectedExecutions = (db.Execucoes_Competicao || []).filter(
        (ex) =>
          ex.id_turma_proj === selectedClass &&
          String(ex.data || '').slice(0, 10) === String(selectedDate).slice(0, 10)
      );
      if (affectedExecutions.length > 0) {
        setRecalcExecutions(affectedExecutions);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRecalculateCompetitions = async () => {
    if (recalcExecutions.length === 0) return;
    setRecalculating(true);
    try {
      await runAction(async () => {
        for (const ex of recalcExecutions) {
          await api.updateCompetitionExecution({
            id_execucao: ex.id_execucao,
            data: String(ex.data).slice(0, 10),
            resultado: parsePodiumResult(ex.resultado_json),
            assumeAllPresent: false,
          });
        }
      }, `${recalcExecutions.length} competição(ões) recalculada(s) com a regra dos 50% atualizada!`);
      setRecalcExecutions([]);
    } finally {
      setRecalculating(false);
    }
  };

  const affectedModelNames = useMemo(() => {
    const modelMap = new Map(db.Modelos_Competicao.map((m) => [m.id_modelo, m.nome_competicao]));
    return recalcExecutions.map((ex) => modelMap.get(ex.id_modelo) || 'Competição').join(', ');
  }, [recalcExecutions, db.Modelos_Competicao]);

  return (
    <div className="space-y-5 pb-24 sm:pb-8">
      {/* Selector Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Escola
            </label>
            <select
              value={selectedSchool}
              onChange={(e) => {
                setSchoolChoice(e.target.value);
                setClassChoice('');
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm font-medium text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              {db.Escolas.map((esc) => (
                <option key={esc.id_escola} value={esc.id_escola}>
                  {esc.nome_escola}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Turma do Projeto
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setClassChoice(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm font-medium text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              {schoolClasses.map((t) => (
                <option key={t.id_turma_proj} value={t.id_turma_proj}>
                  {t.nome_turma} ({SEGMENT_MAP[t.segmento]?.shortLabel} • {t.turno})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Data da Chamada
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-9 pr-3 text-sm font-medium text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Aula Aplicada (Opcional)
            </label>
            <select
              value={selectedLesson}
              onChange={(e) =>
                setLessonDrafts((prev) => ({ ...prev, [draftKey]: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm font-medium text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              <option value="">Sem aula vinculada</option>
              {compatibleLessons.map((aula) => (
                <option key={aula.id_aula} value={aula.id_aula}>
                  Aula {aula.ordem} — {aula.titulo}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Duplicate-protection Notice */}
        {existingAttendance.hasAttendance && (
          <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-xs sm:text-sm text-violet-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
            <div>
              <strong>Chamada já registrada em {formatDateBR(selectedDate)}:</strong> Os registros
              existentes foram carregados para edição segura — salvar atualizará as presenças sem
              criar linhas duplicadas.
            </div>
          </div>
        )}
      </div>

      {/* Action Strip & Counters */}
      {activeStudents.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs sm:text-sm font-bold text-emerald-300">
              <UserCheck className="h-4 w-4" />
              {presentCount} Presentes
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs sm:text-sm font-bold text-red-300">
              <UserX className="h-4 w-4" />
              {absentCount} Faltas
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={markAllPresent}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
            >
              <CheckCheck className="h-4 w-4" />
              Marcar todos como presentes
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'Salvando...'
                : existingAttendance.hasAttendance
                  ? 'Atualizar Chamada'
                  : 'Salvar Chamada'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile-First Touch Attendance List */}
      {activeStudents.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Nenhum aluno ativo nesta turma"
          description="Selecione outra turma ou cadastre alunos ativos na aba Escolas e Alunos."
        />
      ) : (
        <div className="space-y-2.5">
          {activeStudents.map((aluno, idx) => {
            const isPresent = statusMap[aluno.id_aluno] !== 'Falta';
            return (
              <div
                key={aluno.id_aluno}
                className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                  isPresent
                    ? 'border-slate-800 bg-slate-900'
                    : 'border-red-500/40 bg-red-950/20'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-xs font-bold text-slate-400">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-bold text-slate-100 leading-snug">
                      {aluno.nome_completo}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <TeamBadge team={aluno.equipe} />
                      <span className="text-xs text-slate-400">
                        {aluno.turma_origem} ({aluno.serie_origem})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Large Mobile-First Presente / Falta Buttons */}
                <div className="grid grid-cols-2 gap-2 sm:w-64 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleStudentStatus(aluno.id_aluno, 'Presente')}
                    className={`flex items-center justify-center gap-2 rounded-xl py-3.5 sm:py-2.5 text-sm font-bold border transition-all ${
                      isPresent
                        ? 'border-emerald-500 bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-emerald-500/40 hover:text-emerald-300'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    Presente
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStudentStatus(aluno.id_aluno, 'Falta')}
                    className={`flex items-center justify-center gap-2 rounded-xl py-3.5 sm:py-2.5 text-sm font-bold border transition-all ${
                      !isPresent
                        ? 'border-red-500 bg-red-600 text-white shadow-md shadow-red-600/25'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-red-500/40 hover:text-red-300'
                    }`}
                  >
                    <X className="h-4 w-4" />
                    Falta
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fixed Bottom Save Button on Mobile */}
      {activeStudents.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-800 bg-slate-950/95 p-3 backdrop-blur-md sm:hidden">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-600/30 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving
              ? 'Salvando chamada...'
              : existingAttendance.hasAttendance
                ? 'Atualizar Chamada'
                : `Salvar Chamada (${presentCount}P / ${absentCount}F)`}
          </button>
        </div>
      )}
      {/* Confirm Competition Recalculation when Attendance changes on same date */}
      <ConfirmDialog
        open={recalcExecutions.length > 0}
        title="Recalcular Pontos de Competição?"
        variant="primary"
        confirmLabel="Recalcular Pontos Agora"
        cancelLabel="Manter como está"
        loading={recalculating}
        description={`Já existe(m) ${recalcExecutions.length} competição(ões) finalizada(s) nesta turma em ${formatDateBR(selectedDate)} (${affectedModelNames}). Deseja estornar e recalcular automaticamente os pontos dos alunos aplicando a regra dos 50% conforme a chamada recém-salva?`}
        onConfirm={handleRecalculateCompetitions}
        onCancel={() => setRecalcExecutions([])}
      />
    </div>
  );
}
