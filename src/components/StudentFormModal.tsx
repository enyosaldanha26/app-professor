import { useEffect, useMemo, useState } from 'react';
import { Cake, Calendar, Check, UserPlus, Users, X } from 'lucide-react';
import type {
  DayOfWeek,
  FamilyRelation,
  InstrumentType,
  PaymentCondition,
  PaymentDefaults,
  PaymentPlan,
  Student,
  StudentBilling,
} from '../types';
import {
  DAYS_OF_WEEK,
  DURATION_OPTIONS,
  FAMILY_RELATIONS,
  INSTRUMENT_TYPES,
  MONTH_NAMES_PT,
  PAYMENT_CONDITIONS,
  PAYMENT_PLANS,
  calculateAgeFromBirthDate,
  calculateDiscountedAmount,
  computePlanPricing,
  formatCurrencyBRL,
  formatTimeWithTeacher,
  getCurrentMonthKey,
  getTodayLocalISO,
} from '../utils/date';

export interface StudentFormValues {
  name: string;
  birthDate: string;
  age: number | '';
  startedMonth: string;
  lessonTypes: InstrumentType[];
  dayOfWeek: DayOfWeek;
  time: string;
  durationMinutes: number;
  billing: StudentBilling;
  linkedStudentId?: string;
}

interface StudentFormModalProps {
  isOpen: boolean;
  initialStudent?: Student | null;
  otherStudents: Student[];
  paymentDefaults: PaymentDefaults;
  existingGuardians: string[];
  onClose: () => void;
  onSave: (values: StudentFormValues, existingId?: string) => void;
}

export function StudentFormModal({
  isOpen,
  initialStudent,
  otherStudents,
  paymentDefaults,
  existingGuardians,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [startMonthNum, setStartMonthNum] = useState('01');
  const [startYearNum, setStartYearNum] = useState('2026');
  const [lessonTypes, setLessonTypes] = useState<InstrumentType[]>(['Violão']);
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('Quarta-feira');
  const [time, setTime] = useState('15:30');
  const [durationMinutes, setDurationMinutes] = useState<number>(40);

  const [plan, setPlan] = useState<PaymentPlan>('Pacote Semestral');
  const [packageLessonsText, setPackageLessonsText] = useState<string>('20');
  const [paymentCondition, setPaymentCondition] = useState<PaymentCondition>('6x');
  const [remainingMonthsText, setRemainingMonthsText] = useState<string>('4');
  const [baseAmountText, setBaseAmountText] = useState<string>('');
  const [dueDayText, setDueDayText] = useState<string>('10');
  const [linkedStudentId, setLinkedStudentId] = useState<string>('');
  const [guardianName, setGuardianName] = useState<string>('');
  const [familyRelation, setFamilyRelation] = useState<FamilyRelation>('Individual');

  const [error, setError] = useState<string | null>(null);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYear + 1; y >= 2015; y--) {
      list.push(y);
    }
    return list;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const currentMonthKey = getCurrentMonthKey();
    const [curY, curM] = currentMonthKey.split('-');

    if (initialStudent) {
      setName(initialStudent.name);
      setBirthDate(initialStudent.birthDate || '');
      if (initialStudent.startedMonth && /^\d{4}-\d{2}$/.test(initialStudent.startedMonth)) {
        const [sy, sm] = initialStudent.startedMonth.split('-');
        setStartYearNum(sy);
        setStartMonthNum(sm);
      } else {
        setStartYearNum(curY);
        setStartMonthNum(curM);
      }

      setLessonTypes(
        initialStudent.lessonTypes.length > 0
          ? initialStudent.lessonTypes
          : [initialStudent.lessonType],
      );
      setDayOfWeek(initialStudent.dayOfWeek);
      setTime(initialStudent.time || '15:30');
      const dur = initialStudent.durationMinutes === 30 ? 30 : 40;
      setDurationMinutes(dur);

      const currentPlan = initialStudent.billing?.plan || 'Pacote Semestral';
      const lessonsCount =
        initialStudent.billing?.packageLessons || paymentDefaults.packageLessonCount || 20;
      const cond = initialStudent.billing?.paymentCondition || '6x';
      const instCount = initialStudent.billing?.installments || 4;
      const computed = computePlanPricing(
        dur,
        currentPlan,
        paymentDefaults,
        lessonsCount,
        cond,
        instCount,
      );

      setPlan(currentPlan);
      setPackageLessonsText(String(lessonsCount));
      setPaymentCondition(cond);
      setRemainingMonthsText(String(instCount));
      setBaseAmountText(
        String(
          typeof initialStudent.billing?.baseAmount === 'number'
            ? initialStudent.billing.baseAmount
            : computed.baseAmount,
        ),
      );
      setDueDayText(String(initialStudent.billing?.dueDay || 10));

      const existingGroupId = initialStudent.billing?.familyGroupId;
      const matchedSibling = existingGroupId
        ? otherStudents.find((s) => s.billing?.familyGroupId === existingGroupId)
        : undefined;
      setLinkedStudentId(matchedSibling?.id || '');
      setGuardianName(initialStudent.billing?.guardianName || '');
      setFamilyRelation(initialStudent.billing?.familyRelation || 'Individual');
    } else {
      setName('');
      setBirthDate('');
      setStartYearNum(curY);
      setStartMonthNum(curM);
      setLessonTypes(['Violão']);
      setDayOfWeek('Quarta-feira');
      setTime('15:30');
      setDurationMinutes(40);

      const defaultPlan: PaymentPlan = 'Pacote Semestral';
      const defaultLessons = paymentDefaults.packageLessonCount || 20;
      const computed = computePlanPricing(
        40,
        defaultPlan,
        paymentDefaults,
        defaultLessons,
        '6x',
        4,
      );
      setPlan(defaultPlan);
      setPackageLessonsText(String(defaultLessons));
      setPaymentCondition('6x');
      setRemainingMonthsText('4');
      setBaseAmountText(String(computed.baseAmount));
      setDueDayText('10');
      setLinkedStudentId('');
      setGuardianName('');
      setFamilyRelation('Individual');
    }
    setError(null);
  }, [isOpen, initialStudent, otherStudents, paymentDefaults]);

  if (!isOpen) return null;

  const startedMonthISO = `${startYearNum}-${startMonthNum}`;
  const liveAge = calculateAgeFromBirthDate(birthDate);
  const displayAgePreview =
    liveAge !== '' ? liveAge : initialStudent?.age ?? '';
  const tenurePreview = formatTimeWithTeacher(startedMonthISO);

  const parsedLessons = Math.max(
    1,
    Math.round(Number(packageLessonsText) || paymentDefaults.packageLessonCount || 20),
  );
  const parsedRemaining = Math.max(
    1,
    Math.min(12, Math.round(Number(remainingMonthsText) || 4)),
  );
  const livePricing = computePlanPricing(
    durationMinutes,
    plan,
    paymentDefaults,
    parsedLessons,
    paymentCondition,
    parsedRemaining,
  );

  const recalculateBase = (
    nextDur: number,
    nextPlan: PaymentPlan,
    nextLessons: number,
    nextCond: PaymentCondition,
    nextRem: number,
  ) => {
    const calc = computePlanPricing(
      nextDur,
      nextPlan,
      paymentDefaults,
      nextLessons,
      nextCond,
      nextRem,
    );
    setBaseAmountText(String(calc.baseAmount));
  };

  const toggleLessonType = (type: InstrumentType) => {
    setError(null);
    setLessonTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    );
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
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Informe o nome do aluno.');
      return;
    }
    if (lessonTypes.length === 0) {
      setError('Selecione pelo menos um tipo de aula.');
      return;
    }

    const computedAge = calculateAgeFromBirthDate(birthDate);
    const finalAge: number | '' =
      computedAge !== ''
        ? computedAge
        : initialStudent && typeof initialStudent.age === 'number'
          ? initialStudent.age
          : '';

    const parsedBase = Math.max(0, Number(baseAmountText.replace(',', '.')) || 0);
    const existingDiscount = initialStudent?.billing?.discountPercent || 0;
    const parsedDueDay = Math.max(1, Math.min(31, Math.round(Number(dueDayText) || 10)));

    const billing: StudentBilling = {
      plan,
      packageLessons: livePricing.lessons,
      paymentCondition: plan === 'Pacote Semestral' ? paymentCondition : 'À vista',
      installments: livePricing.installments,
      packageTotalAmount: livePricing.packageTotalAmount,
      baseAmount: parsedBase,
      discountPercent: existingDiscount,
      finalAmount: calculateDiscountedAmount(parsedBase, existingDiscount),
      dueDay: parsedDueDay,
      familyRelation,
    };
    if (guardianName.trim()) {
      billing.guardianName = guardianName.trim();
    }
    if (initialStudent?.billing?.familyGroupId && linkedStudentId) {
      billing.familyGroupId = initialStudent.billing.familyGroupId;
    }

    onSave(
      {
        name: name.trim(),
        birthDate,
        age: finalAge,
        startedMonth: startedMonthISO,
        lessonTypes,
        dayOfWeek,
        time: time || '15:00',
        durationMinutes,
        billing,
        linkedStudentId,
      },
      initialStudent?.id,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              {initialStudent ? 'Editar Dados do Aluno' : 'Novo Aluno'}
            </h2>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Nome do Aluno *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="Ex: Lucas Almeida"
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                autoFocus
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-stone-700">
                  Data de nascimento
                </label>
                {displayAgePreview !== '' && (
                  <span className="text-[11px] font-bold text-amber-700 inline-flex items-center gap-1">
                    <Cake className="w-3 h-3" />
                    {displayAgePreview} {displayAgePreview === 1 ? 'ano' : 'anos'}
                  </span>
                )}
              </div>
              <input
                type="date"
                max={getTodayLocalISO()}
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Mês e Ano de Início */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>Início das aulas comigo</span>
              </label>
              {tenurePreview && (
                <span className="text-[11px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full">
                  {tenurePreview}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={startMonthNum}
                aria-label="Mês de início"
                onChange={(e) => setStartMonthNum(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {MONTH_NAMES_PT.map((mName, idx) => {
                  const val = String(idx + 1).padStart(2, '0');
                  return (
                    <option key={val} value={val}>
                      {mName}
                    </option>
                  );
                })}
              </select>
              <select
                value={startYearNum}
                aria-label="Ano de início"
                onChange={(e) => setStartYearNum(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tipo da aula */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-stone-700">
                Tipo da aula *
              </label>
              <span className="text-[11px] text-stone-500">
                Você pode marcar mais de uma opção
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {INSTRUMENT_TYPES.map((type) => {
                const selected = lessonTypes.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleLessonType(type)}
                    className={`min-h-[46px] px-2 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold border transition inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      selected
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.8} />}
                    <span>{type}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dia e Horário */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Dia da aula
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {DAYS_OF_WEEK.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Horário
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Duração */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">
              Duração da aula
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DURATION_OPTIONS.map((mins) => {
                const selected = durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(mins);
                      recalculateBase(
                        mins,
                        plan,
                        parsedLessons,
                        paymentCondition,
                        parsedRemaining,
                      );
                    }}
                    className={`min-h-[44px] rounded-2xl text-sm font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {mins} min ({formatCurrencyBRL(mins === 30 ? paymentDefaults.lesson30Min : paymentDefaults.lesson40Min)})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Plano, Parcelamento e Família */}
          <div className="rounded-3xl bg-stone-50/90 border border-stone-200/80 p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-600" />
              <p className="text-xs font-bold text-stone-800">
                Plano e Família (Pagamento)
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Plano da aula
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {PAYMENT_PLANS.map((item) => {
                  const selected = plan === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setPlan(item);
                        recalculateBase(
                          durationMinutes,
                          item,
                          parsedLessons,
                          paymentCondition,
                          parsedRemaining,
                        );
                      }}
                      className={`min-h-[42px] px-2 py-1.5 rounded-2xl text-[11px] sm:text-xs font-semibold border transition text-center cursor-pointer ${
                        selected
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            {plan === 'Pacote Semestral' && (
              <div className="rounded-2xl bg-white border border-amber-200/80 p-3 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Aulas no pacote
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={packageLessonsText}
                      onChange={(e) => {
                        setPackageLessonsText(e.target.value);
                        const nextLessons = Math.max(1, Math.round(Number(e.target.value) || 20));
                        recalculateBase(
                          durationMinutes,
                          plan,
                          nextLessons,
                          paymentCondition,
                          parsedRemaining,
                        );
                      }}
                      className="w-full min-h-[40px] rounded-xl border border-stone-200 px-3 py-1.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <div className="rounded-xl bg-amber-50 px-3 py-2">
                      <p className="text-[10px] font-semibold text-amber-800">Total do pacote</p>
                      <p className="text-sm font-extrabold text-amber-900">
                        {formatCurrencyBRL(livePricing.packageTotalAmount)}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1.5">
                    Forma de pagamento
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PAYMENT_CONDITIONS.map((cond) => {
                      const selected = paymentCondition === cond;
                      return (
                        <button
                          key={cond}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setPaymentCondition(cond);
                            recalculateBase(
                              durationMinutes,
                              plan,
                              parsedLessons,
                              cond,
                              parsedRemaining,
                            );
                          }}
                          className={`min-h-[38px] px-2 py-1 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                            selected
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {cond}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {paymentCondition === 'Meses restantes' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Quantidade de meses restantes
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={remainingMonthsText}
                      onChange={(e) => {
                        setRemainingMonthsText(e.target.value);
                        const nextRem = Math.max(
                          1,
                          Math.min(12, Math.round(Number(e.target.value) || 4)),
                        );
                        recalculateBase(
                          durationMinutes,
                          plan,
                          parsedLessons,
                          paymentCondition,
                          nextRem,
                        );
                      }}
                      className="w-full min-h-[40px] rounded-xl border border-stone-200 px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {livePricing.installments > 1
                    ? `Valor da parcela (${livePricing.installments}x) R$`
                    : 'Valor (R$)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={baseAmountText}
                  onChange={(e) => setBaseAmountText(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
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
                  placeholder="10"
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {otherStudents.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Vincular com outro aluno (irmão / família)
                </label>
                <select
                  value={linkedStudentId}
                  onChange={(e) => handleLinkStudentChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="">Sem vínculo com outro aluno</option>
                  {otherStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.billing?.guardianName ? ` (Resp.: ${s.billing.guardianName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da mãe / pai / responsável (opcional)
              </label>
              <input
                type="text"
                list="acorde-guardians-list"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Ex: Fernanda Silva"
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              {existingGuardians.length > 0 && (
                <datalist id="acorde-guardians-list">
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
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {rel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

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
              {initialStudent ? 'Salvar alterações' : 'Adicionar aluno'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
