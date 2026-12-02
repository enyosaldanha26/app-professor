import { useEffect, useState } from 'react';
import { Settings2, X } from 'lucide-react';
import type { PaymentDefaults } from '../types';
import { calculatePricePerLesson, formatCurrencyBRL } from '../utils/date';

interface PaymentDefaultsModalProps {
  isOpen: boolean;
  defaults: PaymentDefaults;
  onClose: () => void;
  onSave: (defaults: PaymentDefaults) => void;
}

type EditedDefaultField = 'total' | 'installment' | 'unit';

function parseMoneyInput(text: string): number {
  const n = Number(text.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function formatEditableNumber(value: number): string {
  const rounded = Math.round((Number.isFinite(value) ? Math.max(0, value) : 0) * 100) / 100;
  return String(rounded);
}

export function PaymentDefaultsModal({
  isOpen,
  defaults,
  onClose,
  onSave,
}: PaymentDefaultsModalProps) {
  const [packageLessonsText, setPackageLessonsText] = useState('20');
  const [total30Text, setTotal30Text] = useState('1100');
  const [installment30Text, setInstallment30Text] = useState('183.33');
  const [unit30Text, setUnit30Text] = useState('55');
  const [lastEdited30, setLastEdited30] = useState<EditedDefaultField>('total');

  const [total40Text, setTotal40Text] = useState('1400');
  const [installment40Text, setInstallment40Text] = useState('233.33');
  const [unit40Text, setUnit40Text] = useState('70');
  const [lastEdited40, setLastEdited40] = useState<EditedDefaultField>('total');
  const [siblingDiscountText, setSiblingDiscountText] = useState('0');

  useEffect(() => {
    if (!isOpen) return;
    const lessons = defaults.packageLessonCount || 20;
    const tot30 =
      typeof defaults.packageTotal30Min === 'number'
        ? defaults.packageTotal30Min
        : Math.round(defaults.lesson30Min * lessons * 100) / 100;
    const tot40 =
      typeof defaults.packageTotal40Min === 'number'
        ? defaults.packageTotal40Min
        : Math.round(defaults.lesson40Min * lessons * 100) / 100;

    setPackageLessonsText(String(lessons));
    setTotal30Text(formatEditableNumber(tot30));
    setInstallment30Text(formatEditableNumber(tot30 / 6));
    setUnit30Text(formatEditableNumber(calculatePricePerLesson(tot30, lessons)));
    setLastEdited30('total');

    setTotal40Text(formatEditableNumber(tot40));
    setInstallment40Text(formatEditableNumber(tot40 / 6));
    setUnit40Text(formatEditableNumber(calculatePricePerLesson(tot40, lessons)));
    setLastEdited40('total');
    setSiblingDiscountText(formatEditableNumber(defaults.siblingDiscountPercent ?? 0));
  }, [isOpen, defaults]);

  if (!isOpen) return null;

  const parsedLessons = Math.max(
    1,
    Math.min(100, Math.round(Number(packageLessonsText) || defaults.packageLessonCount || 20)),
  );
  const total30Num = Math.round(parseMoneyInput(total30Text) * 100) / 100;
  const total40Num = Math.round(parseMoneyInput(total40Text) * 100) / 100;

  const unit30 = calculatePricePerLesson(total30Num, parsedLessons);
  const unit40 = calculatePricePerLesson(total40Num, parsedLessons);

  const handleLessonsChange = (val: string) => {
    setPackageLessonsText(val);
    const nextLessons = Math.max(1, Math.min(100, Math.round(Number(val) || 1)));

    if (lastEdited30 === 'unit') {
      const nextTot30 = Math.round(parseMoneyInput(unit30Text) * nextLessons * 100) / 100;
      setTotal30Text(formatEditableNumber(nextTot30));
      setInstallment30Text(formatEditableNumber(nextTot30 / 6));
    } else {
      setUnit30Text(
        formatEditableNumber(calculatePricePerLesson(total30Num, nextLessons)),
      );
    }

    if (lastEdited40 === 'unit') {
      const nextTot40 = Math.round(parseMoneyInput(unit40Text) * nextLessons * 100) / 100;
      setTotal40Text(formatEditableNumber(nextTot40));
      setInstallment40Text(formatEditableNumber(nextTot40 / 6));
    } else {
      setUnit40Text(
        formatEditableNumber(calculatePricePerLesson(total40Num, nextLessons)),
      );
    }
  };

  const handle30InstallmentChange = (val: string) => {
    setInstallment30Text(val);
    setLastEdited30('installment');
    const nextTot = Math.round(parseMoneyInput(val) * 6 * 100) / 100;
    setTotal30Text(formatEditableNumber(nextTot));
    setUnit30Text(formatEditableNumber(calculatePricePerLesson(nextTot, parsedLessons)));
  };

  const handle30TotalChange = (val: string) => {
    setTotal30Text(val);
    setLastEdited30('total');
    const nextTot = Math.round(parseMoneyInput(val) * 100) / 100;
    setInstallment30Text(formatEditableNumber(nextTot / 6));
    setUnit30Text(formatEditableNumber(calculatePricePerLesson(nextTot, parsedLessons)));
  };

  const handle30UnitChange = (val: string) => {
    setUnit30Text(val);
    setLastEdited30('unit');
    const nextTot = Math.round(parseMoneyInput(val) * parsedLessons * 100) / 100;
    setTotal30Text(formatEditableNumber(nextTot));
    setInstallment30Text(formatEditableNumber(nextTot / 6));
  };

  const handle40InstallmentChange = (val: string) => {
    setInstallment40Text(val);
    setLastEdited40('installment');
    const nextTot = Math.round(parseMoneyInput(val) * 6 * 100) / 100;
    setTotal40Text(formatEditableNumber(nextTot));
    setUnit40Text(formatEditableNumber(calculatePricePerLesson(nextTot, parsedLessons)));
  };

  const handle40TotalChange = (val: string) => {
    setTotal40Text(val);
    setLastEdited40('total');
    const nextTot = Math.round(parseMoneyInput(val) * 100) / 100;
    setInstallment40Text(formatEditableNumber(nextTot / 6));
    setUnit40Text(formatEditableNumber(calculatePricePerLesson(nextTot, parsedLessons)));
  };

  const handle40UnitChange = (val: string) => {
    setUnit40Text(val);
    setLastEdited40('unit');
    const nextTot = Math.round(parseMoneyInput(val) * parsedLessons * 100) / 100;
    setTotal40Text(formatEditableNumber(nextTot));
    setInstallment40Text(formatEditableNumber(nextTot / 6));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const siblingDiscountPercent = Math.min(
      100,
      Math.max(0, Math.round(parseMoneyInput(siblingDiscountText) * 100) / 100),
    );
    onSave({
      packageTotal30Min: total30Num,
      packageTotal40Min: total40Num,
      lesson30Min: unit30,
      lesson40Min: unit40,
      packageLessonCount: parsedLessons,
      siblingDiscountPercent,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Valores padrão do pacote
              </h2>
              <p className="text-xs text-stone-500">
                Preencha parcela, total ou valor/aula para autocompletar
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Número de aulas no pacote semestral (ex.: 20)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={packageLessonsText}
              onChange={(e) => handleLessonsChange(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Bloco 30 min */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800">Aulas de 30 min</span>
              <span className="text-[11px] font-semibold text-stone-500">
                {parsedLessons} aulas/semestre
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Valor da parcela (6x) — 30 min (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={installment30Text}
                  onChange={(e) => handle30InstallmentChange(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-indigo-200 bg-white px-3 py-2 text-base sm:text-sm font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Valor total do pacote — 30 min (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={total30Text}
                  onChange={(e) => handle30TotalChange(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-white px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Valor por aula — 30 min (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={unit30Text}
                onChange={(e) => handle30UnitChange(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl border border-amber-200 bg-white px-3 py-2 text-base sm:text-sm font-bold text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  Valor por aula
                </p>
                <p className="text-sm font-extrabold text-amber-950 truncate">
                  {formatCurrencyBRL(unit30)}
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                  Dividido (6x)
                </p>
                <p className="text-sm font-extrabold text-indigo-950 truncate">
                  6x de {formatCurrencyBRL(total30Num / 6)}
                </p>
              </div>
            </div>
          </div>

          {/* Bloco 40 min */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800">Aulas de 40 min</span>
              <span className="text-[11px] font-semibold text-stone-500">
                {parsedLessons} aulas/semestre
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Valor da parcela (6x) — 40 min (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={installment40Text}
                  onChange={(e) => handle40InstallmentChange(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-indigo-200 bg-white px-3 py-2 text-base sm:text-sm font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Valor total do pacote — 40 min (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={total40Text}
                  onChange={(e) => handle40TotalChange(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-white px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Valor por aula — 40 min (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={unit40Text}
                onChange={(e) => handle40UnitChange(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl border border-amber-200 bg-white px-3 py-2 text-base sm:text-sm font-bold text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  Valor por aula
                </p>
                <p className="text-sm font-extrabold text-amber-950 truncate">
                  {formatCurrencyBRL(unit40)}
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200/80 px-2.5 py-2 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                  Dividido (6x)
                </p>
                <p className="text-sm font-extrabold text-indigo-950 truncate">
                  6x de {formatCurrencyBRL(total40Num / 6)}
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Desconto padrão para irmãos (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={siblingDiscountText}
              onChange={(e) => setSiblingDiscountText(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <p className="text-[11px] text-stone-500 mt-1">
              Aplicado automaticamente ao vincular irmãos no pacote (ex.: 10%).
            </p>
          </div>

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
