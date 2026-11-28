import { useEffect, useState } from 'react';
import { Calculator, Check, X } from 'lucide-react';
import type { PaymentDefaults, Student } from '../types';
import {
  DURATION_OPTIONS,
  calculateDiscountedAmount,
  calculatePricePerLesson,
  computePlanPricing,
  formatCurrencyBRL,
} from '../utils/date';

export interface CalculatorApplyPayload {
  packageTotalAmount: number;
  packageLessons: number;
  installments: number;
  baseAmount: number;
  discountPercent: number;
  finalAmount: number;
}

interface DiscountCalculatorModalProps {
  isOpen: boolean;
  students: Student[];
  paymentDefaults: PaymentDefaults;
  initialStudentId?: string | null;
  onClose: () => void;
  onApplyToStudent: (studentId: string, payload: CalculatorApplyPayload) => void;
}

const DISCOUNT_PRESETS = [0, 5, 10, 15, 20];

export function DiscountCalculatorModal({
  isOpen,
  students,
  paymentDefaults,
  initialStudentId = null,
  onClose,
  onApplyToStudent,
}: DiscountCalculatorModalProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(40);
  const [packageTotalText, setPackageTotalText] = useState<string>('1400');
  const [lessonsText, setLessonsText] = useState<string>('20');
  const [installmentsText, setInstallmentsText] = useState<string>('6');
  const [percentText, setPercentText] = useState<string>('10');
  const [finalTotalText, setFinalTotalText] = useState<string>('1260');

  const loadFromStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    const target = students.find((s) => s.id === studentId);
    if (!target) {
      const dur = 40;
      const lessons = paymentDefaults.packageLessonCount || 20;
      const total =
        typeof paymentDefaults.packageTotal40Min === 'number'
          ? paymentDefaults.packageTotal40Min
          : 1400;
      const pct = 10;
      setDurationMinutes(dur);
      setPackageTotalText(String(total));
      setLessonsText(String(lessons));
      setInstallmentsText('6');
      setPercentText(String(pct));
      setFinalTotalText(String(calculateDiscountedAmount(total, pct)));
      return;
    }

    const dur = target.durationMinutes === 30 ? 30 : 40;
    const plan = target.billing?.plan || 'Pacote Semestral';
    const lessons =
      target.billing?.packageLessons ||
      (plan === 'Pacote Semestral'
        ? paymentDefaults.packageLessonCount || 20
        : plan === 'Pacote Mensal'
          ? 4
          : 1);
    const inst =
      plan === 'Pacote Semestral'
        ? target.billing?.installments ||
          (target.billing?.paymentCondition === 'À vista' ? 1 : 6)
        : 1;
    const computed = computePlanPricing(
      dur,
      plan,
      paymentDefaults,
      lessons,
      target.billing?.paymentCondition,
      inst,
    );
    const pkgTotal =
      typeof target.billing?.packageTotalAmount === 'number'
        ? target.billing.packageTotalAmount
        : typeof target.billing?.baseAmount === 'number'
          ? Math.round(target.billing.baseAmount * inst * 100) / 100
          : computed.packageTotalAmount;
    const pct = target.billing?.discountPercent ?? 0;

    setDurationMinutes(dur);
    setPackageTotalText(String(pkgTotal));
    setLessonsText(String(lessons));
    setInstallmentsText(String(inst));
    setPercentText(String(pct));
    setFinalTotalText(String(calculateDiscountedAmount(pkgTotal, pct)));
  };

  useEffect(() => {
    if (!isOpen) return;
    loadFromStudent(initialStudentId || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialStudentId]);

  if (!isOpen) return null;

  const pkgTotalNum = Math.max(0, Number(packageTotalText.replace(',', '.')) || 0);
  const parsedLessons = Math.max(
    1,
    Math.min(100, Math.round(Number(lessonsText) || 1)),
  );
  const parsedInstallments = Math.max(
    1,
    Math.min(12, Math.round(Number(installmentsText) || 1)),
  );
  const pctNum = Math.max(0, Math.min(100, Number(percentText.replace(',', '.')) || 0));
  const finalTotalNum = Math.max(
    0,
    Number(finalTotalText.replace(',', '.')) || 0,
  );
  const discountGiven = Math.max(
    0,
    Math.round((pkgTotalNum - finalTotalNum) * 100) / 100,
  );

  const unitBase = calculatePricePerLesson(pkgTotalNum, parsedLessons);
  const unitFinal = calculatePricePerLesson(finalTotalNum, parsedLessons);
  const baseInstallment =
    Math.round((pkgTotalNum / parsedInstallments) * 100) / 100;
  const finalInstallment =
    Math.round((finalTotalNum / parsedInstallments) * 100) / 100;

  const handlePackageTotalChange = (val: string) => {
    setPackageTotalText(val);
    const t = Math.max(0, Number(val.replace(',', '.')) || 0);
    setFinalTotalText(String(calculateDiscountedAmount(t, pctNum)));
  };

  const handleDurationSelect = (mins: number) => {
    setDurationMinutes(mins);
    const lessons = paymentDefaults.packageLessonCount || 20;
    const total =
      mins === 30
        ? paymentDefaults.packageTotal30Min
        : paymentDefaults.packageTotal40Min;
    setLessonsText(String(lessons));
    setPackageTotalText(String(total));
    setFinalTotalText(String(calculateDiscountedAmount(total, pctNum)));
  };

  const handlePercentChange = (val: string) => {
    setPercentText(val);
    const p = Math.max(0, Math.min(100, Number(val.replace(',', '.')) || 0));
    setFinalTotalText(String(calculateDiscountedAmount(pkgTotalNum, p)));
  };

  const handleFinalTotalChange = (val: string) => {
    setFinalTotalText(val);
    const f = Math.max(0, Number(val.replace(',', '.')) || 0);
    if (pkgTotalNum > 0) {
      const computedPct = Math.max(
        0,
        Math.min(100, Math.round(((pkgTotalNum - f) / pkgTotalNum) * 10000) / 100),
      );
      setPercentText(String(computedPct));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Calculadora do Pacote
              </h2>
              <p className="text-xs text-stone-500">
                Valor do pacote, aulas e desconto por aula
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

        <div className="overflow-y-auto p-5 space-y-4">
          {students.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Vincular a um aluno (opcional)
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => loadFromStudent(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">Simulação livre</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} ({student.durationMinutes} min
                    {student.billing?.plan ? ` • ${student.billing.plan}` : ''})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Tempo de duração */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Duração da aula
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={durationMinutes === mins}
                  onClick={() => handleDurationSelect(mins)}
                  className={`min-h-[40px] rounded-2xl text-xs font-bold border transition cursor-pointer ${
                    durationMinutes === mins
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-3 sm:col-span-1">
              <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                Valor do pacote (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={packageTotalText}
                onChange={(e) => handlePackageTotalChange(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="col-span-1">
              <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                Nº de aulas
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={lessonsText}
                onChange={(e) => setLessonsText(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                Parcelas (1-12x)
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={installmentsText}
                onChange={(e) => setInstallmentsText(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Desconto (%)
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {DISCOUNT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePercentChange(String(preset))}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                    pctNum === preset
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                  Porcentagem (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={percentText}
                  onChange={(e) => handlePercentChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                  Total final desejado (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={finalTotalText}
                  onChange={(e) => handleFinalTotalChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Resultado */}
          <div className="rounded-3xl bg-amber-50/90 border border-amber-200/80 p-3.5 sm:p-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/85 border border-amber-200/70 p-2.5 min-w-0">
                <p className="text-[11px] font-bold text-stone-600">Valor por aula</p>
                {pctNum > 0 && (
                  <p className="text-[11px] text-stone-400 line-through">
                    {formatCurrencyBRL(unitBase)}
                  </p>
                )}
                <p className="text-sm sm:text-base font-extrabold text-amber-900">
                  {formatCurrencyBRL(unitFinal)}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {durationMinutes} min • {parsedLessons} aula(s)
                </p>
              </div>

              <div className="rounded-2xl bg-white/85 border border-indigo-200/70 p-2.5 min-w-0">
                <p className="text-[11px] font-bold text-stone-600">
                  {parsedInstallments > 1
                    ? `Dividido (${parsedInstallments}x)`
                    : 'Valor à vista'}
                </p>
                {pctNum > 0 && parsedInstallments > 1 && (
                  <p className="text-[11px] text-stone-400 line-through">
                    {parsedInstallments}x de {formatCurrencyBRL(baseInstallment)}
                  </p>
                )}
                <p className="text-sm sm:text-base font-extrabold text-indigo-900">
                  {parsedInstallments > 1
                    ? `${parsedInstallments}x de ${formatCurrencyBRL(finalInstallment)}`
                    : formatCurrencyBRL(finalInstallment)}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {parsedInstallments > 1 ? 'Parcela mensal' : 'Pagamento único'}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-amber-200/70 space-y-1 text-xs">
              {discountGiven > 0 && (
                <div className="flex items-center justify-between text-stone-600">
                  <span>Desconto aplicado</span>
                  <span className="font-bold text-rose-700">
                    -{formatCurrencyBRL(discountGiven)} ({pctNum}%)
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-stone-700">
                <span>Total final do pacote</span>
                <span className="font-extrabold text-stone-900">
                  {formatCurrencyBRL(finalTotalNum)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Fechar
            </button>
            {selectedStudentId && (
              <button
                type="button"
                onClick={() =>
                  onApplyToStudent(selectedStudentId, {
                    packageTotalAmount: Math.round(pkgTotalNum * 100) / 100,
                    packageLessons: parsedLessons,
                    installments: parsedInstallments,
                    baseAmount: baseInstallment,
                    discountPercent: pctNum,
                    finalAmount: finalInstallment,
                  })
                }
                className="rounded-2xl bg-amber-600 hover:bg-amber-700 px-5 py-3 text-sm font-semibold text-white inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Aplicar neste aluno</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
