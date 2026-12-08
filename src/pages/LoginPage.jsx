import { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  EyeOff,
  Lock,
  PlugZap,
  Settings2,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import Modal from '../components/common/Modal';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { TEAMS } from '../utils/constants';

export default function LoginPage() {
  const { login, config, updateConfig } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Pre-login Server / Mode configuration modal (fixes chicken-and-egg production onboarding)
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [draftMode, setDraftMode] = useState(config.mode);
  const [draftUrl, setDraftUrl] = useState(config.scriptUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const openServerModal = () => {
    setDraftMode(config.mode);
    setDraftUrl(config.scriptUrl);
    setTestResult(null);
    setServerModalOpen(true);
  };

  const handleTestServer = async () => {
    if (!draftUrl.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testSheetsConnection(draftUrl.trim());
      const count = res?.sheetsCount ?? 0;
      const expected = res?.expectedSheets ?? 13;
      if (count < expected) {
        setTestResult({
          ok: false,
          message: `Conexão ativa, mas apenas ${count} de ${expected} abas encontradas. Execute setupSheets() no Apps Script.`,
        });
      } else {
        setTestResult({
          ok: true,
          message: `Conexão confirmada! Planilha pronta (${count}/${expected} abas verificadas).`,
        });
      }
    } catch (err) {
      setTestResult({ ok: false, message: err.message || 'Falha ao conectar com a URL.' });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveServer = (e) => {
    e.preventDefault();
    if (draftMode === 'sheets' && !draftUrl.trim()) {
      setTestResult({ ok: false, message: 'Informe a URL do Web App do Google Apps Script.' });
      return;
    }
    updateConfig({ mode: draftMode, scriptUrl: draftUrl.trim() });
    setServerModalOpen(false);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Informe usuário e senha para acessar o painel.');
      return;
    }

    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message || 'Não foi possível realizar o login.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (user) => {
    setUsername(user);
    setPassword('123456');
    setError('');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-10">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-10 h-80 w-80 rounded-full bg-purple-600/15 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-7 sm:p-8 shadow-2xl shadow-black/60">
          {/* Top mode badge + Pre-login Server Config button */}
          <div className="mb-5 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                config.mode === 'sheets'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-violet-500/40 bg-violet-500/15 text-violet-300'
              }`}
            >
              {config.mode === 'sheets' ? (
                <>
                  <Cloud className="h-3.5 w-3.5" />
                  Google Sheets (Produção)
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5" />
                  Modo Demonstração
                </>
              )}
            </span>

            <button
              type="button"
              onClick={openServerModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-violet-500/50 hover:text-white transition-colors"
            >
              <Settings2 className="h-3.5 w-3.5 text-violet-400" />
              Servidor
            </button>
          </div>

          {/* Logo & Title */}
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-purple-500 text-white shadow-lg shadow-violet-600/35">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Projeto Integração
            </h1>
            <p className="mt-1 text-sm font-medium text-violet-300">
              Painel de Monitoria Interna • Ciclo 2027
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Secretaria de Educação — Turmas do 5º ao 9º ano
            </p>

            <div className="mt-4 flex items-center justify-center gap-2">
              {TEAMS.map((team) => (
                <span
                  key={team.id}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: team.color }}
                  />
                  {team.name}
                </span>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Usuário
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ex.: admin1"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-10 pr-11 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label="Alternar visibilidade da senha"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-white"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-600/30 hover:from-violet-500 hover:to-purple-500 disabled:opacity-60 transition-all"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? 'Validando acesso...' : 'Entrar no Painel'}
            </button>
          </form>

          {config.mode === 'demo' && (
            <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Modo Demonstração Ativo — Acesso Rápido
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Acesso restrito aos 2 administradores cadastrados (senha padrão:{' '}
                <code className="text-slate-200">123456</code>).
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin1')}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-violet-500/10 transition-colors"
                >
                  Preencher admin1
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin2')}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-violet-500/50 hover:bg-violet-500/10 transition-colors"
                >
                  Preencher admin2
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pre-login Server / Connection Configuration Modal */}
      <Modal
        open={serverModalOpen}
        onClose={() => setServerModalOpen(false)}
        title="Configurar Origem de Dados"
        subtitle="Conecte ao Google Sheets (Produção) antes de autenticar ou use o Modo Demonstração"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveServer} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDraftMode('demo')}
              className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold ${
                draftMode === 'demo'
                  ? 'border-violet-500 bg-violet-600/20 text-white'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <Database className="h-4 w-4" />
              Modo Demo (Local)
            </button>
            <button
              type="button"
              onClick={() => setDraftMode('sheets')}
              className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold ${
                draftMode === 'sheets'
                  ? 'border-emerald-500 bg-emerald-600/20 text-white'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <Cloud className="h-4 w-4" />
              Google Sheets
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              URL do Web App do Google Apps Script
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => {
                  setDraftUrl(e.target.value);
                  setTestResult(null);
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTestServer}
                disabled={testing || !draftUrl.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                <PlugZap className="h-4 w-4 text-violet-400" />
                {testing ? 'Testando...' : 'Testar'}
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                testResult.ok
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-red-500/40 bg-red-500/10 text-red-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setServerModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500"
            >
              Aplicar Configuração
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
