import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Building2,
  CalendarDays,
  CheckSquare,
  Clock,
  FileSpreadsheet,
  LayoutGrid,
  Plus,
  Save,
  Settings2,
  Table2,
  Trash2,
  Users,
} from '../components/icons/GeoIcons';
import EmptyState from '../components/common/EmptyState';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import {
  DEFAULT_INTERNAL_ACTIVITY_LABEL,
  DEFAULT_TIME_SLOTS,
  SEGMENT_MAP,
  TURNOS,
  TURNO_LABELS,
  WEEKDAYS,
  WEEKDAY_MAP,
} from '../utils/constants';
import { generateId, getTodayISO } from '../utils/formatters';
import {
  extractTimeSlotOrder,
  findWeeklyScheduleConflicts,
  getTodayWeekdayId,
  groupWeeklyScheduleByDay,
} from '../utils/rules';

function buildDraftFromEntries(entries, escolas) {
  const escolaSet = new Set((escolas || []).map((e) => e.id_escola));
  const draft = {};

  for (const day of WEEKDAYS) {
    const dayRows = (entries || []).filter((e) => e.dia_semana === day.id);
    const schoolRows = dayRows.filter((e) => e.tipo_registro === 'ESCOLA' && e.id_escola);
    const internalRow = dayRows.find((e) => e.tipo_registro === 'ATIVIDADE_INTERNA');

    if (schoolRows.length === 0 && internalRow) {
      draft[day.id] = {
        mode: 'ATIVIDADE_INTERNA',
        internalText: internalRow.observacao || DEFAULT_INTERNAL_ACTIVITY_LABEL,
        internalHorario: internalRow.horario || '',
        schools: [],
      };
      continue;
    }

    const bucketMap = new Map();
    for (const row of schoolRows) {
      if (!escolaSet.has(row.id_escola) && !row.id_escola) continue;
      if (!bucketMap.has(row.id_escola)) {
        bucketMap.set(row.id_escola, {
          id_escola: row.id_escola,
          ordem_escola: Number(row.ordem_escola) || 999,
          items: [],
        });
      }
      const bucket = bucketMap.get(row.id_escola);
      bucket.ordem_escola = Math.min(bucket.ordem_escola, Number(row.ordem_escola) || 999);
      bucket.items.push({
        id_agenda: row.id_agenda || generateId('AGD'),
        id_turma_proj: row.id_turma_proj || '',
        turno: row.turno || 'Manhã',
        tempo: row.tempo || '1º TEMPO',
        horario: row.horario || '',
        ordem_atendimento: Number(row.ordem_atendimento) || 999,
        observacao: row.observacao || '',
      });
    }

    const schools = Array.from(bucketMap.values())
      .sort((a, b) => a.ordem_escola - b.ordem_escola)
      .map((s) => ({
        id_escola: s.id_escola,
        items: s.items.sort((a, b) => a.ordem_atendimento - b.ordem_atendimento),
      }));

    draft[day.id] = {
      mode: 'ESCOLA',
      internalText: DEFAULT_INTERNAL_ACTIVITY_LABEL,
      internalHorario: '',
      schools,
    };
  }

  return draft;
}

function flattenDraftToEntries(draft) {
  const out = [];
  for (const day of WEEKDAYS) {
    const dayCfg = draft[day.id];
    if (!dayCfg) continue;

    if (dayCfg.mode === 'ATIVIDADE_INTERNA') {
      const text = String(dayCfg.internalText || '').trim();
      if (text) {
        out.push({
          id_agenda: generateId('AGD'),
          dia_semana: day.id,
          tipo_registro: 'ATIVIDADE_INTERNA',
          ordem_escola: 1,
          id_escola: '',
          id_turma_proj: '',
          turno: '',
          tempo: '',
          horario: String(dayCfg.internalHorario || '').trim(),
          ordem_atendimento: 1,
          observacao: text,
        });
      }
      continue;
    }

    dayCfg.schools.forEach((schoolBlock, schoolIdx) => {
      schoolBlock.items.forEach((item, itemIdx) => {
        if (!item.id_turma_proj) return;
        out.push({
          id_agenda: item.id_agenda || generateId('AGD'),
          dia_semana: day.id,
          tipo_registro: 'ESCOLA',
          ordem_escola: schoolIdx + 1,
          id_escola: schoolBlock.id_escola,
          id_turma_proj: item.id_turma_proj,
          turno: item.turno || 'Manhã',
          tempo: String(item.tempo || '1º TEMPO').trim(),
          horario: String(item.horario || '').trim(),
          ordem_atendimento: itemIdx + 1,
          observacao: String(item.observacao || '').trim(),
        });
      });
    });
  }
  return out;
}

export default function AgendaPage() {
  const { db, runAction, navigate, addToast } = useApp();

  const todayId = useMemo(() => getTodayWeekdayId(), []);
  const [configMode, setConfigMode] = useState(false);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [dayFilter, setDayFilter] = useState('ALL'); // 'ALL' | 'SEGUNDA' .. 'SEXTA'

  // Configurator state
  const [activeConfigDay, setActiveConfigDay] = useState(() => todayId || 'SEGUNDA');
  const [draft, setDraft] = useState(null);
  const [schoolPickerValue, setSchoolPickerValue] = useState('');
  const [classPickerBySchool, setClassPickerBySchool] = useState({});
  const [saving, setSaving] = useState(false);

  const escolaMap = useMemo(
    () => new Map(db.Escolas.map((e) => [e.id_escola, e])),
    [db.Escolas]
  );
  const turmaMap = useMemo(
    () => new Map(db.Turmas_Projeto.map((t) => [t.id_turma_proj, t])),
    [db.Turmas_Projeto]
  );
  const activeStudentsByClass = useMemo(() => {
    const counts = new Map();
    for (const st of db.Alunos) {
      if (st.status !== 'Ativo') continue;
      counts.set(st.id_turma_proj, (counts.get(st.id_turma_proj) || 0) + 1);
    }
    return counts;
  }, [db.Alunos]);

  const groupedWeek = useMemo(
    () => groupWeeklyScheduleByDay(db.Agenda_Semanal, db.Escolas, db.Turmas_Projeto),
    [db.Agenda_Semanal, db.Escolas, db.Turmas_Projeto]
  );

  const visibleDays = useMemo(() => {
    if (dayFilter === 'ALL') return groupedWeek;
    return groupedWeek.filter((d) => d.day.id === dayFilter);
  }, [groupedWeek, dayFilter]);

  const totalStats = useMemo(() => {
    const schoolsSet = new Set();
    let classesCount = 0;
    for (const d of groupedWeek) {
      classesCount += d.totalClasses;
      for (const s of d.schools) {
        if (s.id_escola) schoolsSet.add(s.id_escola);
      }
    }
    return {
      schoolsCount: schoolsSet.size,
      classesCount,
      hasAnyEntry: (db.Agenda_Semanal || []).length > 0,
    };
  }, [groupedWeek, db.Agenda_Semanal]);

  // Live conflict check while editing in Configurator
  const draftEntries = useMemo(() => (draft ? flattenDraftToEntries(draft) : []), [draft]);
  const conflictCheck = useMemo(() => findWeeklyScheduleConflicts(draftEntries), [draftEntries]);

  const conflictDaysSet = useMemo(
    () => new Set(conflictCheck.conflicts.map((c) => c.dia_semana)),
    [conflictCheck.conflicts]
  );

  const enterConfigMode = () => {
    setDraft(buildDraftFromEntries(db.Agenda_Semanal, db.Escolas));
    setActiveConfigDay(dayFilter !== 'ALL' ? dayFilter : todayId || 'SEGUNDA');
    setSchoolPickerValue('');
    setClassPickerBySchool({});
    setConfigMode(true);
  };

  const handleOpenAttendance = (id_escola, id_turma_proj) => {
    navigate('attendance', {
      id_escola,
      id_turma_proj,
      data: getTodayISO(),
    });
  };

  const handleExportXlsx = async () => {
    try {
      const { exportWeeklyScheduleReport } = await import('../utils/exporters');
      exportWeeklyScheduleReport(db, 'xlsx');
      addToast('Agenda semanal exportada em .XLSX!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao exportar agenda.', 'error');
    }
  };

  // --- Configurator Mutators ---
  const updateDayDraft = (dayId, updater) => {
    setDraft((prev) => ({
      ...prev,
      [dayId]: updater(prev[dayId]),
    }));
  };

  // Picks the next unused time slot for a given (dayCfg, turno) across all schools on that day
  const pickNextFreeSlot = (usedByTurno, turno) => {
    const key = turno || 'Manhã';
    if (!usedByTurno.has(key)) usedByTurno.set(key, new Set());
    const used = usedByTurno.get(key);
    for (const slot of DEFAULT_TIME_SLOTS) {
      if (!used.has(slot.toUpperCase())) {
        used.add(slot.toUpperCase());
        return slot;
      }
    }
    let n = DEFAULT_TIME_SLOTS.length + 1;
    while (used.has(`${n}º TEMPO`)) n += 1;
    const custom = `${n}º TEMPO`;
    used.add(custom);
    return custom;
  };

  const buildUsedSlotsMap = (dayCfg) => {
    const map = new Map();
    for (const sch of dayCfg?.schools || []) {
      for (const it of sch.items || []) {
        const key = it.turno || 'Manhã';
        if (!map.has(key)) map.set(key, new Set());
        if (it.tempo) map.get(key).add(String(it.tempo).trim().toUpperCase());
      }
    }
    return map;
  };

  const handleAddSchoolToDay = (schoolId) => {
    if (!schoolId) return;
    const schoolClasses = db.Turmas_Projeto.filter(
      (t) => t.id_escola === schoolId && t.ativa !== false
    );

    updateDayDraft(activeConfigDay, (dayCfg) => {
      if (dayCfg.schools.some((s) => s.id_escola === schoolId)) return dayCfg;
      const usedMap = buildUsedSlotsMap(dayCfg);
      const defaultItems = schoolClasses.map((cls) => {
        const turno = cls.turno || 'Manhã';
        return {
          id_agenda: generateId('AGD'),
          id_turma_proj: cls.id_turma_proj,
          turno,
          tempo: pickNextFreeSlot(usedMap, turno),
          horario: '',
          observacao: '',
        };
      });
      return {
        ...dayCfg,
        mode: 'ESCOLA',
        schools: [...dayCfg.schools, { id_escola: schoolId, items: defaultItems }],
      };
    });
    setSchoolPickerValue('');
  };

  const handleMoveSchool = (schoolIdx, direction) => {
    updateDayDraft(activeConfigDay, (dayCfg) => {
      const target = schoolIdx + direction;
      if (target < 0 || target >= dayCfg.schools.length) return dayCfg;
      const next = [...dayCfg.schools];
      [next[schoolIdx], next[target]] = [next[target], next[schoolIdx]];
      return { ...dayCfg, schools: next };
    });
  };

  const handleRemoveSchool = (schoolId) => {
    updateDayDraft(activeConfigDay, (dayCfg) => ({
      ...dayCfg,
      schools: dayCfg.schools.filter((s) => s.id_escola !== schoolId),
    }));
  };

  const handleAddClassToSchool = (schoolId, classId) => {
    if (!classId) return;
    const cls = turmaMap.get(classId);
    if (!cls) return;

    updateDayDraft(activeConfigDay, (dayCfg) => {
      const usedMap = buildUsedSlotsMap(dayCfg);
      const turno = cls.turno || 'Manhã';
      const nextSlot = pickNextFreeSlot(usedMap, turno);
      return {
        ...dayCfg,
        schools: dayCfg.schools.map((sch) => {
          if (sch.id_escola !== schoolId) return sch;
          return {
            ...sch,
            items: [
              ...sch.items,
              {
                id_agenda: generateId('AGD'),
                id_turma_proj: cls.id_turma_proj,
                turno,
                tempo: nextSlot,
                horario: '',
                observacao: '',
              },
            ],
          };
        }),
      };
    });
    setClassPickerBySchool((prev) => ({ ...prev, [schoolId]: '' }));
  };

  const handleAddAllClassesOfSchool = (schoolId) => {
    const activeClasses = db.Turmas_Projeto.filter(
      (t) => t.id_escola === schoolId && t.ativa !== false
    );
    updateDayDraft(activeConfigDay, (dayCfg) => {
      const usedMap = buildUsedSlotsMap(dayCfg);
      return {
        ...dayCfg,
        schools: dayCfg.schools.map((sch) => {
          if (sch.id_escola !== schoolId) return sch;
          const existingIds = new Set(sch.items.map((i) => i.id_turma_proj));
          const missing = activeClasses.filter((c) => !existingIds.has(c.id_turma_proj));
          if (missing.length === 0) return sch;
          const appended = missing.map((cls) => {
            const turno = cls.turno || 'Manhã';
            return {
              id_agenda: generateId('AGD'),
              id_turma_proj: cls.id_turma_proj,
              turno,
              tempo: pickNextFreeSlot(usedMap, turno),
              horario: '',
              observacao: '',
            };
          });
          return { ...sch, items: [...sch.items, ...appended] };
        }),
      };
    });
  };

  const handleUpdateClassItem = (schoolId, itemId, updates) => {
    updateDayDraft(activeConfigDay, (dayCfg) => ({
      ...dayCfg,
      schools: dayCfg.schools.map((sch) => {
        if (sch.id_escola !== schoolId) return sch;
        return {
          ...sch,
          items: sch.items.map((item) =>
            item.id_agenda === itemId ? { ...item, ...updates } : item
          ),
        };
      }),
    }));
  };

  const handleMoveClassItem = (schoolId, itemIdx, direction) => {
    updateDayDraft(activeConfigDay, (dayCfg) => ({
      ...dayCfg,
      schools: dayCfg.schools.map((sch) => {
        if (sch.id_escola !== schoolId) return sch;
        const target = itemIdx + direction;
        if (target < 0 || target >= sch.items.length) return sch;
        const next = [...sch.items];
        [next[itemIdx], next[target]] = [next[target], next[itemIdx]];
        return { ...sch, items: next };
      }),
    }));
  };

  const handleRemoveClassItem = (schoolId, itemId) => {
    updateDayDraft(activeConfigDay, (dayCfg) => ({
      ...dayCfg,
      schools: dayCfg.schools.map((sch) => {
        if (sch.id_escola !== schoolId) return sch;
        return { ...sch, items: sch.items.filter((i) => i.id_agenda !== itemId) };
      }),
    }));
  };

  const handleAutoSortSchoolItems = (schoolId) => {
    updateDayDraft(activeConfigDay, (dayCfg) => ({
      ...dayCfg,
      schools: dayCfg.schools.map((sch) => {
        if (sch.id_escola !== schoolId) return sch;
        const sorted = [...sch.items].sort((a, b) => {
          const turnA = a.turno === 'Manhã' ? 0 : 1;
          const turnB = b.turno === 'Manhã' ? 0 : 1;
          if (turnA !== turnB) return turnA - turnB;
          return extractTimeSlotOrder(a.tempo) - extractTimeSlotOrder(b.tempo);
        });
        return { ...sch, items: sorted };
      }),
    }));
  };

  const handleSaveSchedule = async () => {
    if (conflictCheck.hasConflicts) {
      addToast('Corrija os conflitos de horário destacados antes de salvar a agenda.', 'error');
      return;
    }
    setSaving(true);
    try {
      await runAction(
        () => api.saveWeeklySchedule(draftEntries),
        'Agenda semanal salva com sucesso!'
      );
      setConfigMode(false);
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // TELA 2: CONFIGURAR AGENDA
  // =========================================================================
  if (configMode && draft) {
    const currentDayCfg = draft[activeConfigDay];
    const allocatedSchoolIds = new Set(currentDayCfg.schools.map((s) => s.id_escola));
    const availableSchoolsToAdd = db.Escolas.filter(
      (e) => e.ativa !== false && !allocatedSchoolIds.has(e.id_escola)
    );

    return (
      <div className="space-y-5 pb-24 sm:pb-8">
        {/* Top Config Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setConfigMode(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
              title="Voltar para visualização"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-100">
                Configurar Agenda Semanal
              </h2>
              <p className="text-xs text-slate-400">
                Aloque escolas por dia, defina a ordem das turmas, tempos e horários relógio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfigMode(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveSchedule}
              disabled={saving || conflictCheck.hasConflicts}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 disabled:opacity-40"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Salvando...' : 'Salvar Agenda'}
            </button>
          </div>
        </div>

        {/* Conflict Validation Banner */}
        {conflictCheck.hasConflicts && (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Conflito de horário detectado (atendimento simultâneo dos 2 admins)
            </div>
            <p className="text-xs text-red-200/90">
              Ajuste os tempos repetidos abaixo antes de salvar:
            </p>
            <ul className="list-disc pl-5 text-xs text-red-200 space-y-0.5">
              {conflictCheck.conflicts.map((c, idx) => (
                <li key={idx}>
                  <strong>{WEEKDAY_MAP[c.dia_semana]?.label}</strong> —{' '}
                  {TURNO_LABELS[c.turno] || c.turno} — <strong>{c.tempo}</strong> ({c.ids.length}{' '}
                  turmas no mesmo tempo)
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Weekday Selector Tabs (Mon–Fri) */}
        <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
          {WEEKDAYS.map((day) => {
            const cfg = draft[day.id];
            const isSelected = activeConfigDay === day.id;
            const hasConflict = conflictDaysSet.has(day.id);
            const totalItems =
              cfg.mode === 'ATIVIDADE_INTERNA'
                ? 'Interna'
                : `${cfg.schools.reduce((sum, s) => sum + s.items.length, 0)} t.`;

            return (
              <button
                key={day.id}
                type="button"
                onClick={() => {
                  setActiveConfigDay(day.id);
                  setSchoolPickerValue('');
                }}
                className={`relative flex flex-col items-center justify-center rounded-xl py-2.5 px-1 text-center transition-all ${
                  isSelected
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                {hasConflict && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
                )}
                <span className="text-xs sm:text-sm font-extrabold">{day.shortLabel}</span>
                <span
                  className={`mt-0.5 text-[10px] font-semibold ${
                    isSelected ? 'text-violet-100' : 'text-slate-500'
                  }`}
                >
                  {totalItems}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Day Editor Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-100">
                {WEEKDAY_MAP[activeConfigDay]?.label}
              </h3>
              <p className="text-xs text-slate-400">
                Escolha entre visitas a escolas ou atividade interna no prédio
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() =>
                  updateDayDraft(activeConfigDay, (d) => ({ ...d, mode: 'ESCOLA' }))
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  currentDayCfg.mode === 'ESCOLA'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Visitas a Escolas
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDayDraft(activeConfigDay, (d) => ({ ...d, mode: 'ATIVIDADE_INTERNA' }))
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  currentDayCfg.mode === 'ATIVIDADE_INTERNA'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" />
                Atividade Interna
              </button>
            </div>
          </div>

          {currentDayCfg.mode === 'ATIVIDADE_INTERNA' ? (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Descrição da Atividade do Dia *
                </label>
                <input
                  type="text"
                  value={currentDayCfg.internalText}
                  onChange={(e) =>
                    updateDayDraft(activeConfigDay, (d) => ({
                      ...d,
                      internalText: e.target.value,
                    }))
                  }
                  placeholder={DEFAULT_INTERNAL_ACTIVITY_LABEL}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="max-w-xs">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Horário (Opcional)
                </label>
                <input
                  type="text"
                  value={currentDayCfg.internalHorario}
                  onChange={(e) =>
                    updateDayDraft(activeConfigDay, (d) => ({
                      ...d,
                      internalHorario: e.target.value,
                    }))
                  }
                  placeholder="Ex.: 08:00 - 17:00"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Add School Picker */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={schoolPickerValue}
                  onChange={(e) => setSchoolPickerValue(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">
                    {availableSchoolsToAdd.length > 0
                      ? 'Selecione uma escola para alocar neste dia...'
                      : 'Todas as escolas cadastradas já foram alocadas neste dia'}
                  </option>
                  {availableSchoolsToAdd.map((esc) => (
                    <option key={esc.id_escola} value={esc.id_escola}>
                      {esc.nome_escola}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!schoolPickerValue}
                  onClick={() => handleAddSchoolToDay(schoolPickerValue)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar Escola
                </button>
              </div>

              {currentDayCfg.schools.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-10 text-center text-sm text-slate-400">
                  Nenhuma escola alocada para {WEEKDAY_MAP[activeConfigDay]?.label}. Selecione uma
                  escola acima ou alterne para <strong>Atividade Interna</strong>.
                </div>
              ) : (
                <div className="space-y-4">
                  {currentDayCfg.schools.map((schoolBlock, schoolIdx) => {
                    const escola = escolaMap.get(schoolBlock.id_escola);
                    const allSchoolClasses = db.Turmas_Projeto.filter(
                      (t) => t.id_escola === schoolBlock.id_escola && t.ativa !== false
                    );
                    const pickedClass = classPickerBySchool[schoolBlock.id_escola] || '';

                    return (
                      <div
                        key={schoolBlock.id_escola}
                        className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-4"
                      >
                        {/* School Block Header */}
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800/90 pb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-xs font-extrabold text-violet-300">
                              {schoolIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <h4 className="truncate text-sm sm:text-base font-bold text-slate-100">
                                {escola?.nome_escola || 'Escola não encontrada'}
                              </h4>
                              <p className="text-[11px] text-slate-400">
                                {schoolBlock.items.length} turma(s) alocada(s)
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAutoSortSchoolItems(schoolBlock.id_escola)}
                              title="Ordenar automaticamente por Turno (Manhã → Tarde) e Tempo (1º → 6º)"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-violet-300 hover:border-violet-500/50"
                            >
                              <ArrowUpDown className="h-3.5 w-3.5" />
                              Ordenar por Tempo
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddAllClassesOfSchool(schoolBlock.id_escola)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-violet-500/50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Todas as Turmas
                            </button>
                            {currentDayCfg.schools.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={schoolIdx === 0}
                                  onClick={() => handleMoveSchool(schoolIdx, -1)}
                                  title="Subir escola na ordem do dia"
                                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-slate-100 disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={schoolIdx === currentDayCfg.schools.length - 1}
                                  onClick={() => handleMoveSchool(schoolIdx, 1)}
                                  title="Descer escola na ordem do dia"
                                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-slate-100 disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveSchool(schoolBlock.id_escola)}
                              title="Remover escola deste dia"
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Allocated Classes List */}
                        {schoolBlock.items.length === 0 ? (
                          <p className="text-xs text-slate-500 italic">
                            Nenhuma turma adicionada. Use o seletor abaixo ou clique em “Todas as
                            Turmas”.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {schoolBlock.items.map((item, itemIdx) => {
                              const cls = turmaMap.get(item.id_turma_proj);
                              const isConflict = conflictCheck.conflictIds.has(item.id_agenda);
                              const isStandardSlot = DEFAULT_TIME_SLOTS.includes(item.tempo);

                              return (
                                <div
                                  key={item.id_agenda}
                                  className={`flex flex-col gap-3 rounded-xl border p-3 lg:flex-row lg:items-center ${
                                    isConflict
                                      ? 'border-red-500/60 bg-red-950/20'
                                      : 'border-slate-800 bg-slate-900/90'
                                  }`}
                                >
                                  {/* Reorder buttons + Class Name */}
                                  <div className="flex items-center gap-2.5 min-w-0 lg:w-56 shrink-0">
                                    <div className="flex flex-col gap-1">
                                      <button
                                        type="button"
                                        disabled={itemIdx === 0}
                                        onClick={() =>
                                          handleMoveClassItem(schoolBlock.id_escola, itemIdx, -1)
                                        }
                                        aria-label="Subir turma"
                                        className="rounded-md border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:text-slate-100 disabled:opacity-30"
                                      >
                                        <ArrowUp className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={itemIdx === schoolBlock.items.length - 1}
                                        onClick={() =>
                                          handleMoveClassItem(schoolBlock.id_escola, itemIdx, 1)
                                        }
                                        aria-label="Descer turma"
                                        className="rounded-md border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:text-slate-100 disabled:opacity-30"
                                      >
                                        <ArrowDown className="h-3 w-3" />
                                      </button>
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-bold text-slate-100">
                                        {cls?.nome_turma || 'Turma removida'}
                                      </p>
                                      <p className="text-[11px] text-slate-400">
                                        {cls ? SEGMENT_MAP[cls.segmento]?.label : '—'}
                                      </p>
                                      {isConflict && (
                                        <span className="mt-0.5 inline-block rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                                          Conflito de Tempo
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Turno, Tempo, Horário (opcional) */}
                                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                                    <div>
                                      <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                                        Turno
                                      </label>
                                      <select
                                        value={item.turno}
                                        onChange={(e) =>
                                          handleUpdateClassItem(
                                            schoolBlock.id_escola,
                                            item.id_agenda,
                                            { turno: e.target.value }
                                          )
                                        }
                                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-100 focus:border-violet-500 focus:outline-none"
                                      >
                                        {TURNOS.map((t) => (
                                          <option key={t} value={t}>
                                            {TURNO_LABELS[t]}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <div>
                                      <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                                        Tempo
                                      </label>
                                      {isStandardSlot ? (
                                        <select
                                          value={item.tempo}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            handleUpdateClassItem(
                                              schoolBlock.id_escola,
                                              item.id_agenda,
                                              { tempo: val === '__custom__' ? '7º TEMPO' : val }
                                            );
                                          }}
                                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-bold text-violet-300 focus:border-violet-500 focus:outline-none"
                                        >
                                          {DEFAULT_TIME_SLOTS.map((slot) => (
                                            <option key={slot} value={slot}>
                                              {slot}
                                            </option>
                                          ))}
                                          <option value="__custom__">Personalizar tempo...</option>
                                        </select>
                                      ) : (
                                        <div className="flex gap-1">
                                          <input
                                            type="text"
                                            value={item.tempo}
                                            onChange={(e) =>
                                              handleUpdateClassItem(
                                                schoolBlock.id_escola,
                                                item.id_agenda,
                                                { tempo: e.target.value }
                                              )
                                            }
                                            placeholder="Ex.: 7º TEMPO"
                                            className="w-full rounded-lg border border-violet-500/50 bg-slate-950 px-2.5 py-2 text-xs font-bold text-slate-100 focus:outline-none"
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleUpdateClassItem(
                                                schoolBlock.id_escola,
                                                item.id_agenda,
                                                { tempo: '1º TEMPO' }
                                              )
                                            }
                                            title="Voltar para tempos padrão"
                                            className="rounded-lg border border-slate-700 bg-slate-800 px-2 text-[10px] text-slate-300"
                                          >
                                            1º
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    <div>
                                      <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                                        Horário Relógio (Opcional)
                                      </label>
                                      <div className="relative">
                                        <Clock className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                                        <input
                                          type="text"
                                          value={item.horario}
                                          onChange={(e) =>
                                            handleUpdateClassItem(
                                              schoolBlock.id_escola,
                                              item.id_agenda,
                                              { horario: e.target.value }
                                            )
                                          }
                                          placeholder="Ex.: 07:30 - 08:20"
                                          className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-8 pr-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                                        />
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveClassItem(schoolBlock.id_escola, item.id_agenda)
                                    }
                                    title="Remover turma deste dia"
                                    className="self-end lg:self-center rounded-lg border border-slate-700 bg-slate-800 p-2 text-red-400 hover:bg-red-500/10"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Add single class row */}
                        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                          <select
                            value={pickedClass}
                            onChange={(e) =>
                              setClassPickerBySchool((prev) => ({
                                ...prev,
                                [schoolBlock.id_escola]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                          >
                            <option value="">Adicionar turma desta escola...</option>
                            {allSchoolClasses.map((cls) => (
                              <option key={cls.id_turma_proj} value={cls.id_turma_proj}>
                                {cls.nome_turma} — {TURNO_LABELS[cls.turno] || cls.turno} (
                                {SEGMENT_MAP[cls.segmento]?.shortLabel})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!pickedClass}
                            onClick={() =>
                              handleAddClassToSchool(schoolBlock.id_escola, pickedClass)
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3.5 py-2 text-xs font-bold text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Adicionar Turma
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile Sticky Save Bar */}
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-800 bg-slate-950/95 p-3 backdrop-blur-md sm:hidden">
          <button
            type="button"
            onClick={handleSaveSchedule}
            disabled={saving || conflictCheck.hasConflicts}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-600/30 disabled:opacity-40"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando agenda...' : 'Salvar Agenda Semanal'}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TELA 1: AGENDA SEMANAL PRONTA (VISUALIZAÇÃO INICIAL)
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-100">Agenda Semanal</h2>
          <p className="text-xs text-slate-400">
            {totalStats.schoolsCount} escola(s) alocada(s) • {totalStats.classesCount}{' '}
            atendimento(s) semanais (Segunda a Sexta)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Desktop View Mode Toggle */}
          <div className="hidden md:inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'cards' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'table' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Tabela Clássica
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={!totalStats.hasAnyEntry}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-slate-800 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-4 w-4 text-violet-400" />
            Exportar .XLSX
          </button>

          <button
            type="button"
            onClick={enterConfigMode}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 transition-colors"
          >
            <Settings2 className="h-4 w-4" />
            Configurar Agenda
          </button>
        </div>
      </div>

      {/* Quick Weekday Filter Strip (Mobile-First) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDayFilter('ALL')}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            dayFilter === 'ALL'
              ? 'bg-violet-600 text-white'
              : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
          }`}
        >
          Semana Toda
        </button>
        {WEEKDAYS.map((day) => {
          const isToday = day.id === todayId;
          const active = dayFilter === day.id;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setDayFilter(day.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'bg-violet-600 text-white'
                  : isToday
                    ? 'border border-violet-500/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                    : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              {day.shortLabel}
              {isToday && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    selectedDayFilter === day.id
                      ? 'bg-white/25 text-white'
                      : 'bg-violet-500/20 text-violet-300'
                  }`}
                >
                  Hoje
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!totalStats.hasAnyEntry ? (
        <EmptyState
          icon={CalendarDays}
          title="Agenda semanal ainda não configurada"
          description='Clique em "Configurar Agenda" para alocar as escolas, turmas, tempos e horários de segunda a sexta.'
          action={
            <button
              type="button"
              onClick={enterConfigMode}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-500"
            >
              <Settings2 className="h-4 w-4" />
              Configurar Agenda Agora
            </button>
          }
        />
      ) : viewMode === 'table' ? (
        /* CLASSIC TABLE VIEW (Mirrors the legacy spreadsheet on Desktop) */
        <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/80 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Dia da Semana</th>
                  <th className="px-4 py-3.5">Escola / Atividade</th>
                  <th className="px-4 py-3.5">Turno</th>
                  <th className="px-4 py-3.5">Turma</th>
                  <th className="px-4 py-3.5">Tempo & Horário</th>
                  <th className="px-4 py-3.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {visibleDays.map((dayBlock) => {
                  const isToday = dayBlock.day.id === todayId;
                  const flatRows = [];

                  dayBlock.schools.forEach((sch) => {
                    sch.items.forEach((item) => {
                      flatRows.push({ type: 'ESCOLA', sch, item });
                    });
                  });
                  dayBlock.internalEntries.forEach((internal) => {
                    flatRows.push({ type: 'INTERNA', internal });
                  });

                  if (flatRows.length === 0) {
                    return (
                      <tr key={dayBlock.day.id} className="bg-slate-900/40">
                        <td className="px-4 py-3.5 font-extrabold text-slate-300">
                          {dayBlock.day.upperLabel}
                        </td>
                        <td colSpan={5} className="px-4 py-3.5 text-xs italic text-slate-500">
                          Sem programação definida
                        </td>
                      </tr>
                    );
                  }

                  return flatRows.map((row, idx) => (
                    <tr
                      key={row.type === 'ESCOLA' ? row.item.id_agenda : row.internal.id_agenda}
                      className={`hover:bg-slate-800/40 transition-colors ${
                        isToday ? 'bg-violet-950/15' : ''
                      }`}
                    >
                      {idx === 0 && (
                        <td
                          rowSpan={flatRows.length}
                          className="border-r border-slate-800/80 px-4 py-3.5 align-top font-extrabold text-slate-100"
                        >
                          <div className="flex flex-col gap-1">
                            <span>{dayBlock.day.upperLabel}</span>
                            {isToday && (
                              <span className="w-fit rounded-full bg-violet-600/30 border border-violet-500/40 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                                HOJE
                              </span>
                            )}
                          </div>
                        </td>
                      )}

                      {row.type === 'INTERNA' ? (
                        <>
                          <td colSpan={4} className="px-4 py-3.5">
                            <div className="inline-flex items-center gap-2 font-semibold text-violet-200">
                              <Briefcase className="h-4 w-4 text-violet-400" />
                              <span>{row.internal.observacao}</span>
                              {row.internal.horario && (
                                <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                                  {row.internal.horario}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right text-xs text-slate-500">Interna</td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3 font-semibold text-slate-100">
                            {row.sch.escola?.nome_escola || 'Escola removida'}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-300">
                            {TURNO_LABELS[row.item.turno] || row.item.turno}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-100">
                              {row.item.turma?.nome_turma || 'Turma não encontrada'}
                            </p>
                            {row.item.turma && (
                              <p className="text-[11px] text-slate-400">
                                {SEGMENT_MAP[row.item.turma.segmento]?.shortLabel}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-xs font-extrabold text-violet-200">
                                {row.item.tempo}
                              </span>
                              {row.item.horario && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200">
                                  <Clock className="h-3 w-3 text-violet-400" />
                                  {row.item.horario}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {!row.item.isOrphan && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenAttendance(row.sch.id_escola, row.item.id_turma_proj)
                                }
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                              >
                                <CheckSquare className="h-3.5 w-3.5" />
                                Abrir Chamada
                              </button>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* CARDS VIEW (Always visible on mobile, default on desktop) */}
      <div className={`space-y-4 ${viewMode === 'table' ? 'md:hidden' : ''}`}>
        {visibleDays.map((dayBlock) => {
          const isToday = dayBlock.day.id === todayId;
          const isEmpty = dayBlock.schools.length === 0 && dayBlock.internalEntries.length === 0;

          return (
            <section
              key={dayBlock.day.id}
              className={`rounded-2xl border bg-slate-900 overflow-hidden ${
                isToday ? 'border-violet-500/60 shadow-lg shadow-violet-600/10' : 'border-slate-800'
              }`}
            >
              {/* Day Header */}
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5 ${
                  isToday
                    ? 'border-violet-500/30 bg-violet-950/35'
                    : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CalendarDays
                    className={`h-4 w-4 ${isToday ? 'text-violet-400' : 'text-slate-400'}`}
                  />
                  <h3 className="text-sm sm:text-base font-extrabold tracking-wide text-slate-100">
                    {dayBlock.day.label}
                  </h3>
                  {isToday && (
                    <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                      Hoje
                    </span>
                  )}
                </div>

                <span className="text-xs font-semibold text-slate-400">
                  {dayBlock.isInternalOnly
                    ? 'Atividade Interna'
                    : isEmpty
                      ? 'Sem programação'
                      : `${dayBlock.schools.length} escola(s) • ${dayBlock.totalClasses} turma(s)`}
                </span>
              </div>

              {/* Day Body */}
              <div className="p-4 sm:p-5 space-y-4">
                {isEmpty && (
                  <p className="text-sm text-slate-500 italic">
                    Nenhuma visita ou atividade configurada para este dia.
                  </p>
                )}

                {dayBlock.schools.map((sch) => (
                  <div
                    key={sch.id_escola}
                    className="rounded-2xl border border-slate-800 bg-slate-950/60 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/70 px-4 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-4 w-4 shrink-0 text-violet-400" />
                        <h4 className="truncate text-sm sm:text-base font-bold text-slate-100">
                          {sch.escola?.nome_escola || 'Escola removida'}
                        </h4>
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-300">
                        {sch.items.length} {sch.items.length === 1 ? 'turma' : 'turmas'}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-800/70">
                      {sch.items.map((item) => {
                        const studentCount = activeStudentsByClass.get(item.id_turma_proj) || 0;
                        return (
                          <div
                            key={item.id_agenda}
                            className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-900/40 transition-colors"
                          >
                            <div className="flex flex-wrap items-center gap-3 min-w-0">
                              {/* Tempo + Horário pill */}
                              <div className="flex flex-col items-start gap-1 shrink-0 sm:min-w-[140px]">
                                <span className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-xs font-extrabold text-violet-200">
                                  {item.tempo}
                                </span>
                                {item.horario && (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300">
                                    <Clock className="h-3.5 w-3.5 text-violet-400" />
                                    {item.horario}
                                  </span>
                                )}
                              </div>

                              {/* Class & Turno info */}
                              <div className="min-w-0">
                                <p className="text-sm sm:text-base font-bold text-slate-100 leading-tight">
                                  {item.turma?.nome_turma || 'Turma não encontrada'}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                  <span className="font-semibold text-slate-300">
                                    {TURNO_LABELS[item.turno] || item.turno}
                                  </span>
                                  {item.turma && (
                                    <span
                                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                                        item.turma.segmento === '5_ANO'
                                          ? 'bg-emerald-500/15 text-emerald-300'
                                          : 'bg-violet-500/15 text-violet-300'
                                      }`}
                                    >
                                      {SEGMENT_MAP[item.turma.segmento]?.shortLabel}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 text-slate-400">
                                    <Users className="h-3 w-3" />
                                    {studentCount} alunos
                                  </span>
                                </div>
                              </div>
                            </div>

                            {!item.isOrphan && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenAttendance(sch.id_escola, item.id_turma_proj)
                                }
                                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-300 hover:bg-emerald-500/20 transition-colors shrink-0"
                              >
                                <CheckSquare className="h-4 w-4" />
                                Abrir Chamada
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {dayBlock.internalEntries.map((internal) => (
                  <div
                    key={internal.id_agenda}
                    className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                        <Briefcase className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm sm:text-base font-bold text-slate-100">
                          {internal.observacao || DEFAULT_INTERNAL_ACTIVITY_LABEL}
                        </p>
                        <p className="text-xs text-violet-200/80">
                          Programação interna da equipe de monitoria
                        </p>
                      </div>
                    </div>
                    {internal.horario && (
                      <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl border border-violet-500/30 bg-slate-950/60 px-3 py-1.5 text-xs font-bold text-violet-200">
                        <Clock className="h-3.5 w-3.5 text-violet-400" />
                        {internal.horario}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
