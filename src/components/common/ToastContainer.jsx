import { AlertCircle, CheckCircle2, Info, X } from '../icons/GeoIcons';
import { useApp } from '../../context/useApp';

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      {toasts.map((toast) => {
        const styles =
          toast.type === 'error'
            ? 'border-red-500/40 bg-slate-900 text-red-200'
            : toast.type === 'info'
              ? 'border-violet-500/40 bg-slate-900 text-violet-200'
              : 'border-emerald-500/40 bg-slate-900 text-emerald-200';
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
              ? Info
              : CheckCircle2;

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-xl shadow-black/25 ${styles}`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-lg p-1 opacity-70 hover:opacity-100"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
