import { useEffect, useState } from 'react';
import { Settings2, X } from 'lucide-react';
import type { PaymentDefaults } from '../types';
import { formatCurrencyBRL } from '../utils/date';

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
  const [lesson30Text, setLesson30Text] = useState('55');
  const [lesson40Text, setLesson40Text] = useState('70');
  const [packageLessonsText, setPackageLessonsText] = useState('20');

  useEffect(() => {
    if (!isOpen) return;
    setLesson30Text(String(defaults.lesson30Min));
    setLesson40Text(String(defaults.lesson40Min));
    setPackageLessonsText(String(defaults.packageLessonCount || 20));
  }, [isOpen, defaults]);

  if (!isOpen) return null;

  const parseMoney = (txt: string, fallback: number): number => {
    const n = Number(txt.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : fallback;
  };

  const lesson30Num = parseMoney(lesson30Text, defaults.lesson30Min);
  const lesson40Num = parseMoney(lesson40Text, defaults.lesson40Min);
  const parsedLessons = Math.max(
    1,
    Math.min(100, Math.round(Number(packageLessonsText) || defaults.packageLessonCount || 20)),
  );

  const package30Total = Math.round(lesson30Num * parsedLessons * 100) / 100;
  const package40Total = Math.round(lesson40Num * parsedLessons * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      lesson30Min: lesson30Num,
      lesson40Min: lesson40Num,
      packageLessonCount: parsedLessons,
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
              <h2 className="text-base font-bold text-stone-900">Valores padrão das aulas</h2>
              <p className="text-xs text-stone-500">
                Preenchidos automaticamente conforme a duração (30 ou 40 min)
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Aula de 30 min (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={lesson30Text}
                onChange={(e) => setLesson30Text(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Aula de 40 min (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={lesson40Text}
                onChange={(e) => setLesson40Text(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Quantidade de aulas no pacote semestral
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={packageLessonsText}
              onChange={(e) => setPackageLessonsText(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-3.5 space-y-1.5 text-xs">
            <p className="font-bold text-stone-800">
              Prévia do pacote ({parsedLessons} aulas)
            </p>
            <div className="flex items-center justify-between text-stone-600">
              <span>30 min • À vista / 6x</span>
              <span className="font-bold text-stone-900">
                {formatCurrencyBRL(package30Total)} • 6x {formatCurrencyBRL(package30Total / 6)}
              </span>
            </div>
            <div className="flex items-center justify-between text-stone-600">
              <span>40 min • À vista / 6x</span>
              <span className="font-bold text-stone-900">
                {formatCurrencyBRL(package40Total)} • 6x {formatCurrencyBRL(package40Total / 6)}
              </span>
            </div>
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
