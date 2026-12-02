import { useEffect, useState } from 'react';
import { Clock, Users, Wallet, X } from 'lucide-react';
import type {
  FamilyRelation,
  PaymentCondition,
  PaymentDefaults,
  PaymentPlan,
  Student,
  StudentBilling,
} from '../types';
import {
  DURATION_OPTIONS,
  FAMILY_RELATIONS,
  PAYMENT_CONDITIONS,
  PAYMENT_PLANS,
  calculateDiscountedAmount,
  calculatePricePerLesson,
  computePlanPricing,
  formatCurrencyBRL,
  getCurrentMonthKey,
  getRemainingMonthsInSemester,
  getSemesterInfo,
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
    durationMinutes: number,
    linkedStudentId?: string,
  ) => void;
}

type EditedPricingField = 'total' | 'installment' | 'unit';

function parseNumInput(text: string): number {
  const n = Number(text.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function formatEditableNumber(value: number): string {
  const rounded = Math.round((Number.isFinite(value) ? Math.max(0, value) : 0) * 100) / 100;
  return String(rounded);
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
  const [durationMinutes, setDurationMinutes] = useState<number>(40);
  const [packageTotalText, setPackageTotalText] = useState<string>('1400');
  const [installmentText, setInstallmentText] = useState<string>('233.33');
  const [unitPriceText, setUnitPriceText] = useState<string>('70');
  const [lastEditedField, setLastEditedField] = useState<EditedPricingField>('total');
  const [packageLessonsText, setPackageLessonsText] = useState<string>('20');
  const [paymentCondition, setPaymentCondition] = useState<PaymentCondition>('6x');
  const [remainingMonthsText, setRemainingMonthsText] = useState<string>('4');
  const [discountText, setDiscountText] = useState<string>('0');
  const [siblingAutoApplied, setSiblingAutoApplied] = useState(false);
  const [dueDayText, setDueDayText] = useState<string>('10');
  const [guardianName, setGuardianName] = useState<string>('');
  const [familyRelation, setFamilyRelation] = useState<FamilyRelation>('Individual');
  const [linkedStudentId, setLinkedStudentId] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !student) return;
    const dur = student.durationMinutes === 30 ? 30 : 40;
    const currentPlan = student.billing?.plan || 'Pacote Semestral';
    const defaultLessons =
      currentPlan === 'Pacote Semestral'
        ? paymentDefaults.packageLessonCount || 20
        : currentPlan === 'Pacote Mensal'
          ? 4
          : 1;
    const currentLessons = student.billing?.packageLessons || defaultLessons;
    const currentCondition: PaymentCondition =
      student.billing?.paymentCondition ||
      (currentPlan === 'Pacote Semestral' ? '6x' : 'À vista');
    const currentRemaining =
      currentCondition === 'Meses restantes'
        ? student.billing?.installments || 4
        : 4;
    const currentInstallments =
      currentPlan === 'Pacote Semestral'
        ? currentCondition === 'À vista'
          ? 1
          : currentCondition === 'Meses restantes'
            ? currentRemaining
            : 6
        : 1;

    const computed = computePlanPricing(
      dur,
      currentPlan,
      paymentDefaults,
      currentLessons,
      currentCondition,
      currentRemaining,
    );

    let initialPackageTotal = computed.packageTotalAmount;
    if (typeof student.billing?.packageTotalAmount === 'number') {
      initialPackageTotal = student.billing.packageTotalAmount;
    } else if (typeof student.billing?.baseAmount === 'number') {
      const legacyInst =
        currentPlan === 'Pacote Semestral'
          ? student.billing?.installments || (currentCondition === 'À vista' ? 1 : 6)
          : 1;
      initialPackageTotal =
        Math.round(student.billing.baseAmount * legacyInst * 100) / 100;
    }

    const linkedSibling = student.billing?.familyGroupId
      ? allStudents.find(
          (other) =>
            other.id !== student.id &&
            other.billing?.familyGroupId === student.billing?.familyGroupId,
        )
      : undefined;

    const effectiveInitLessons = currentPlan === 'Aula Individual' ? 1 : currentLessons;
    setPlan(currentPlan);
    setDurationMinutes(dur);
    setPackageTotalText(formatEditableNumber(initialPackageTotal));
    setInstallmentText(formatEditableNumber(initialPackageTotal / currentInstallments));
    setUnitPriceText(
      formatEditableNumber(calculatePricePerLesson(initialPackageTotal, effectiveInitLessons)),
    );
    setLastEditedField('total');
    setPackageLessonsText(String(currentLessons));
    setPaymentCondition(currentCondition);
    setRemainingMonthsText(String(currentRemaining));
    setDiscountText(String(student.billing?.discountPercent ?? 0));
    setSiblingAutoApplied(false);
    setDueDayText(String(student.billing?.dueDay || 10));
    setGuardianName(student.billing?.guardianName || '');
    setFamilyRelation(student.billing?.familyRelation || 'Individual');
    setLinkedStudentId(linkedSibling?.id || '');
  }, [isOpen, student, allStudents, paymentDefaults]);

  if (!isOpen || !student) return null;

  const otherStudents = allStudents.filter((s) => s.id !== student.id);

  const effectiveLessons =
    plan === 'Aula Individual'
      ? 1
      : Math.max(1, Math.min(100, Math.round(Number(packageLessonsText) || 1)));
  const packageTotalNum = Math.round(parseNumInput(packageTotalText) * 100) / 100;
  const discountNum = Math.max(
    0,
    Math.min(100, parseNumInput(discountText)),
  );
  const parsedRemaining = Math.max(
    1,
    Math.min(12, Math.round(Number(remainingMonthsText) || 4)),
  );
  const effectiveInstallments =
    plan === 'Pacote Semestral'
      ? paymentCondition === 'À vista'
        ? 1
        : paymentCondition === 'Meses restantes'
          ? parsedRemaining
          : 6
      : 1;

  const unitPriceBase = calculatePricePerLesson(packageTotalNum, effectiveLessons);
  const finalPackageTotal = calculateDiscountedAmount(packageTotalNum, discountNum);
  const unitPriceFinal = calculatePricePerLesson(finalPackageTotal, effectiveLessons);
  const baseInstallmentAmount =
    Math.round((packageTotalNum / effectiveInstallments) * 100) / 100;
  const finalInstallmentAmount =
    Math.round((finalPackageTotal / effectiveInstallments) * 100) / 100;

  const syncAllFromTotal = (
    rawTotal: number,
    lessons: number,
    inst: number,
    preserveField: EditedPricingField,
  ) => {
    const cleanTotal = Math.round(Math.max(0, rawTotal) * 100) / 100;
    if (preserveField !== 'total') {
      setPackageTotalText(formatEditableNumber(cleanTotal));
    }
    if (preserveField !== 'installment') {
      setInstallmentText(formatEditableNumber(cleanTotal / Math.max(1, inst)));
    }
    if (preserveField !== 'unit') {
      setUnitPriceText(
        formatEditableNumber(calculatePricePerLesson(cleanTotal, Math.max(1, lessons))),
      );
    }
  };

  const handlePackageTotalChange = (val: string) => {
    setPackageTotalText(val);
    setLastEditedField('total');
    syncAllFromTotal(
      parseNumInput(val),
      effectiveLessons,
      effectiveInstallments,
      'total',
    );
  };

  const handleInstallmentChange = (val: string) => {
    setInstallmentText(val);
    setLastEditedField('installment');
    const nextInstVal = parseNumInput(val);
    const computedTotal =
      Math.round(nextInstVal * effectiveInstallments * 100) / 100;
    syncAllFromTotal(
      computedTotal,
      effectiveLessons,
      effectiveInstallments,
      'installment',
    );
  };

  const handleUnitPriceChange = (val: string) => {
    setUnitPriceText(val);
    setLastEditedField('unit');
    const nextUnit = parseNumInput(val);
    const computedTotal = Math.round(nextUnit * effectiveLessons * 100) / 100;
    syncAllFromTotal(
      computedTotal,
      effectiveLessons,
      effectiveInstallments,
      'unit',
    );
  };

  const handleLessonsChange = (val: string) => {
    setPackageLessonsText(val);
    const nextLessons =
      plan === 'Aula Individual'
        ? 1
        : Math.max(1, Math.min(100, Math.round(Number(val) || 1)));
    if (lastEditedField === 'unit') {
      const currentUnit = parseNumInput(unitPriceText);
      const nextTotal = Math.round(currentUnit * nextLessons * 100) / 100;
      setPackageTotalText(formatEditableNumber(nextTotal));
      setInstallmentText(formatEditableNumber(nextTotal / effectiveInstallments));
    } else {
      setUnitPriceText(
        formatEditableNumber(calculatePricePerLesson(packageTotalNum, nextLessons)),
      );
    }
  };

  const handleConditionChange = (cond: PaymentCondition) => {
    setPaymentCondition(cond);
    const nextInst =
      cond === 'À vista' ? 1 : cond === 'Meses restantes' ? parsedRemaining : 6;
    setInstallmentText(formatEditableNumber(packageTotalNum / nextInst));
  };

  const handleRemainingMonthsChange = (val: string) => {
    setRemainingMonthsText(val);
    if (paymentCondition === 'Meses restantes') {
      const nextRem = Math.max(1, Math.min(12, Math.round(Number(val) || 4)));
      setInstallmentText(formatEditableNumber(packageTotalNum / nextRem));
    }
  };

  const applyDefaults = (
    nextDur: number,
    nextPlan: PaymentPlan,
    nextLessons?: number,
    nextCond?: PaymentCondition,
  ) => {
    const lessonsToUse =
      typeof nextLessons === 'number'
        ? nextLessons
        : nextPlan === 'Pacote Semestral'
          ? paymentDefaults.packageLessonCount || 20
          : nextPlan === 'Pacote Mensal'
            ? 4
            : 1;
    const condToUse = nextCond ?? paymentCondition;
    const p = computePlanPricing(
      nextDur,
      nextPlan,
      paymentDefaults,
      lessonsToUse,
      condToUse,
      parsedRemaining,
    );
    const nextInst = nextPlan === 'Pacote Semestral' ? p.installments : 1;
    setPackageLessonsText(String(p.lessons));
    setPackageTotalText(formatEditableNumber(p.packageTotalAmount));
    setInstallmentText(formatEditableNumber(p.packageTotalAmount / nextInst));
    setUnitPriceText(
      formatEditableNumber(
        calculatePricePerLesson(
          p.packageTotalAmount,
          nextPlan === 'Aula Individual' ? 1 : p.lessons,
        ),
      ),
    );
    setLastEditedField('total');
  };

  const handlePlanChange = (selected: PaymentPlan) => {
    setPlan(selected);
    const nextCond: PaymentCondition =
      selected === 'Pacote Semestral' ? paymentCondition : 'À vista';
    if (selected === 'Pacote Semestral') {
      setPaymentCondition(nextCond);
    }
    applyDefaults(durationMinutes, selected, undefined, nextCond);
  };

  const handleDurationChange = (mins: number) => {
    setDurationMinutes(mins);
    applyDefaults(mins, plan, effectiveLessons, paymentCondition);
  };

  const handleLinkStudentChange = (targetId: string) => {
    setLinkedStudentId(targetId);
    if (!targetId) return;
    const sibling = otherStudents.find((s) => s.id === targetId);
    if (!sibling) return;
    if (!guardianName.trim() && sibling.billing?.guardianName) {
      setGuardianName(sibling.billing.guardianName);
    }
    if (familyRelation === 'Individual') {
      setFamilyRelation('Irmãos');
    }
    const defaultSiblingDiscount = paymentDefaults.siblingDiscountPercent || 0;
    if (defaultSiblingDiscount > 0 && parseNumInput(discountText) === 0) {
      setDiscountText(String(defaultSiblingDiscount));
      setSiblingAutoApplied(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDueDay = Math.max(1, Math.min(31, Math.round(Number(dueDayText) || 10)));
    const nextBilling: StudentBilling = {
      plan,
      packageLessons: effectiveLessons,
      paymentCondition: plan === 'Pacote Semestral' ? paymentCondition : 'À vista',
      installments: effectiveInstallments,
      packageTotalAmount: Math.round(packageTotalNum * 100) / 100,
      baseAmount: baseInstallmentAmount,
      discountPercent: discountNum,
      finalAmount: finalInstallmentAmount,
      dueDay: parsedDueDay,
      familyRelation,
    };
    if (guardianName.trim()) {
      nextBilling.guardianName = guardianName.trim();
    }
    if (student.billing?.familyGroupId && linkedStudentId) {
      nextBilling.familyGroupId = student.billing.familyGroupId;
    }
    onSave(student.id, nextBilling, durationMinutes, linkedStudentId || undefined);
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
                Pacote e Cobrança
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
          {/* Plano */}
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

          {/* Tempo de duração */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 mb-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Tempo de duração da aula</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DURATION_OPTIONS.map((mins) => {
                const selected = durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleDurationChange(mins)}
                    className={`min-h-[42px] rounded-2xl text-sm font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aulas no pacote + Parcela + Total + Valor/aula (autocompletar) */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5 space-y-3">
            {plan !== 'Aula Individual' && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {plan === 'Pacote Semestral'
                    ? 'Aulas no pacote (ex.: 20 aulas/semestre)'
                    : 'Número de aulas no pacote'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={packageLessonsText}
                  onChange={(e) => handleLessonsChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            )}

            {plan === 'Pacote Semestral' && (
              <div className="space-y-2.5">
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

                {paymentCondition === 'Meses restantes' && (() => {
                  const curMonth = getCurrentMonthKey();
                  const currentSem = getSemesterInfo(curMonth);
                  const suggestedRemaining = getRemainingMonthsInSemester(curMonth);
                  return (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-stone-700">
                        Quantidade de meses restantes
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={remainingMonthsText}
                        onChange={(e) => handleRemainingMonthsChange(e.target.value)}
                        className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-white px-3 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-stone-500">
                        <span>Semestre atual ({currentSem.shortLabel})</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleRemainingMonthsChange(String(suggestedRemaining))
                          }
                          className="font-bold text-amber-700 hover:text-amber-800 underline cursor-pointer"
                        >
                          Usar {suggestedRemaining}{' '}
                          {suggestedRemaining === 1 ? 'mês restante' : 'meses restantes'}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {plan === 'Aula Individual' ? (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Valor por aula (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={unitPriceText}
                  onChange={(e) => handleUnitPriceChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-stone-200/70">
                <p className="text-[11px] font-medium text-stone-500">
                  Preencha a parcela, o pacote ou o valor por aula — os outros se completam sozinhos:
                </p>

                <div
                  className={`grid gap-2.5 ${
                    effectiveInstallments > 1 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {effectiveInstallments > 1 && (
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Valor da parcela ({effectiveInstallments}x) (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={installmentText}
                        onChange={(e) => handleInstallmentChange(e.target.value)}
                        className="w-full min-h-[44px] rounded-2xl border border-indigo-200 bg-white px-3 py-2 text-base sm:text-sm font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Valor total do pacote (R$)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={packageTotalText}
                      onChange={(e) => handlePackageTotalChange(e.target.value)}
                      className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Valor por aula ({effectiveLessons} aulas) (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={unitPriceText}
                    onChange={(e) => handleUnitPriceChange(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl border border-amber-200 bg-white px-3.5 py-2 text-base sm:text-sm font-bold text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="block text-xs font-semibold text-stone-700">
                  Desconto (%)
                </label>
                {siblingAutoApplied ? (
                  <span className="text-[10px] font-bold text-emerald-700">
                    Irmãos auto
                  </span>
                ) : (
                  (linkedStudentId || familyRelation === 'Irmãos') &&
                  (paymentDefaults.siblingDiscountPercent || 0) > 0 &&
                  discountNum === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountText(
                          String(paymentDefaults.siblingDiscountPercent || 0),
                        );
                        setSiblingAutoApplied(true);
                      }}
                      className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      Aplicar {paymentDefaults.siblingDiscountPercent}%
                    </button>
                  )
                )}
              </div>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={discountText}
                onChange={(e) => {
                  setDiscountText(e.target.value);
                  setSiblingAutoApplied(false);
                }}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Dia do vencimento
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={dueDayText}
                onChange={(e) => setDueDayText(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Resultado automático: Valor por aula + Dividido + Total */}
          <div className="rounded-3xl bg-amber-50 border border-amber-200/90 p-3.5 sm:p-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/85 border border-amber-200/70 p-2.5 min-w-0">
                <p className="text-[11px] font-bold text-stone-600">Valor por aula</p>
                {discountNum > 0 && (
                  <p className="text-[11px] text-stone-400 line-through">
                    {formatCurrencyBRL(unitPriceBase)}
                  </p>
                )}
                <p className="text-sm sm:text-base font-extrabold text-amber-900">
                  {formatCurrencyBRL(unitPriceFinal)}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {durationMinutes} min • {effectiveLessons}{' '}
                  {effectiveLessons === 1 ? 'aula' : 'aulas'}
                </p>
              </div>

              <div className="rounded-2xl bg-white/85 border border-indigo-200/70 p-2.5 min-w-0">
                <p className="text-[11px] font-bold text-stone-600">
                  {effectiveInstallments > 1
                    ? `Dividido (${effectiveInstallments}x)`
                    : 'Valor da cobrança'}
                </p>
                {discountNum > 0 && (
                  <p className="text-[11px] text-stone-400 line-through">
                    {effectiveInstallments > 1
                      ? `${effectiveInstallments}x de ${formatCurrencyBRL(baseInstallmentAmount)}`
                      : formatCurrencyBRL(baseInstallmentAmount)}
                  </p>
                )}
                <p className="text-sm sm:text-base font-extrabold text-indigo-900">
                  {effectiveInstallments > 1
                    ? `${effectiveInstallments}x de ${formatCurrencyBRL(finalInstallmentAmount)}`
                    : formatCurrencyBRL(finalInstallmentAmount)}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {effectiveInstallments > 1
                    ? 'Parcela mensal'
                    : plan === 'Aula Individual'
                      ? 'Por aula'
                      : 'Pagamento único'}
                </p>
              </div>
            </div>

            {effectiveInstallments > 1 && (
              <div className="pt-2 border-t border-amber-200/70 flex items-center justify-between text-xs text-stone-700">
                <span>Total do pacote</span>
                <span className="font-extrabold text-stone-900">
                  {formatCurrencyBRL(finalPackageTotal)}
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
                onChange={(e) => handleLinkStudentChange(e.target.value)}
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
                    onClick={() => {
                      setFamilyRelation(rel);
                      const defaultSiblingDiscount =
                        paymentDefaults.siblingDiscountPercent || 0;
                      if (
                        rel === 'Irmãos' &&
                        defaultSiblingDiscount > 0 &&
                        parseNumInput(discountText) === 0
                      ) {
                        setDiscountText(String(defaultSiblingDiscount));
                        setSiblingAutoApplied(true);
                      }
                    }}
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
