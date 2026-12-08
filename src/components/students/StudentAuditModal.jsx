import { Award, Building2, Calendar, GraduationCap, MinusCircle, PlusCircle, ShieldAlert, Trophy } from '../icons/GeoIcons';
import { useApp } from '../../context/useApp';
import { formatDateBR, formatPoints, formatSignedPoints } from '../../utils/formatters';
import { computeStudentAudit } from '../../utils/rules';
import Modal from '../common/Modal';
import TeamBadge from '../common/TeamBadge';

export default function StudentAuditModal() {
  const { db, auditStudentId, closeStudentAudit } = useApp();

  if (!auditStudentId) return null;

  const aluno = db.Alunos.find((a) => a.id_aluno === auditStudentId);
  if (!aluno) return null;

  const escola = db.Escolas.find((e) => e.id_escola === aluno.id_escola);
  const turma = db.Turmas_Projeto.find((t) => t.id_turma_proj === aluno.id_turma_proj);
  const { rows, totals } = computeStudentAudit(aluno.id_aluno, db.Extrato_Pontos);

  const attendanceRows = db.Chamada.filter((c) => c.id_aluno === aluno.id_aluno);
  const presencas = attendanceRows.filter((c) => c.status === 'Presente').length;
  const faltas = attendanceRows.filter((c) => c.status === 'Falta').length;
  const freqPct =
    attendanceRows.length > 0 ? Math.round((presencas / attendanceRows.length) * 100) : null;

  const typeMeta = {
    Competicao: {
      label: 'Competição',
      icon: Trophy,
      badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    },
    Bonificacao: {
      label: 'Bonificação',
      icon: PlusCircle,
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    Penalidade: {
      label: 'Penalidade',
      icon: MinusCircle,
      badge: 'bg-red-500/15 text-red-300 border-red-500/30',
    },
  };

  return (
    <Modal
      open={Boolean(auditStudentId)}
      onClose={closeStudentAudit}
      title={aluno.nome_completo}
      subtitle="Perfil Completo e Auditoria de Pontuação"
      maxWidth="max-w-3xl"
      headerActions={
        aluno.status === 'Arquivado' ? (
          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
            Arquivado
          </span>
        ) : null
      }
    >
      {/* Profile & Total Score Card */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <TeamBadge team={aluno.equipe} size="md" />
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium text-slate-300">
              Série: {aluno.serie_origem}
            </span>
            {freqPct !== null && (
              <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                Frequência: {freqPct}% ({presencas}P / {faltas}F)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1 text-sm text-slate-300 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-violet-400 shrink-0" />
              <span className="truncate">{escola?.nome_escola || 'Escola não informada'}</span>
            </div>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-violet-400 shrink-0" />
              <span className="truncate">
                Projeto: <strong className="text-slate-100">{turma?.nome_turma || '—'}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <Award className="h-4 w-4 text-violet-400 shrink-0" />
              <span>
                Turma de Origem: <strong className="text-slate-100">{aluno.turma_origem}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/15 to-slate-900 p-4 text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
            Pontuação Total Atual
          </span>
          <span className="mt-1 text-3xl font-extrabold text-slate-100">
            {formatPoints(totals.total)}
          </span>
          <span className="text-xs text-slate-400">pontos acumulados</span>
        </div>
      </div>

      {/* Breakdown mini cards */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-center">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Competições</p>
          <p className="mt-0.5 text-base font-bold text-violet-300">
            {formatSignedPoints(totals.competicao)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-center">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Bonificações</p>
          <p className="mt-0.5 text-base font-bold text-emerald-400">
            {formatSignedPoints(totals.bonificacao)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-center">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Penalidades</p>
          <p className="mt-0.5 text-base font-bold text-red-400">
            {formatSignedPoints(totals.penalidade)}
          </p>
        </div>
      </div>

      {/* Chronological Ledger */}
      <div className="mt-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Extrato Cronológico de Pontos ({rows.length})
          </h3>
          <span className="text-xs text-slate-500">Mais recentes primeiro</span>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-8 text-center text-sm text-slate-400">
            <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-slate-500" />
            Nenhum lançamento registrado no extrato deste aluno até o momento.
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((entry) => {
              const meta = typeMeta[entry.tipo] || typeMeta.Competicao;
              const Icon = meta.icon;
              const isPositive = Number(entry.pontos) >= 0;
              const entryTurma = db.Turmas_Projeto.find(
                (t) => t.id_turma_proj === entry.id_turma_proj
              );

              return (
                <div
                  key={entry.id_lancamento}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 hover:border-slate-700 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                      >
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Calendar className="h-3 w-3" />
                        {formatDateBR(entry.data)}
                      </span>
                      {entryTurma && (
                        <span className="text-[11px] text-slate-500">
                          • {entryTurma.nome_turma}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm text-slate-200 leading-snug">
                      {entry.descricao || 'Lançamento de pontuação'}
                    </p>
                  </div>

                  <div
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-extrabold ${
                      isPositive
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-red-500/15 text-red-400'
                    }`}
                  >
                    {formatSignedPoints(entry.pontos)} pts
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
