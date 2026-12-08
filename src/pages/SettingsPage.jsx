import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  Download,
  KeyRound,
  PlugZap,
  RotateCcw,
  Save,
  Shield,
  Upload,
  XCircle,
} from '../components/icons/GeoIcons';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { useApp } from '../context/useApp';
import { api } from '../services/api';
import { getTodayISO } from '../utils/formatters';

export default function SettingsPage() {
  const { db, config, updateConfig, runAction, addToast, refreshData, syncSessionFromStorage } =
    useApp();

  const [mode, setMode] = useState(config.mode);
  const [scriptUrl, setScriptUrl] = useState(config.scriptUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok, message }

  const [adminDrafts, setAdminDrafts] = useState({});
  const [savingAdminId, setSavingAdminId] = useState(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [pendingRestorePayload, setPendingRestorePayload] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef(null);

  const handleSaveDataSource = (e) => {
    e.preventDefault();
    if (mode === 'sheets' && !scriptUrl.trim()) {
      addToast('Cole a URL do Web App do Google Apps Script antes de ativar o modo Produção.', 'error');
      return;
    }
    updateConfig({ mode, scriptUrl: scriptUrl.trim() });
  };

  const handleTestConnection = async () => {
    if (!scriptUrl.trim()) {
      setTestResult({ ok: false, message: 'Informe a URL do Web App primeiro.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testSheetsConnection(scriptUrl.trim());
      const count = res?.sheetsCount ?? 0;
      const expected = res?.expectedSheets ?? 13;
      if (count < expected) {
        setTestResult({
          ok: false,
          message: `Web App acessível, mas apenas ${count} de ${expected} abas foram encontradas. Execute a função setupSheets() no Apps Script.`,
        });
        addToast('Planilha incompleta: execute setupSheets() no Apps Script.', 'error');
      } else {
        setTestResult({
          ok: true,
          message: `Conexão confirmada! Planilha pronta (${count}/${expected} abas verificadas).`,
        });
        addToast('Conexão com Google Apps Script validada!', 'success');
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err.message || 'Falha ao conectar com a URL informada.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleUpdateAdmin = async (user) => {
    const draft = adminDrafts[user.id_usuario] || {
      nome_exibicao: user.nome_exibicao || '',
      nova_senha: '',
    };
    setSavingAdminId(user.id_usuario);
    try {
      await runAction(
        () =>
          api.updateAdminUser({
            id_usuario: user.id_usuario,
            nome_exibicao: draft.nome_exibicao,
            nova_senha: draft.nova_senha,
          }),
        'Dados do administrador atualizados com sucesso!'
      );
      setAdminDrafts((prev) => {
        const copy = { ...prev };
        delete copy[user.id_usuario];
        return copy;
      });
    } finally {
      setSavingAdminId(null);
    }
  };

  const handleExportDemoBackup = () => {
    try {
      const snapshot = api.exportDemoBackup();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_integracao_2027_${getTodayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      addToast('Backup .JSON do Modo Demonstração baixado com sucesso!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao exportar backup.', 'error');
    }
  };

  const handleBackupFileSelected = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        setPendingRestorePayload({ fileName: file.name, payload: parsed });
      } catch {
        addToast('Arquivo inválido: não foi possível ler o JSON selecionado.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestoreBackup = async () => {
    if (!pendingRestorePayload) return;
    setRestoring(true);
    try {
      await api.importDemoBackup(pendingRestorePayload.payload);
      syncSessionFromStorage();
      if (config.mode === 'demo') {
        await refreshData();
      }
      addToast(`Backup "${pendingRestorePayload.fileName}" restaurado com sucesso!`, 'success');
      setPendingRestorePayload(null);
    } catch (err) {
      addToast(err.message || 'Falha ao restaurar o arquivo de backup.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await api.resetDemoData();
      syncSessionFromStorage();
      if (config.mode === 'demo') {
        await refreshData();
      }
      addToast('Dados do Modo Demonstração restaurados para o estado inicial!', 'success');
      setResetDialogOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 1. Data Source & Google Sheets Mode */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-100">Integração e Armazenamento de Dados</h2>
          <p className="text-xs text-slate-400">
            Alterne entre o Modo Demonstração local e a integração em produção via Google Sheets
            (Apps Script Web App)
          </p>
        </div>

        <form onSubmit={handleSaveDataSource} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('demo')}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                mode === 'demo'
                  ? 'border-violet-500 bg-violet-600/15'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-100">Modo Demonstração (Local)</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Persiste tudo no navegador (<code className="text-slate-300">localStorage</code>)
                  com dados realistas para testes imediatos.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('sheets')}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                mode === 'sheets'
                  ? 'border-emerald-500 bg-emerald-600/15'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <Cloud className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-100">Modo Google Sheets (Produção)</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Sincroniza as 13 abas oficiais em tempo real via URL do Google Apps Script Web App.
                </p>
              </div>
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              URL do Web App do Google Apps Script
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={scriptUrl}
                onChange={(e) => {
                  setScriptUrl(e.target.value);
                  setTestResult(null);
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing || !scriptUrl.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                <PlugZap className="h-4 w-4 text-violet-400" />
                {testing ? 'Testando...' : 'Testar Conexão'}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              O código pronto para colar no Google Apps Script está incluso no repositório em{' '}
              <code className="text-violet-300">google-apps-script/Code.gs</code>.
            </p>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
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

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
            >
              <Save className="h-4 w-4" />
              Salvar Modo de Conexão
            </button>
          </div>
        </form>
      </section>

      {/* 2. Manage 2 Admin Users */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100">Administradores do Sistema (2 Perfis)</h2>
            <p className="text-xs text-slate-400">
              Atualize o nome de exibição ou redefina a senha de acesso dos administradores
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(db.Usuarios || []).slice(0, 2).map((user) => {
            const draft = adminDrafts[user.id_usuario] || {
              nome_exibicao: user.nome_exibicao,
              nova_senha: '',
            };
            const isSaving = savingAdminId === user.id_usuario;

            return (
              <div
                key={user.id_usuario}
                className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs font-extrabold text-violet-300">
                    @{user.username}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-400">Acesso Total</span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">
                    Nome de Exibição
                  </label>
                  <input
                    type="text"
                    value={draft.nome_exibicao}
                    onChange={(e) =>
                      setAdminDrafts((prev) => ({
                        ...prev,
                        [user.id_usuario]: { ...draft, nome_exibicao: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">
                    Nova Senha (deixe em branco para manter)
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      value={draft.nova_senha}
                      onChange={(e) =>
                        setAdminDrafts((prev) => ({
                          ...prev,
                          [user.id_usuario]: { ...draft, nova_senha: e.target.value },
                        }))
                      }
                      placeholder="Mínimo 4 caracteres"
                      className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleUpdateAdmin(user)}
                  className="w-full rounded-xl border border-violet-500/40 bg-violet-600/20 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-600/30 disabled:opacity-50 transition-colors"
                >
                  {isSaving ? 'Salvando...' : `Salvar ${user.username}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Demo Backup & Reset */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-100">Backup e Restauração Local (.JSON)</h3>
            <p className="text-xs text-slate-400">
              Salve uma cópia de segurança das 13 abas locais ou restaure um backup anterior no
              Modo Demonstração.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportDemoBackup}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2.5 text-xs sm:text-sm font-bold text-violet-200 hover:bg-violet-500/25"
            >
              <Download className="h-4 w-4" />
              Exportar Backup (.JSON)
            </button>
            <button
              type="button"
              disabled={config.mode !== 'demo'}
              onClick={() => fileInputRef.current?.click()}
              title={
                config.mode !== 'demo'
                  ? 'Disponível apenas no Modo Demonstração'
                  : 'Restaurar dados a partir de um arquivo .json'
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Upload className="h-4 w-4 text-violet-400" />
              Restaurar (.JSON)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleBackupFileSelected}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-100">Resetar Dados do Modo Demonstração</h3>
            <p className="text-xs text-slate-400">
              Restaura as 13 abas locais para o conjunto inicial de escolas, alunos, aulas, agenda,
              atividades extras e competições de exemplo.
            </p>
          </div>
          <button
            type="button"
            disabled={config.mode !== 'demo'}
            onClick={() => setResetDialogOpen(true)}
            title={
              config.mode !== 'demo'
                ? 'Disponível apenas no Modo Demonstração'
                : 'Restaurar dados iniciais locais'
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-bold text-red-300 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="h-4 w-4" />
            Resetar Dados Demo
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingRestorePayload)}
        title="Restaurar Backup Local (.JSON)"
        variant="primary"
        confirmLabel="Sim, restaurar backup"
        loading={restoring}
        description={`Deseja substituir os dados locais do Modo Demonstração pelo conteúdo do arquivo "${pendingRestorePayload?.fileName}"? Recomendamos exportar um backup atual antes de continuar.`}
        onConfirm={handleConfirmRestoreBackup}
        onCancel={() => setPendingRestorePayload(null)}
      />

      <ConfirmDialog
        open={resetDialogOpen}
        title="Resetar Modo Demonstração"
        variant="danger"
        confirmLabel="Sim, resetar dados"
        loading={resetting}
        description="Todos os cadastros, chamadas, aulas e competições salvos localmente no Modo Demonstração serão apagados e substituídos pelos dados iniciais de exemplo. Esta ação não afeta sua planilha do Google Sheets."
        onConfirm={handleConfirmReset}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
