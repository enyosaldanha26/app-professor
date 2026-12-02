import { useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  Download,
  KeyRound,
  LogOut,
  Moon,
  Settings2,
  Smartphone,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { AppData, AppTheme, SyncStatus } from '../types';
import { exportDataToJson, parseImportedJson } from '../services/storage';

interface AccountModalProps {
  isOpen: boolean;
  user: User | null;
  isLocalMode: boolean;
  isFirebaseReady: boolean;
  syncStatus: SyncStatus;
  appData: AppData;
  hasPaymentPin: boolean;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  onClose: () => void;
  onGoogleLogin: () => void;
  onOpenFirebaseConfig: () => void;
  onImportData: (data: AppData) => void;
  onResetPaymentPin: () => void;
  onLogout: () => void;
  onNotify: (message: string) => void;
}

export function AccountModal({
  isOpen,
  user,
  isLocalMode,
  isFirebaseReady,
  syncStatus,
  appData,
  hasPaymentPin,
  theme,
  onChangeTheme,
  onClose,
  onGoogleLogin,
  onOpenFirebaseConfig,
  onImportData,
  onResetPaymentPin,
  onLogout,
  onNotify,
}: AccountModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedJson(text);
      onImportData(imported);
      onNotify(
        `Backup importado: ${imported.students.length} alunos e ${imported.songs.length} músicas.`,
      );
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao importar arquivo JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 shrink-0">
          <h2 className="text-base font-bold text-stone-900">Conta e Backup</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Perfil / Modo */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-4 flex items-center gap-3.5">
            {user ? (
              <>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Professor'}
                    className="w-12 h-12 rounded-full object-cover border border-stone-200"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-amber-600 text-white font-bold flex items-center justify-center text-lg">
                    {(user.displayName || user.email || 'P')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-stone-900 truncate">
                    {user.displayName || 'Professor'}
                  </p>
                  <p className="text-xs text-stone-500 truncate">{user.email}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <Cloud className="w-3.5 h-3.5" />
                    {syncStatus === 'syncing'
                      ? 'Sincronizando com a nuvem...'
                      : syncStatus === 'error'
                        ? 'Erro de sincronização'
                        : 'Salvo na nuvem (Google/Firebase)'}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-stone-900">
                    {isLocalMode ? 'Modo Local (Offline)' : 'Visitante'}
                  </p>
                  <p className="text-xs text-stone-500">
                    Dados salvos apenas neste dispositivo. Conecte sua conta Google para salvar na
                    nuvem.
                  </p>
                </div>
              </>
            )}
          </div>

          {!user && (
            <button
              type="button"
              onClick={() => {
                onClose();
                if (isFirebaseReady) {
                  onGoogleLogin();
                } else {
                  onOpenFirebaseConfig();
                }
              }}
              className="w-full min-h-[48px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm px-4 py-3 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-amber-400" />
              <span>
                {isFirebaseReady
                  ? 'Conectar conta Google e enviar para nuvem'
                  : 'Configurar nuvem para entrar com Google'}
              </span>
            </button>
          )}

          {/* Aparência (Claro / Escuro) */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              Aparência
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => onChangeTheme('light')}
                className={`min-h-[42px] rounded-2xl border px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  theme === 'light'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Claro</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => onChangeTheme('dark')}
                className={`min-h-[42px] rounded-2xl border px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  theme === 'dark'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <Moon className="w-4 h-4 text-amber-400" />
                <span>Escuro</span>
              </button>
            </div>
          </div>

          {/* Backup JSON */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              Cópia de segurança (Arquivo)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  exportDataToJson(appData);
                  onNotify('Backup JSON baixado!');
                }}
                className="min-h-[44px] rounded-2xl border border-stone-200 hover:bg-stone-50 px-3 py-2.5 text-sm font-semibold text-stone-700 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-600" />
                <span>Exportar</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] rounded-2xl border border-stone-200 hover:bg-stone-50 px-3 py-2.5 text-sm font-semibold text-stone-700 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-amber-600" />
                <span>Importar</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleFileSelected}
              />
            </div>
          </div>

          <div className="pt-1 space-y-2 border-t border-stone-100">
            {hasPaymentPin && (
              <button
                type="button"
                onClick={() => {
                  onResetPaymentPin();
                  onClose();
                }}
                className="w-full min-h-[44px] rounded-2xl hover:bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-800 flex items-center gap-2.5 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-amber-600" />
                <span>Redefinir senha do Pagamento</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFirebaseConfig();
              }}
              className="w-full min-h-[44px] rounded-2xl hover:bg-stone-100 px-3.5 py-2.5 text-sm font-medium text-stone-700 flex items-center gap-2.5 cursor-pointer"
            >
              <Settings2 className="w-4 h-4 text-stone-500" />
              <span>Configurar conexão Firebase</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="w-full min-h-[44px] rounded-2xl hover:bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-600 flex items-center gap-2.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{user ? 'Sair da conta Google' : 'Voltar à tela de login'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
