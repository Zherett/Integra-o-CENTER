import { Cloud, Database, Menu, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/useApp';
import { MENU_ITEMS } from '../../utils/navigation';

export default function Header({ onOpenMobileMenu }) {
  const { activePage, config, loading, refreshData, navigate } = useApp();
  const current = MENU_ITEMS.find((m) => m.id === activePage) || MENU_ITEMS[0];

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu lateral"
          className="flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base sm:text-lg font-extrabold tracking-tight text-white">
            {current.label}
          </h1>
          <p className="hidden sm:block text-xs text-slate-400">
            Secretaria de Educação • Projeto Integração (5º ao 9º ano)
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => navigate('settings')}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
            config.mode === 'sheets'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25'
          }`}
          title="Configurar modo de armazenamento"
        >
          {config.mode === 'sheets' ? (
            <>
              <Cloud className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Google Sheets</span>
              <span className="sm:hidden">Sheets</span>
            </>
          ) : (
            <>
              <Database className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Modo Demo</span>
              <span className="sm:hidden">Demo</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => refreshData()}
          disabled={loading}
          title="Sincronizar dados"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-violet-400' : ''}`} />
        </button>
      </div>
    </header>
  );
}
