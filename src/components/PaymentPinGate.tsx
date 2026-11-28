import { Delete, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface PaymentPinGateProps {
  savedPin?: string;
  onSetPin: (pin: string) => void;
  onUnlock: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const;

export function PaymentPinGate({
  savedPin,
  onSetPin,
  onUnlock,
}: PaymentPinGateProps) {
  const isSetup = !savedPin;
  const [setupStage, setSetupStage] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setSetupStage('create');
    setFirstPin('');
    setDigits('');
    setError('');
  }, [isSetup]);

  const handleCompletePin = useCallback(
    (code: string) => {
      if (isSetup) {
        if (setupStage === 'create') {
          setFirstPin(code);
          setDigits('');
          setSetupStage('confirm');
          setError('');
          return;
        }
        if (code === firstPin) {
          onSetPin(code);
          onUnlock();
          return;
        }
        setError('As senhas não conferem. Digite novamente.');
        setDigits('');
        return;
      }

      if (code === savedPin) {
        setError('');
        onUnlock();
        return;
      }

      setError('Senha incorreta. Tente novamente.');
      setDigits('');
    },
    [firstPin, isSetup, onSetPin, onUnlock, savedPin, setupStage],
  );

  const pushDigit = useCallback(
    (digit: string) => {
      if (!/^\d$/.test(digit)) return;
      if (digits.length >= 4) return;
      setError('');
      const next = digits + digit;
      if (next.length === 4) {
        handleCompletePin(next);
      } else {
        setDigits(next);
      }
    },
    [digits, handleCompletePin],
  );

  const handleBackspace = useCallback(() => {
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setError('');
    setDigits('');
    if (isSetup && setupStage === 'confirm') {
      setSetupStage('create');
      setFirstPin('');
    }
  }, [isSetup, setupStage]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleClear, pushDigit]);

  const title = isSetup
    ? setupStage === 'create'
      ? 'Criar senha do Pagamento'
      : 'Confirme sua senha'
    : 'Pagamento protegido';

  const subtitle = isSetup
    ? setupStage === 'create'
      ? 'Defina uma senha numérica de 4 dígitos para proteger valores, cobranças e receitas.'
      : 'Digite novamente os 4 dígitos para confirmar sua senha.'
    : 'Digite sua senha de 4 dígitos para visualizar e editar os pagamentos.';

  return (
    <div className="max-w-md mx-auto py-4 sm:py-8">
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-sm p-6 sm:p-7 space-y-6">
        <div className="text-center space-y-2">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
              isSetup
                ? 'bg-amber-100 text-amber-700'
                : 'bg-stone-900 text-amber-400'
            }`}
          >
            {isSetup ? <ShieldCheck className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
          </div>
          <h2 className="text-lg font-extrabold text-stone-900">{title}</h2>
          <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">{subtitle}</p>
        </div>

        {/* 4 indicadores do PIN */}
        <div className="space-y-2">
          <div
            className="flex items-center justify-center gap-3.5"
            aria-label="Indicador de senha de 4 dígitos"
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <div
                  key={idx}
                  className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center transition ${
                    error
                      ? 'border-rose-300 bg-rose-50'
                      : filled
                        ? 'border-stone-900 bg-stone-900'
                        : 'border-stone-200 bg-stone-50'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full transition ${
                      filled ? 'bg-amber-400 scale-100' : 'bg-stone-300 scale-75 opacity-40'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {error ? (
            <p className="text-xs font-semibold text-rose-600 text-center" role="alert">
              {error}
            </p>
          ) : (
            <p className="text-[11px] font-medium text-stone-400 text-center min-h-[16px]">
              {isSetup && setupStage === 'confirm'
                ? 'Toque em Limpar para escolher outra senha'
                : 'Toque nos números abaixo ou digite no teclado'}
            </p>
          )}
        </div>

        {/* Teclado numérico */}
        <div className="grid grid-cols-3 gap-2.5">
          {KEYPAD_KEYS.map((key) => {
            if (key === 'clear') {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={handleClear}
                  className="min-h-[54px] rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-bold text-stone-600 cursor-pointer active:scale-[0.98] transition"
                >
                  Limpar
                </button>
              );
            }
            if (key === 'back') {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Apagar dígito"
                  className="min-h-[54px] rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 flex items-center justify-center cursor-pointer active:scale-[0.98] transition"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => pushDigit(key)}
                className="min-h-[54px] rounded-2xl border border-stone-200 bg-white hover:bg-amber-50 hover:border-amber-200 text-lg font-extrabold text-stone-900 cursor-pointer active:scale-[0.98] transition shadow-2xs"
              >
                {key}
              </button>
            );
          })}
        </div>

        {!isSetup && (
          <p className="text-[11px] text-stone-400 text-center">
            Esqueceu a senha? Você pode redefini-la em <strong>Minha Conta</strong>.
          </p>
        )}
      </div>
    </div>
  );
}

interface PaymentPinModalProps {
  isOpen: boolean;
  currentPin?: string;
  onClose: () => void;
  onSavePin: (nextPin: string) => void;
}

export function PaymentPinModal({
  isOpen,
  currentPin,
  onClose,
  onSavePin,
}: PaymentPinModalProps) {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setNewPin('');
    setConfirmPin('');
    setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setError('A senha deve ter exatamente 4 números.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('A confirmação não confere com a nova senha.');
      return;
    }
    onSavePin(newPin);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {currentPin ? 'Alterar senha do Pagamento' : 'Criar senha do Pagamento'}
              </h2>
              <p className="text-xs text-stone-500">Senha numérica de 4 dígitos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
              Nova senha (4 dígitos)
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={newPin}
              onChange={(e) => {
                setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setError('');
              }}
              placeholder="Ex: 1234"
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-bold tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
              Confirmar nova senha
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => {
                setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setError('');
              }}
              placeholder="Repita os 4 dígitos"
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-bold tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            {currentPin && (
              <button
                type="button"
                onClick={() => {
                  onSavePin('');
                  onClose();
                }}
                className="min-h-[46px] rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs px-3.5 cursor-pointer"
              >
                Remover senha
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] rounded-2xl border border-stone-200 text-stone-700 font-semibold text-sm hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[46px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm cursor-pointer"
            >
              Salvar senha
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
