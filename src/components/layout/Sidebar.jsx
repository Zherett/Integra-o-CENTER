import { BrandMark, ChevronLeft, ChevronRight, LogOut, X } from '../icons/GeoIcons';
import { useApp } from '../../context/useApp';
import { MENU_ITEMS } from '../../utils/navigation';

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { activePage, navigate, session, logout } = useApp();

  const handleSelect = (id) => {
    navigate(id);
    setMobileOpen(false);
  };

  const renderNav = (isCompact) => (
    <div className="flex h-full flex-col bg-slate-900 border-r border-slate-800/90">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4">
        <div className={`flex items-center gap-3 min-w-0 ${isCompact ? 'mx-auto' : ''}`}>
          <div className="shrink-0 rounded-xl geo-brand-glow">
            <BrandMark className="h-9 w-9" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-100">
                Projeto Integração
              </p>
              <p className="truncate text-[11px] font-semibold text-violet-300">
                Monitoria • 2027
              </p>
            </div>
          )}
        </div>

        {/* Desktop collapse button */}
        {!isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title="Recolher menu"
            className="hidden lg:flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        {/* Mobile close button */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Fechar menu"
          className="flex lg:hidden h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Expand button when collapsed */}
      {isCompact && (
        <div className="hidden lg:flex justify-center pb-2">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            title="Expandir menu"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Menu Items — pill active style + glowing vertical bar on left edge */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={isCompact ? item.label : undefined}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? 'bg-violet-500/15 text-violet-300 border border-violet-500/25'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/75 hover:text-slate-100'
              } ${isCompact ? 'justify-center px-2' : ''}`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-violet-500 shadow-[0_0_12px_rgba(139,92,246,0.9)]"
                />
              )}
              <Icon
                className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                  active ? 'text-violet-400' : 'text-slate-400 group-hover:text-violet-400'
                }`}
              />
              {!isCompact && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Footer / User + Minimal Logout */}
      <div className="border-t border-slate-800/80 p-3 space-y-2">
        {!isCompact && session?.user && (
          <div className="rounded-xl bg-slate-950/65 px-3 py-2 border border-slate-800/80">
            <p className="truncate text-xs font-bold text-slate-100">{session.user.nome_exibicao}</p>
            <p className="truncate text-[11px] text-slate-400">@{session.user.username}</p>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          title="Sair do sistema"
          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-400 hover:bg-red-500/10 hover:text-red-300 transition-colors ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {!isCompact && <span>Sair</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNav(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderNav(false)}
          </div>
        </div>
      )}
    </>
  );
}
