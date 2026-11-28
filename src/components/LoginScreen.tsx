import { Cloud, Loader2, Music2, Settings2, Smartphone } from 'lucide-react';

interface LoginScreenProps {
  isConfigured: boolean;
  isLoading: boolean;
  authError: string | null;
  onGoogleLogin: () => void;
  onUseLocalMode: () => void;
  onOpenFirebaseConfig: () => void;
}

export function LoginScreen({
  isConfigured,
  isLoading,
  authError,
  onGoogleLogin,
  onUseLocalMode,
  onOpenFirebaseConfig,
}: LoginScreenProps) {
  return (
    <div className="min-h-dvh bg-[#FAF8F5] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        {/* Marca */}
        <div className="text-center space-y-3">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-700 shadow-lg shadow-amber-900/15 flex items-center justify-center text-white">
            <Music2 className="w-8 h-8" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">
              Gestor de Aulas
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
              Tudo dos seus alunos de <strong className="font-semibold text-stone-800">violão</strong>,{' '}
              <strong className="font-semibold text-stone-800">guitarra</strong> e{' '}
              <strong className="font-semibold text-stone-800">musicalização</strong> em um só lugar.
            </p>
          </div>
        </div>

        {/* Cartão de entrada */}
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-4">
          {authError && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={isConfigured ? onGoogleLogin : onOpenFirebaseConfig}
            className="w-full min-h-[52px] rounded-2xl bg-stone-900 hover:bg-stone-800 active:scale-[0.99] transition text-white font-semibold text-base px-5 py-3.5 flex items-center justify-center gap-3 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 5.04c1.66 0 3.15.57 4.32 1.69l3.24-3.24C17.6 1.66 15.05.6 12 .6 7.46.6 3.55 3.2 1.64 6.99l3.77 2.93C6.31 7.05 8.93 5.04 12 5.04z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.89c2.18-2.01 3.7-4.96 3.7-8.71z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.41 14.08A6.99 6.99 0 0 1 5.04 12c0-.72.13-1.43.37-2.08L1.64 6.99A11.39 11.39 0 0 0 .4 12c0 1.84.44 3.58 1.24 5.01l3.77-2.93z"
                />
                <path
                  fill="#34A853"
                  d="M12 23.4c3.24 0 5.95-1.07 7.94-2.91l-3.72-2.89c-1.07.72-2.44 1.16-4.22 1.16-3.07 0-5.69-2.01-6.59-4.78l-3.77 2.93C3.55 20.8 7.46 23.4 12 23.4z"
                />
              </svg>
            )}
            <span>{isConfigured ? 'Entrar com Google' : 'Entrar com Google (Configurar Nuvem)'}</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-stone-200" />
            <span className="mx-3 text-xs font-medium uppercase tracking-wider text-stone-400">
              ou
            </span>
            <div className="flex-grow border-t border-stone-200" />
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={onUseLocalMode}
            className="w-full min-h-[48px] rounded-2xl bg-amber-50 hover:bg-amber-100/80 active:scale-[0.99] transition text-amber-900 border border-amber-200 font-semibold text-sm px-5 py-3 flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-amber-700" />
            <span>Usar agora no modo local (Offline)</span>
          </button>

          <div className="pt-2 space-y-2 text-xs text-stone-500 leading-relaxed">
            <div className="flex items-start gap-2">
              <Cloud className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                Com sua conta <strong>Google</strong>, seus alunos e músicas ficam salvos na nuvem
                (Firebase): se formatar o celular ou abrir no computador, tudo continua lá.
              </p>
            </div>
            {!isConfigured && (
              <button
                type="button"
                onClick={onOpenFirebaseConfig}
                className="inline-flex items-center gap-1.5 text-amber-700 hover:text-amber-800 font-semibold cursor-pointer pt-1"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Já tem as chaves do Firebase? Configurar aqui</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
