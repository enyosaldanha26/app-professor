import { useState, useEffect } from 'react';
import { CheckCircle2, Cloud, Trash2, X } from 'lucide-react';
import type { FirebaseConfigData } from '../types';
import {
  clearFirebaseConfig,
  getStoredFirebaseConfig,
  isEnvFirebaseConfig,
  parseFirebaseConfigInput,
  saveFirebaseConfig,
} from '../services/firebase';

interface FirebaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigured: (needsReload: boolean) => void;
}

export function FirebaseConfigModal({
  isOpen,
  onClose,
  onConfigured,
}: FirebaseConfigModalProps) {
  const [pasteText, setPasteText] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [authDomain, setAuthDomain] = useState('');
  const [projectId, setProjectId] = useState('');
  const [storageBucket, setStorageBucket] = useState('');
  const [messagingSenderId, setMessagingSenderId] = useState('');
  const [appId, setAppId] = useState('');
  const [parseFeedback, setParseFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const envConfigured = isEnvFirebaseConfig();

  useEffect(() => {
    if (!isOpen) return;
    const existing = getStoredFirebaseConfig();
    if (existing) {
      setApiKey(existing.apiKey);
      setAuthDomain(existing.authDomain);
      setProjectId(existing.projectId);
      setStorageBucket(existing.storageBucket || '');
      setMessagingSenderId(existing.messagingSenderId || '');
      setAppId(existing.appId);
    } else {
      setApiKey('');
      setAuthDomain('');
      setProjectId('');
      setStorageBucket('');
      setMessagingSenderId('');
      setAppId('');
    }
    setPasteText('');
    setParseFeedback(null);
    setError(null);
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePasteChange = (value: string) => {
    setPasteText(value);
    setError(null);
    const parsed = parseFirebaseConfigInput(value);
    if (parsed) {
      setApiKey(parsed.apiKey);
      setAuthDomain(parsed.authDomain);
      setProjectId(parsed.projectId);
      setStorageBucket(parsed.storageBucket || '');
      setMessagingSenderId(parsed.messagingSenderId || '');
      setAppId(parsed.appId);
      setParseFeedback('Campos preenchidos automaticamente!');
    } else {
      setParseFeedback(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !authDomain.trim() || !projectId.trim() || !appId.trim()) {
      setError('Preencha pelo menos apiKey, authDomain, projectId e appId.');
      return;
    }

    const config: FirebaseConfigData = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      projectId: projectId.trim(),
      storageBucket: storageBucket.trim(),
      messagingSenderId: messagingSenderId.trim(),
      appId: appId.trim(),
    };

    const needsReload = saveFirebaseConfig(config);
    onConfigured(needsReload);
  };

  const handleClear = () => {
    clearFirebaseConfig();
    window.location.reload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Configurar Nuvem (Firebase)</h2>
              <p className="text-xs text-stone-500">Para salvar seus dados na sua conta Google</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-3.5 text-xs text-amber-950 space-y-1.5 leading-relaxed">
            <p className="font-semibold">Passo a passo rápido (gratuito):</p>
            <ol className="list-decimal pl-4 space-y-1">
              <li>
                Acesse <strong>console.firebase.google.com</strong> e crie um projeto.
              </li>
              <li>
                Em <strong>Authentication</strong>, ative o login com <strong>Google</strong> e
                adicione seu domínio do GitHub Pages em <em>Domínios autorizados</em>.
              </li>
              <li>
                Crie um banco <strong>Cloud Firestore</strong> (consulte o guia{' '}
                <code className="bg-amber-100 px-1 rounded">COMO_PUBLICAR.md</code>).
              </li>
              <li>
                Em <strong>Configurações do projeto → App da Web</strong>, copie o bloco{' '}
                <code className="bg-amber-100 px-1 rounded">firebaseConfig</code> e cole abaixo.
              </li>
            </ol>
          </div>

          {envConfigured && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
              Este build já possui configuração padrão via variáveis de ambiente.
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Colar bloco firebaseConfig (JSON ou código do Firebase Console)
            </label>
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => handlePasteChange(e.target.value)}
              placeholder={'{\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  appId: "..."\n}'}
              className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
            />
            {parseFeedback && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                {parseFeedback}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">apiKey *</label>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                authDomain *
              </label>
              <input
                type="text"
                value={authDomain}
                onChange={(e) => setAuthDomain(e.target.value)}
                placeholder="seu-app.firebaseapp.com"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                projectId *
              </label>
              <input
                type="text"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">appId *</label>
              <input
                type="text"
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                storageBucket (opcional)
              </label>
              <input
                type="text"
                value={storageBucket}
                onChange={(e) => setStorageBucket(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                messagingSenderId (opcional)
              </label>
              <input
                type="text"
                value={messagingSenderId}
                onChange={(e) => setMessagingSenderId(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
            {getStoredFirebaseConfig() && !envConfigured ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Remover chaves
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-none rounded-xl bg-amber-600 hover:bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs cursor-pointer"
              >
                Salvar configuração
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
