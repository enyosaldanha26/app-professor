import { useEffect, useState } from 'react';
import { Calculator, Check, X } from 'lucide-react';
import type { PaymentDefaults, Student } from '../types';
import {
  calculateDiscountedAmount,
  computePlanPricing,
  formatCurrencyBRL,
} from '../utils/date';

interface DiscountCalculatorModalProps {
  isOpen: boolean;
  students: Student[];
  paymentDefaults: PaymentDefaults;
  initialStudentId?: string | null;
  onClose: () => void;
  onApplyToStudent: (
    studentId: string,
    baseAmount: number,
    discountPercent: number,
    finalAmount: number,
  ) => void;
}

const DISCOUNT_PRESETS = [5, 10, 15, 20, 25];

export function DiscountCalculatorModal({
  isOpen,
  students,
  paymentDefaults,
  initialStudentId = null,
  onClose,
  onApplyToStudent,
}: DiscountCalculatorModalProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [baseText, setBaseText] = useState<string>('233.33');
  const [percentText, setPercentText] = useState<string>('10');
  const [finalText, setFinalText] = useState<string>('210');

  const loadFromStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    const target = students.find((s) => s.id === studentId);
    if (!target) {
      const pricing = computePlanPricing(
        40,
        'Pacote Semestral',
        paymentDefaults,
        paymentDefaults.packageLessonCount || 20,
        '6x',
      );
      const pct = 10;
      setBaseText(String(pricing.baseAmount));
      setPercentText(String(pct));
      setFinalText(String(calculateDiscountedAmount(pricing.baseAmount, pct)));
      return;
    }

    const plan = target.billing?.plan || 'Pacote Semestral';
    const pricing = computePlanPricing(
      target.durationMinutes,
      plan,
      paymentDefaults,
      target.billing?.packageLessons,
      target.billing?.paymentCondition,
      target.billing?.installments,
    );
    const base =
      typeof target.billing?.baseAmount === 'number'
        ? target.billing.baseAmount
        : pricing.baseAmount;
    const pct = target.billing?.discountPercent ?? 0;
    const fin =
      typeof target.billing?.finalAmount === 'number'
        ? target.billing.finalAmount
        : calculateDiscountedAmount(base, pct);

    setBaseText(String(base));
    setPercentText(String(pct));
    setFinalText(String(fin));
  };

  useEffect(() => {
    if (!isOpen) return;
    loadFromStudent(initialStudentId || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialStudentId]);

  if (!isOpen) return null;

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const effectiveInstallments =
    selectedStudent?.billing?.plan === 'Pacote Semestral'
      ? selectedStudent.billing.installments ||
        (selectedStudent.billing.paymentCondition === 'À vista' ? 1 : 6)
      : !selectedStudent
        ? 6
        : 1;

  const baseNum = Math.max(0, Number(baseText.replace(',', '.')) || 0);
  const pctNum = Math.max(0, Math.min(100, Number(percentText.replace(',', '.')) || 0));
  const finalNum = Math.max(0, Number(finalText.replace(',', '.')) || 0);
  const discountGiven = Math.max(0, Math.round((baseNum - finalNum) * 100) / 100);

  const handleBaseChange = (val: string) => {
    setBaseText(val);
    const b = Math.max(0, Number(val.replace(',', '.')) || 0);
    setFinalText(String(calculateDiscountedAmount(b, pctNum)));
  };

  const handlePercentChange = (val: string) => {
    setPercentText(val);
    const p = Math.max(0, Math.min(100, Number(val.replace(',', '.')) || 0));
    setFinalText(String(calculateDiscountedAmount(baseNum, p)));
  };

  const handleFinalChange = (val: string) => {
    setFinalText(val);
    const f = Math.max(0, Number(val.replace(',', '.')) || 0);
    if (baseNum > 0) {
      const computedPct = Math.max(
        0,
        Math.min(100, Math.round(((baseNum - f) / baseNum) * 10000) / 100),
      );
      setPercentText(String(computedPct));
    }
  };

  const applyPresetBase = (duration: 30 | 40, condition: '6x' | 'À vista') => {
    const p = computePlanPricing(
      duration,
      'Pacote Semestral',
      paymentDefaults,
      paymentDefaults.packageLessonCount || 20,
      condition,
    );
    handleBaseChange(String(p.baseAmount));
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
                Calculadora de Desconto
              </h2>
              <p className="text-xs text-stone-500">
                Calcule por porcentagem ou valor final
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

          {!selectedStudent && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPresetBase(30, '6x')}
                className="px-2.5 py-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold text-stone-700 cursor-pointer"
              >
                30 min (6x)
              </button>
              <button
                type="button"
                onClick={() => applyPresetBase(40, '6x')}
                className="px-2.5 py-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold text-stone-700 cursor-pointer"
              >
                40 min (6x)
              </button>
              <button
                type="button"
                onClick={() => applyPresetBase(30, 'À vista')}
                className="px-2.5 py-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold text-stone-700 cursor-pointer"
              >
                30 min (À vista)
              </button>
              <button
                type="button"
                onClick={() => applyPresetBase(40, 'À vista')}
                className="px-2.5 py-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold text-stone-700 cursor-pointer"
              >
                40 min (À vista)
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              {effectiveInstallments > 1
                ? `Valor base da parcela (${effectiveInstallments}x) (R$)`
                : 'Valor base da cobrança (R$)'}
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={baseText}
              onChange={(e) => handleBaseChange(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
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
                  Valor final desejado (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={finalText}
                  onChange={(e) => handleFinalChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Resultado */}
          <div className="rounded-3xl bg-amber-50/90 border border-amber-200/80 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-stone-600">
              <span>Desconto aplicado</span>
              <span className="font-bold text-rose-700">
                -{formatCurrencyBRL(discountGiven)} ({pctNum}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-900">
                {effectiveInstallments > 1 ? 'Valor final por parcela' : 'Valor final'}
              </span>
              <span className="text-xl font-extrabold text-amber-800">
                {formatCurrencyBRL(finalNum)}
              </span>
            </div>
            {effectiveInstallments > 1 && (
              <>
                <div className="flex items-center justify-between text-xs text-stone-700 pt-1.5 border-t border-amber-200/70">
                  <span>Total do pacote ({effectiveInstallments}x)</span>
                  <span className="font-bold text-stone-900">
                    {formatCurrencyBRL(finalNum * effectiveInstallments)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-stone-500">
                  <span>Economia total ({effectiveInstallments}x)</span>
                  <span className="font-semibold text-stone-700">
                    {formatCurrencyBRL(discountGiven * effectiveInstallments)}
                  </span>
                </div>
              </>
            )}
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
                  onApplyToStudent(selectedStudentId, baseNum, pctNum, finalNum)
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
