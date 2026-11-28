import { useEffect, useState } from 'react';
import { Users, Wallet, X } from 'lucide-react';
import type {
  FamilyRelation,
  PaymentCondition,
  PaymentDefaults,
  PaymentPlan,
  Student,
  StudentBilling,
} from '../types';
import {
  FAMILY_RELATIONS,
  PAYMENT_CONDITIONS,
  PAYMENT_PLANS,
  calculateDiscountedAmount,
  computePlanPricing,
  formatCurrencyBRL,
} from '../utils/date';

interface StudentBillingModalProps {
  isOpen: boolean;
  student: Student | null;
  allStudents: Student[];
  paymentDefaults: PaymentDefaults;
  existingGuardians: string[];
  onClose: () => void;
  onSave: (
    studentId: string,
    billing: StudentBilling,
    linkedStudentId?: string,
  ) => void;
}

export function StudentBillingModal({
  isOpen,
  student,
  allStudents,
  paymentDefaults,
  existingGuardians,
  onClose,
  onSave,
}: StudentBillingModalProps) {
  const [plan, setPlan] = useState<PaymentPlan>('Pacote Semestral');
  const [packageLessonsText, setPackageLessonsText] = useState<string>('20');
  const [paymentCondition, setPaymentCondition] = useState<PaymentCondition>('6x');
  const [remainingMonthsText, setRemainingMonthsText] = useState<string>('4');
  const [baseAmountText, setBaseAmountText] = useState<string>('220');
  const [discountText, setDiscountText] = useState<string>('0');
  const [dueDayText, setDueDayText] = useState<string>('10');
  const [guardianName, setGuardianName] = useState<string>('');
  const [familyRelation, setFamilyRelation] = useState<FamilyRelation>('Individual');
  const [linkedStudentId, setLinkedStudentId] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !student) return;
    const currentPlan = student.billing?.plan || 'Pacote Semestral';
    const currentLessons =
      student.billing?.packageLessons || paymentDefaults.packageLessonCount || 20;
    const currentCondition: PaymentCondition =
      student.billing?.paymentCondition || '6x';
    const currentRemaining =
      currentCondition === 'Meses restantes'
        ? student.billing?.installments || 4
        : 4;

    const computed = computePlanPricing(
      student.durationMinutes,
      currentPlan,
      paymentDefaults,
      currentLessons,
      currentCondition,
      currentRemaining,
    );

    const currentBase =
      typeof student.billing?.baseAmount === 'number'
        ? student.billing.baseAmount
        : computed.baseAmount;

    const linkedSibling = student.billing?.familyGroupId
      ? allStudents.find(
          (other) =>
            other.id !== student.id &&
            other.billing?.familyGroupId === student.billing?.familyGroupId,
        )
      : undefined;

    setPlan(currentPlan);
    setPackageLessonsText(String(currentLessons));
    setPaymentCondition(currentCondition);
    setRemainingMonthsText(String(currentRemaining));
    setBaseAmountText(String(currentBase));
    setDiscountText(String(student.billing?.discountPercent ?? 0));
    setDueDayText(String(student.billing?.dueDay || 10));
    setGuardianName(student.billing?.guardianName || '');
    setFamilyRelation(student.billing?.familyRelation || 'Individual');
    setLinkedStudentId(linkedSibling?.id || '');
  }, [isOpen, student, allStudents, paymentDefaults]);

  if (!isOpen || !student) return null;

  const otherStudents = allStudents.filter((s) => s.id !== student.id);
  const parsedLessons = Math.max(
    1,
    Math.round(Number(packageLessonsText) || paymentDefaults.packageLessonCount || 20),
  );
  const parsedRemaining = Math.max(
    1,
    Math.min(12, Math.round(Number(remainingMonthsText) || 4)),
  );
  const pricing = computePlanPricing(
    student.durationMinutes,
    plan,
    paymentDefaults,
    parsedLessons,
    paymentCondition,
    parsedRemaining,
  );

  const effectiveInstallments =
    plan === 'Pacote Semestral' ? pricing.installments : 1;

  const baseNum = Math.max(0, Number(baseAmountText.replace(',', '.')) || 0);
  const discountNum = Math.max(
    0,
    Math.min(100, Number(discountText.replace(',', '.')) || 0),
  );
  const finalNum = calculateDiscountedAmount(baseNum, discountNum);
  const totalWithDiscount =
    Math.round(finalNum * effectiveInstallments * 100) / 100;
  const totalBase =
    Math.round(baseNum * effectiveInstallments * 100) / 100;

  const syncBaseFromPricing = (
    nextPlan: PaymentPlan,
    nextLessons: number,
    nextCondition: PaymentCondition,
    nextRemaining: number,
  ) => {
    const p = computePlanPricing(
      student.durationMinutes,
      nextPlan,
      paymentDefaults,
      nextLessons,
      nextCondition,
      nextRemaining,
    );
    setBaseAmountText(String(p.baseAmount));
  };

  const handlePlanChange = (selected: PaymentPlan) => {
    setPlan(selected);
    syncBaseFromPricing(selected, parsedLessons, paymentCondition, parsedRemaining);
  };

  const handlePackageLessonsChange = (val: string) => {
    setPackageLessonsText(val);
    const num = Math.max(
      1,
      Math.round(Number(val) || paymentDefaults.packageLessonCount || 20),
    );
    syncBaseFromPricing(plan, num, paymentCondition, parsedRemaining);
  };

  const handleConditionChange = (cond: PaymentCondition) => {
    setPaymentCondition(cond);
    syncBaseFromPricing(plan, parsedLessons, cond, parsedRemaining);
  };

  const handleRemainingChange = (val: string) => {
    setRemainingMonthsText(val);
    const num = Math.max(1, Math.min(12, Math.round(Number(val) || 1)));
    syncBaseFromPricing(plan, parsedLessons, paymentCondition, num);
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
    if (plan === 'Pacote Semestral') {
      nextBilling.packageLessons = parsedLessons;
      nextBilling.paymentCondition = paymentCondition;
      nextBilling.installments = effectiveInstallments;
      nextBilling.packageTotalAmount = totalBase;
    }
    if (guardianName.trim()) {
      nextBilling.guardianName = guardianName.trim();
    }
    if (student.billing?.familyGroupId && !linkedStudentId) {
      // Sem vínculo selecionado ao salvar: remove groupId explícito caso queira desvincular
    } else if (student.billing?.familyGroupId) {
      nextBilling.familyGroupId = student.billing.familyGroupId;
    }
    onSave(student.id, nextBilling, linkedStudentId || undefined);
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
              <p className="text-xs text-stone-500">
                {student.name} • {student.durationMinutes} min ({formatCurrencyBRL(pricing.unitPrice)}/aula)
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

          {plan === 'Pacote Semestral' && (
            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Aulas no pacote
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={packageLessonsText}
                    onChange={(e) => handlePackageLessonsChange(e.target.value)}
                    className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-white px-3 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                {paymentCondition === 'Meses restantes' ? (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Meses restantes
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={remainingMonthsText}
                      onChange={(e) => handleRemainingChange(e.target.value)}
                      className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-white px-3 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col justify-end pb-1">
                    <span className="text-[11px] font-medium text-stone-500">
                      Total do pacote
                    </span>
                    <span className="text-sm font-bold text-stone-900">
                      {formatCurrencyBRL(totalBase)}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Forma de pagamento
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_CONDITIONS.map((cond) => {
                    const selected = paymentCondition === cond;
                    return (
                      <button
                        key={cond}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleConditionChange(cond)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          selected
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {effectiveInstallments > 1 ? 'Parcela (R$)' : 'Valor (R$)'}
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

          <div className="rounded-2xl bg-amber-50 border border-amber-200/80 px-4 py-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-700">
                {effectiveInstallments > 1
                  ? `Valor da parcela (${effectiveInstallments}x)`
                  : 'Valor final com desconto'}
              </span>
              <span className="text-base font-extrabold text-amber-800">
                {formatCurrencyBRL(finalNum)}
              </span>
            </div>
            {plan === 'Pacote Semestral' && effectiveInstallments > 1 && (
              <div className="flex items-center justify-between text-[11px] text-stone-600 pt-1 border-t border-amber-200/60">
                <span>Total do pacote ({parsedLessons} aulas)</span>
                <span className="font-bold text-stone-800">
                  {formatCurrencyBRL(totalWithDiscount)}
                </span>
              </div>
            )}
          </div>

          {otherStudents.length > 0 && (
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 mb-1">
                <Users className="w-3.5 h-3.5 text-amber-600" />
                <span>Vincular com outro aluno (irmão / família)</span>
              </label>
              <select
                value={linkedStudentId}
                onChange={(e) => setLinkedStudentId(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">Sem vínculo direto</option>
                {otherStudents.map((other) => (
                  <option key={other.id} value={other.id}>
                    {other.name}
                    {other.billing?.guardianName ? ` (Resp.: ${other.billing.guardianName})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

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
