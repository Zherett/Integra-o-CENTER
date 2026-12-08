import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  GraduationCap,
  Menu,
  MoonGeo,
  RefreshCw,
  Search,
  SunGeo,
  UserAvatarGeo,
  Users,
  X,
} from '../icons/GeoIcons';
import { useApp } from '../../context/useApp';
import { useTheme } from '../../context/useTheme';
import { MENU_ITEMS } from '../../utils/navigation';

export default function Header({ onOpenMobileMenu }) {
  const { activePage, db, session, config, loading, refreshData, navigate, openStudentAudit } =
    useApp();
  const { isLight, toggleTheme } = useTheme();
  const current = MENU_ITEMS.find((m) => m.id === activePage) || MENU_ITEMS[0];

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return null;

    const schoolMap = new Map((db.Escolas || []).map((e) => [e.id_escola, e.nome_escola]));
    const classMap = new Map((db.Turmas_Projeto || []).map((t) => [t.id_turma_proj, t.nome_turma]));

    const students = (db.Alunos || [])
      .filter(
        (a) =>
          String(a.nome_completo || '').toLowerCase().includes(q) ||
          String(a.equipe || '').toLowerCase().includes(q) ||
          String(a.turma_origem || '').toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((a) => ({
        id: a.id_aluno,
        title: a.nome_completo,
        subtitle: `${schoolMap.get(a.id_escola) || 'Escola'} • ${classMap.get(a.id_turma_proj) || 'Turma'} • ${a.equipe}`,
      }));

    const classes = (db.Turmas_Projeto || [])
      .filter(
        (t) =>
          String(t.nome_turma || '').toLowerCase().includes(q) ||
          String(schoolMap.get(t.id_escola) || '').toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((t) => ({
        id: t.id_turma_proj,
        title: t.nome_turma,
        subtitle: `${schoolMap.get(t.id_escola) || 'Escola'} • ${t.turno}`,
      }));

    const schools = (db.Escolas || [])
      .filter((e) => String(e.nome_escola || '').toLowerCase().includes(q))
      .slice(0, 4)
      .map((e) => ({
        id: e.id_escola,
        title: e.nome_escola,
        subtitle: e.ativa !== false ? 'Escola ativa' : 'Arquivada',
      }));

    return {
      students,
      classes,
      schools,
      total: students.length + classes.length + schools.length,
    };
  }, [query, db.Alunos, db.Turmas_Projeto, db.Escolas]);

  const handleSelectStudent = (studentId) => {
    openStudentAudit(studentId);
    setSearchOpen(false);
    setQuery('');
  };

  const handleGoSchools = () => {
    navigate('schools');
    setSearchOpen(false);
    setQuery('');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-950/90 px-4 backdrop-blur-md lg:px-6">
      {/* Left: Mobile menu + Page title */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu lateral"
          className="flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base sm:text-lg font-extrabold tracking-tight text-slate-100">
            {current.label}
          </h1>
          <p className="hidden xl:block text-[11px] font-medium text-slate-400">
            Projeto Integração • 5º ao 9º ano
          </p>
        </div>
      </div>

      {/* Center: Global Pill Search Bar (matches reference header) */}
      <div ref={searchBoxRef} className="relative flex-1 max-w-md mx-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Buscar aluno, turma ou escola..."
            aria-label="Busca rápida global"
            className="w-full rounded-full border border-slate-800 bg-slate-900 py-2 pl-10 pr-9 text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              aria-label="Limpar busca"
              className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Instant Search Dropdown */}
        {searchOpen && searchResults && (
          <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/40 z-50">
            {searchResults.total === 0 ? (
              <div className="px-4 py-5 text-center text-xs text-slate-400">
                Nenhum resultado para <span className="font-semibold text-slate-200">"{query}"</span>
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
                {searchResults.students.length > 0 && (
                  <div className="p-2">
                    <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Alunos (clique para histórico)
                    </p>
                    {searchResults.students.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectStudent(item.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-violet-500/12 transition-colors"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                          <Users className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-100">{item.title}</p>
                          <p className="truncate text-[11px] text-slate-400">{item.subtitle}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.classes.length > 0 && (
                  <div className="p-2">
                    <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Turmas
                    </p>
                    {searchResults.classes.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={handleGoSchools}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-violet-500/12 transition-colors"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
                          <GraduationCap className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-100">{item.title}</p>
                          <p className="truncate text-[11px] text-slate-400">{item.subtitle}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.schools.length > 0 && (
                  <div className="p-2">
                    <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Escolas
                    </p>
                    {searchResults.schools.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={handleGoSchools}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-violet-500/12 transition-colors"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                          <Building2 className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-100">{item.title}</p>
                          <p className="truncate text-[11px] text-slate-400">{item.subtitle}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Theme Switcher + Sync + Geometric Avatar with online dot */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          title={isLight ? 'Alternar para Modo Escuro' : 'Alternar para Modo Claro'}
          aria-label={isLight ? 'Alternar para Modo Escuro' : 'Alternar para Modo Claro'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-slate-300 hover:border-violet-500/50 hover:text-violet-400 transition-colors"
        >
          {isLight ? <MoonGeo className="h-4 w-4" /> : <SunGeo className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => refreshData()}
          disabled={loading}
          title="Sincronizar dados"
          aria-label="Sincronizar dados"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-slate-300 hover:border-violet-500/50 hover:text-violet-400 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-violet-400' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => navigate('settings')}
          title={`${session?.user?.nome_exibicao || 'Administrador'} • ${
            config.mode === 'sheets' ? 'Google Sheets conectado' : 'Modo Demonstração'
          }`}
          aria-label="Perfil e configurações"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-violet-400 hover:border-violet-500/60 transition-colors"
        >
          <UserAvatarGeo className="h-7 w-7" />
          <span
            aria-hidden="true"
            className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${
              config.mode === 'sheets' ? 'bg-emerald-400' : 'bg-violet-400'
            }`}
          />
        </button>
      </div>
    </header>
  );
}
