import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { MENU_ITEMS } from '../utils/navigation';
import { AppContext } from './appContextInstance';

const VALID_PAGES = new Set(MENU_ITEMS.map((m) => m.id));

const EMPTY_DB = {
  Usuarios: [],
  Escolas: [],
  Turmas_Projeto: [],
  Alunos: [],
  Chamada: [],
  Atividades: [],
  Modelos_Competicao: [],
  Execucoes_Competicao: [],
  Extrato_Pontos: [],
  Aulas: [],
  Aulas_Progresso: [],
  Agenda_Semanal: [],
  Atividades_Extras: [],
};

function getInitialPageFromHash() {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.has(raw) ? raw : 'dashboard';
}

function isAuthExpirationError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return msg.includes('sessão expirada') || msg.includes('sessão ausente');
}

export function AppProvider({ children }) {
  const [config, setConfig] = useState(() => api.getConfig());
  const [session, setSession] = useState(() => api.getStoredSession());
  const [db, setDb] = useState(EMPTY_DB);
  const [loading, setLoading] = useState(false);
  const [activePage, setActivePage] = useState(() => getInitialPageFromHash());
  const [pageContext, setPageContext] = useState(null);
  const [auditStudentId, setAuditStudentId] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleAuthFailure = useCallback(
    (err) => {
      if (isAuthExpirationError(err)) {
        api.logout();
        setSession(null);
        setDb(EMPTY_DB);
        setAuditStudentId(null);
        addToast('Sua sessão expirou. Faça login novamente para continuar.', 'error');
        return true;
      }
      return false;
    },
    [addToast]
  );

  // Sync browser/Android Back button with hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = getInitialPageFromHash();
      setActivePage(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refreshData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const data = await api.fetchAllData();
        setDb(data);
        return data;
      } catch (err) {
        if (!handleAuthFailure(err)) {
          addToast(err.message || 'Erro ao carregar os dados.', 'error');
        }
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [addToast, handleAuthFailure]
  );

  // Depend on primitive sessionToken (NOT session object) so updating display name NEVER triggers duplicate fetchAllData!
  const sessionToken = session?.token || null;

  useEffect(() => {
    if (!sessionToken) return undefined;
    let active = true;
    api
      .fetchAllData()
      .then((data) => {
        if (active) setDb(data);
      })
      .catch((err) => {
        if (!active) return;
        if (!handleAuthFailure(err)) {
          addToast(err.message || 'Erro ao carregar os dados.', 'error');
        }
      });
    return () => {
      active = false;
    };
  }, [sessionToken, config.mode, config.scriptUrl, addToast, handleAuthFailure]);

  const login = useCallback(
    async (username, password) => {
      const nextSession = await api.login(username, password);
      setSession(nextSession);
      addToast(`Bem-vindo(a), ${nextSession.user.nome_exibicao}!`, 'success');
      return nextSession;
    },
    [addToast]
  );

  const logout = useCallback(() => {
    api.logout();
    setSession(null);
    setDb(EMPTY_DB);
    setAuditStudentId(null);
    setActivePage('dashboard');
    if (typeof window !== 'undefined' && window.location.hash !== '#dashboard') {
      window.location.hash = 'dashboard';
    }
    addToast('Sessão encerrada.', 'info');
  }, [addToast]);

  const updateConfig = useCallback(
    (nextConfig) => {
      const prev = api.getConfig();
      const saved = api.saveConfig(nextConfig);
      setConfig(saved);

      const backendChanged =
        prev.mode !== saved.mode ||
        (saved.mode === 'sheets' && prev.scriptUrl !== saved.scriptUrl);

      if (backendChanged && api.getStoredSession()) {
        // Prevent stale demo_TOK or old-server tokens from being sent to a new backend
        api.logout();
        setSession(null);
        setDb(EMPTY_DB);
        setAuditStudentId(null);
        addToast(
          saved.mode === 'sheets'
            ? 'Modo Google Sheets ativado. Faça login com as credenciais da planilha.'
            : 'Modo Demonstração ativado. Faça login para continuar.',
          'info'
        );
      } else {
        addToast(
          saved.mode === 'sheets'
            ? 'Configuração do Google Sheets salva.'
            : 'Modo Demonstração (Local) ativo.',
          'info'
        );
      }

      return saved;
    },
    [addToast]
  );

  const syncSessionFromStorage = useCallback(() => {
    const stored = api.getStoredSession();
    setSession((prev) => {
      if (!stored) return null;
      if (
        prev &&
        prev.token === stored.token &&
        prev.user?.nome_exibicao === stored.user?.nome_exibicao
      ) {
        return prev;
      }
      return stored;
    });
  }, []);

  const navigate = useCallback((page, contextPayload = null) => {
    const target = VALID_PAGES.has(page) ? page : 'dashboard';
    setActivePage(target);
    setPageContext(contextPayload);
    if (typeof window !== 'undefined') {
      if (window.location.hash !== `#${target}`) {
        window.location.hash = target;
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  const openStudentAudit = useCallback((id_aluno) => {
    setAuditStudentId(id_aluno);
  }, []);

  const closeStudentAudit = useCallback(() => {
    setAuditStudentId(null);
  }, []);

  const runAction = useCallback(
    async (actionFn, successMessage = null) => {
      try {
        const res = await actionFn();
        await refreshData({ silent: true });
        syncSessionFromStorage();
        if (successMessage) addToast(successMessage, 'success');
        return res;
      } catch (err) {
        if (!handleAuthFailure(err)) {
          addToast(err.message || 'Ocorreu um erro na operação.', 'error');
        }
        throw err;
      }
    },
    [refreshData, syncSessionFromStorage, addToast, handleAuthFailure]
  );

  return (
    <AppContext.Provider
      value={{
        config,
        updateConfig,
        session,
        syncSessionFromStorage,
        login,
        logout,
        db,
        loading,
        refreshData,
        runAction,
        activePage,
        pageContext,
        setPageContext,
        navigate,
        auditStudentId,
        openStudentAudit,
        closeStudentAudit,
        toasts,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
