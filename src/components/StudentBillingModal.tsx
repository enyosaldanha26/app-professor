import { useEffect, useState } from 'react';
import { Wallet, X } from 'lucide-react';
import type {
  FamilyRelation,
  PaymentDefaults,
  PaymentPlan,
  Student,
  StudentBilling,
} from '../types';
import {
  FAMILY_RELATIONS,
  PAYMENT_PLANS,
  calculateDiscountedAmount,
  formatCurrencyBRL,
} from '../utils/date';

interface StudentBillingModalProps {
  isOpen: boolean;
  student: Student | null;
  paymentDefaults: PaymentDefaults;
  existingGuardians: string[];
  onClose: () => void;
  onSave: (studentId: string, billing: StudentBilling) => void;
}

export function StudentBillingModal({
  isOpen,
  student,
  paymentDefaults,
  existingGuardians,
  onClose,
  onSave,
}: StudentBillingModalProps) {
  const [plan, setPlan] = useState<PaymentPlan>('Pacote Mensal');
  const [baseAmountText, setBaseAmountText] = useState<string>('220');
  const [discountText, setDiscountText] = useState<string>('0');
  const [dueDayText, setDueDayText] = useState<string>('10');
  const [guardianName, setGuardianName] = useState<string>('');
  const [familyRelation, setFamilyRelation] = useState<FamilyRelation>('Individual');

  useEffect(() => {
    if (!isOpen || !student) return;
    const currentPlan = student.billing?.plan || 'Pacote Mensal';
    const currentBase =
      typeof student.billing?.baseAmount === 'number'
        ? student.billing.baseAmount
        : paymentDefaults[currentPlan];
    setPlan(currentPlan);
    setBaseAmountText(String(currentBase));
    setDiscountText(String(student.billing?.discountPercent ?? 0));
    setDueDayText(String(student.billing?.dueDay || 10));
    setGuardianName(student.billing?.guardianName || '');
    setFamilyRelation(student.billing?.familyRelation || 'Individual');
  }, [isOpen, student, paymentDefaults]);

  if (!isOpen || !student) return null;

  const baseNum = Math.max(0, Number(baseAmountText.replace(',', '.')) || 0);
  const discountNum = Math.max(
    0,
    Math.min(100, Number(discountText.replace(',', '.')) || 0),
  );
  const finalNum = calculateDiscountedAmount(baseNum, discountNum);

  const handlePlanChange = (selected: PaymentPlan) => {
    setPlan(selected);
    setBaseAmountText(String(paymentDefaults[selected]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDueDay = Math.max(1, Math.min(31, Math.round(Number(dueDayText) || 10)));
    const nextBilling: StudentBilling = {
      plan,
      baseAmount: baseNum,
      discountPercent: discountNum,
      finalAmount: finalNum,
      dueDay: parsedDueDay,
      familyRelation,
    };
    if (guardianName.trim()) {
      nextBilling.guardianName = guardianName.trim();
    }
    onSave(student.id, nextBilling);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Plano e Cobrança
              </h2>
              <p className="text-xs text-stone-500">{student.name}</p>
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
              Plano vinculado
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_PLANS.map((item) => {
                const selected = plan === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handlePlanChange(item)}
                    className={`min-h-[44px] px-2 py-2 rounded-2xl text-xs font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Valor (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={baseAmountText}
                onChange={(e) => setBaseAmountText(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Desconto (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Vencimento
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={dueDayText}
                onChange={(e) => setDueDayText(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200/80 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-700">
              Valor final com desconto
            </span>
            <span className="text-base font-extrabold text-amber-800">
              {formatCurrencyBRL(finalNum)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nome da mãe / pai / responsável (agrupa família)
            </label>
            <input
              type="text"
              list="acorde-billing-guardians"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Ex: Fernanda Silva"
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {existingGuardians.length > 0 && (
              <datalist id="acorde-billing-guardians">
                {existingGuardians.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Vínculo familiar
            </label>
            <div className="flex flex-wrap gap-1.5">
              {FAMILY_RELATIONS.map((rel) => {
                const selected = familyRelation === rel;
                return (
                  <button
                    key={rel}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setFamilyRelation(rel)}
                    className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {rel}
                  </button>
                );
              })}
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
              className="rounded-2xl bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-semibold text-white shadow-xs cursor-pointer"
            >
              Salvar cobrança
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
