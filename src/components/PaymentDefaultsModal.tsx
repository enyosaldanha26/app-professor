import { useEffect, useState } from 'react';
import { Settings2, X } from 'lucide-react';
import type { PaymentDefaults, PaymentPlan } from '../types';
import { PAYMENT_PLANS } from '../utils/date';

interface PaymentDefaultsModalProps {
  isOpen: boolean;
  defaults: PaymentDefaults;
  onClose: () => void;
  onSave: (defaults: PaymentDefaults) => void;
}

export function PaymentDefaultsModal({
  isOpen,
  defaults,
  onClose,
  onSave,
}: PaymentDefaultsModalProps) {
  const [values, setValues] = useState<Record<PaymentPlan, string>>({
    'Pacote Semestral': '180',
    'Pacote Mensal': '220',
    'Aula Individual': '70',
  });

  useEffect(() => {
    if (!isOpen) return;
    setValues({
      'Pacote Semestral': String(defaults['Pacote Semestral']),
      'Pacote Mensal': String(defaults['Pacote Mensal']),
      'Aula Individual': String(defaults['Aula Individual']),
    });
  }, [isOpen, defaults]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parseVal = (txt: string, fallback: number): number => {
      const n = Number(txt.replace(',', '.'));
      return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : fallback;
    };

    onSave({
      'Pacote Semestral': parseVal(
        values['Pacote Semestral'],
        defaults['Pacote Semestral'],
      ),
      'Pacote Mensal': parseVal(values['Pacote Mensal'], defaults['Pacote Mensal']),
      'Aula Individual': parseVal(
        values['Aula Individual'],
        defaults['Aula Individual'],
      ),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Valores padrão</h2>
              <p className="text-xs text-stone-500">
                Preenchidos automaticamente ao vincular um aluno
              </p>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {PAYMENT_PLANS.map((plan) => (
            <div key={plan}>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                {plan} (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={values[plan]}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [plan]: e.target.value }))
                }
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          ))}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-2xl bg-amber-600 hover:bg-amber-700 px-5 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer"
            >
              Salvar valores
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
