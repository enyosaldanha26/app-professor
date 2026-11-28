import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  Settings2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  FamilyRelation,
  PaymentCondition,
  PaymentDefaults,
  PaymentPlan,
  Student,
  StudentBilling,
  StudentPaymentRecord,
} from '../types';
import {
  PAYMENT_PLANS,
  calculateDiscountedAmount,
  calculatePricePerLesson,
  computePlanPricing,
  formatCurrencyBRL,
  formatDateBR,
  formatMonthLabelBR,
  getCurrentMonthKey,
  getTodayLocalISO,
  isPaymentOverdue,
  shiftMonthKey,
} from '../utils/date';
import {
  type CalculatorApplyPayload,
  DiscountCalculatorModal,
} from './DiscountCalculatorModal';
import { PaymentDefaultsModal } from './PaymentDefaultsModal';
import { PaymentPinModal } from './PaymentPinGate';
import { StudentBillingModal } from './StudentBillingModal';

interface PaymentsTabProps {
  students: Student[];
  paymentDefaults: PaymentDefaults;
  paymentPin?: string;
  onUpdateStudent: (updated: Student, immediate?: boolean) => void;
  onUpdateStudentsBatch: (updatedStudents: Student[]) => void;
  onSaveStudentBilling: (
    studentId: string,
    billing: StudentBilling,
    durationMinutes: number,
    linkedStudentId?: string,
  ) => void;
  onUpdatePaymentDefaults: (defaults: PaymentDefaults) => void;
  onUpdatePaymentPin: (pin: string) => void;
  onLockPayments: () => void;
  onSelectStudent: (studentId: string) => void;
  onNotify: (message: string) => void;
}

type StatusFilter = 'all' | 'pending' | 'overdue' | 'paid';
type PlanFilter = 'all' | PaymentPlan;

interface ResolvedStudentBilling {
  student: Student;
  hasBilling: boolean;
  plan: PaymentPlan;
  packageLessons?: number;
  paymentCondition?: PaymentCondition;
  installments: number;
  pricePerLesson: number;
  baseAmount: number;
  discountPercent: number;
  finalAmount: number;
  dueDay: number;
  guardianName: string;
  familyGroupId: string;
  familyRelation: FamilyRelation;
  isPaid: boolean;
  paidAt?: string;
  effectivePaidAmount: number;
  isOverdue: boolean;
}

interface BillingGroup {
  key: string;
  hasExplicitGuardian: boolean;
  guardianLabel: string;
  members: ResolvedStudentBilling[];
}

function getPlanBadgeClass(plan: PaymentPlan): string {
  switch (plan) {
    case 'Pacote Semestral':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'Pacote Mensal':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Aula Individual':
      return 'bg-teal-100 text-teal-800 border-teal-200';
  }
}

function formatPackageBadge(item: ResolvedStudentBilling): string | null {
  if (!item.hasBilling) return null;
  if (item.plan === 'Aula Individual') return '1 aula avulsa';
  if (item.plan === 'Pacote Mensal') {
    return item.packageLessons ? `${item.packageLessons} aulas` : '4 aulas';
  }
  const lessonsPart = item.packageLessons ? `${item.packageLessons} aulas` : 'Pacote';
  if (item.paymentCondition === 'Meses restantes') {
    return `${lessonsPart} • ${item.installments}x (restantes)`;
  }
  const cond = item.paymentCondition || (item.installments === 1 ? 'À vista' : '6x');
  return `${lessonsPart} • ${cond}`;
}

export function PaymentsTab({
  students,
  paymentDefaults,
  paymentPin,
  onUpdateStudent,
  onUpdateStudentsBatch,
  onSaveStudentBilling,
  onUpdatePaymentDefaults,
  onUpdatePaymentPin,
  onLockPayments,
  onSelectStudent,
  onNotify,
}: PaymentsTabProps) {
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [planFilter, setPlanFilter] = useState<PlanFilter>('all');

  const [isDefaultsOpen, setIsDefaultsOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [calculatorStudentId, setCalculatorStudentId] = useState<string | null | undefined>(
    undefined,
  );
  const [editingBillingStudentId, setEditingBillingStudentId] = useState<string | null>(
    null,
  );

  const currentMonthKey = getCurrentMonthKey();

  const existingGuardians = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      const g = s.billing?.guardianName?.trim();
      if (g) set.add(g);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const resolvedList = useMemo<ResolvedStudentBilling[]>(() => {
    return students
      .map((student) => {
        const hasBilling = Boolean(student.billing && student.billing.plan);
        const plan = student.billing?.plan || 'Pacote Semestral';
        const pricing = computePlanPricing(
          student.durationMinutes,
          plan,
          paymentDefaults,
          student.billing?.packageLessons,
          student.billing?.paymentCondition,
          student.billing?.installments,
        );
        const packageLessons =
          student.billing?.packageLessons || pricing.lessons;
        const installments =
          plan === 'Pacote Semestral'
            ? student.billing?.installments || pricing.installments
            : 1;
        const baseAmount = hasBilling
          ? typeof student.billing?.baseAmount === 'number'
            ? student.billing.baseAmount
            : pricing.baseAmount
          : 0;
        const discountPercent = student.billing?.discountPercent ?? 0;
        const finalAmount = hasBilling
          ? typeof student.billing?.finalAmount === 'number'
            ? student.billing.finalAmount
            : calculateDiscountedAmount(baseAmount, discountPercent)
          : 0;
        const totalPackageAfterDiscount =
          Math.round(finalAmount * installments * 100) / 100;
        const pricePerLesson = hasBilling
          ? calculatePricePerLesson(totalPackageAfterDiscount, packageLessons)
          : 0;
        const dueDay = student.billing?.dueDay || 10;
        const guardianName = (student.billing?.guardianName || '').trim();
        const familyGroupId = (student.billing?.familyGroupId || '').trim();
        const familyRelation = student.billing?.familyRelation || 'Individual';

        const record = student.paymentRecords?.[monthKey];
        const isPaid = hasBilling && record?.status === 'paid';
        const effectivePaidAmount =
          isPaid && typeof record?.amountPaid === 'number'
            ? record.amountPaid
            : finalAmount;
        const isOverdue = hasBilling && isPaymentOverdue(monthKey, dueDay, isPaid);

        return {
          student,
          hasBilling,
          plan,
          packageLessons: plan !== 'Aula Individual' ? packageLessons : 1,
          paymentCondition:
            plan === 'Pacote Semestral'
              ? student.billing?.paymentCondition || '6x'
              : undefined,
          installments,
          pricePerLesson,
          baseAmount,
          discountPercent,
          finalAmount,
          dueDay,
          guardianName,
          familyGroupId,
          familyRelation,
          isPaid,
          paidAt: record?.paidAt,
          effectivePaidAmount,
          isOverdue,
        };
      })
      .sort((a, b) => a.student.name.localeCompare(b.student.name));
  }, [students, paymentDefaults, monthKey]);

  const summary = useMemo(() => {
    let totalExpected = 0;
    let totalReceived = 0;
    let totalPending = 0;
    let overdueCount = 0;

    for (const item of resolvedList) {
      if (!item.hasBilling) continue;
      totalExpected += item.finalAmount;
      if (item.isPaid) {
        totalReceived += item.effectivePaidAmount;
      } else {
        totalPending += item.finalAmount;
        if (item.isOverdue) overdueCount += 1;
      }
    }

    const percent =
      totalExpected > 0 ? Math.min(100, Math.round((totalReceived / totalExpected) * 100)) : 0;

    return {
      totalExpected,
      totalReceived,
      totalPending,
      overdueCount,
      percent,
    };
  }, [resolvedList]);

  const filteredList = useMemo(() => {
    return resolvedList.filter((item) => {
      if (!item.hasBilling) {
        if (planFilter !== 'all') return false;
        if (statusFilter === 'paid' || statusFilter === 'overdue') return false;
        return true;
      }
      if (planFilter !== 'all' && item.plan !== planFilter) return false;
      if (statusFilter === 'paid' && !item.isPaid) return false;
      if (statusFilter === 'pending' && item.isPaid) return false;
      if (statusFilter === 'overdue' && !item.isOverdue) return false;
      return true;
    });
  }, [resolvedList, planFilter, statusFilter]);

  const groupedEntries = useMemo<BillingGroup[]>(() => {
    const n = filteredList.length;
    if (n === 0) return [];

    const parent = Array.from({ length: n }, (_, idx) => idx);
    const find = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const byFamilyId = new Map<string, number>();
    const byGuardian = new Map<string, number>();

    filteredList.forEach((item, idx) => {
      if (item.familyGroupId) {
        const first = byFamilyId.get(item.familyGroupId);
        if (first !== undefined) union(first, idx);
        else byFamilyId.set(item.familyGroupId, idx);
      }
      if (item.guardianName) {
        const key = item.guardianName.toLowerCase();
        const first = byGuardian.get(key);
        if (first !== undefined) union(first, idx);
        else byGuardian.set(key, idx);
      }
    });

    const components = new Map<number, ResolvedStudentBilling[]>();
    filteredList.forEach((item, idx) => {
      const root = find(idx);
      const bucket = components.get(root) || [];
      bucket.push(item);
      components.set(root, bucket);
    });

    return Array.from(components.values()).map((members) => {
      const firstGuardian = members.find((m) => m.guardianName)?.guardianName || '';
      if (members.length >= 2) {
        return {
          key: `fam_${members.map((m) => m.student.id).join('_')}`,
          hasExplicitGuardian: Boolean(firstGuardian),
          guardianLabel:
            firstGuardian ||
            `Família (${members.map((m) => m.student.name.split(' ')[0]).join(' & ')})`,
          members,
        };
      }
      return {
        key: `stu_${members[0].student.id}`,
        hasExplicitGuardian: Boolean(firstGuardian),
        guardianLabel: firstGuardian,
        members,
      };
    });
  }, [filteredList]);

  const editingStudent = useMemo(
    () => students.find((s) => s.id === editingBillingStudentId) || null,
    [students, editingBillingStudentId],
  );

  const toggleStudentPaid = (item: ResolvedStudentBilling) => {
    const nextRecords = { ...(item.student.paymentRecords || {}) };
    const nextRecord: StudentPaymentRecord = item.isPaid
      ? { status: 'pending' }
      : {
          status: 'paid',
          paidAt: getTodayLocalISO(),
          amountPaid: item.finalAmount,
        };
    nextRecords[monthKey] = nextRecord;

    onUpdateStudent(
      {
        ...item.student,
        paymentRecords: nextRecords,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    onNotify(
      item.isPaid
        ? `${item.student.name} marcado como pendente.`
        : `Pagamento de ${item.student.name} registrado!`,
    );
  };

  const toggleFamilyPaid = (group: BillingGroup) => {
    const allPaid = group.members.every((m) => m.isPaid);
    const today = getTodayLocalISO();
    const now = new Date().toISOString();

    const updated = group.members.map((item) => {
      const nextRecords = { ...(item.student.paymentRecords || {}) };
      nextRecords[monthKey] = allPaid
        ? { status: 'pending' }
        : { status: 'paid', paidAt: today, amountPaid: item.finalAmount };
      return {
        ...item.student,
        paymentRecords: nextRecords,
        updatedAt: now,
      };
    });

    onUpdateStudentsBatch(updated);
    onNotify(
      allPaid
        ? `${group.guardianLabel} marcado como pendente.`
        : `Pagamento de ${group.guardianLabel} registrado!`,
    );
  };

  const handleApplyCalculatorDiscount = (
    studentId: string,
    payload: CalculatorApplyPayload,
  ) => {
    const target = students.find((s) => s.id === studentId);
    if (!target) return;
    const plan = target.billing?.plan || 'Pacote Semestral';
    const nextBilling: StudentBilling = {
      ...(target.billing || {}),
      plan,
      packageLessons: payload.packageLessons,
      installments: payload.installments,
      packageTotalAmount: payload.packageTotalAmount,
      baseAmount: payload.baseAmount,
      discountPercent: payload.discountPercent,
      finalAmount: payload.finalAmount,
      dueDay: target.billing?.dueDay || 10,
      familyRelation: target.billing?.familyRelation || 'Individual',
    };
    onUpdateStudent(
      {
        ...target,
        billing: nextBilling,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setCalculatorStudentId(undefined);
    onNotify(`Desconto de ${payload.discountPercent}% aplicado em ${target.name}!`);
  };

  const copyReminder = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Lembrete copiado! Só colar no WhatsApp.');
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      onNotify('Lembrete copiado! Só colar no WhatsApp.');
    }
  };

  const buildFamilyReminder = (group: BillingGroup) => {
    const monthLabel = formatMonthLabelBR(monthKey);
    const names = group.members.map((m) => m.student.name).join(' e ');
    const total = group.members.reduce((acc, m) => acc + m.finalAmount, 0);
    const minDueDay = Math.min(...group.members.map((m) => m.dueDay));
    const greeting = group.hasExplicitGuardian ? group.guardianLabel : 'pessoal';
    return `Olá, ${greeting}! Tudo bem? Passando para lembrar do pagamento das aulas de música (${names}) referente a ${monthLabel}, no valor total de ${formatCurrencyBRL(total)}, com vencimento dia ${minDueDay}. Obrigado!`;
  };

  const buildStudentReminder = (item: ResolvedStudentBilling) => {
    const monthLabel = formatMonthLabelBR(monthKey);
    const greeting = item.guardianName ? item.guardianName : item.student.name;
    const subject = item.guardianName
      ? `das aulas de ${item.student.name}`
      : 'das suas aulas de música';
    return `Olá, ${greeting}! Tudo bem? Passando para lembrar do pagamento ${subject} (${item.plan}) referente a ${monthLabel}, no valor de ${formatCurrencyBRL(item.finalAmount)}, com vencimento dia ${item.dueDay}. Obrigado!`;
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Pagamento</h1>
          <p className="text-sm text-stone-500">
            Planos, famílias, descontos e vencimentos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDefaultsOpen(true)}
            className="min-h-[40px] rounded-2xl border border-stone-200 bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Settings2 className="w-4 h-4 text-amber-600" />
            <span>Valores padrão</span>
          </button>

          <button
            type="button"
            onClick={() => setCalculatorStudentId(null)}
            className="min-h-[40px] rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
            <span>Calculadora</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPinModalOpen(true)}
            aria-label={paymentPin ? 'Alterar senha do Pagamento' : 'Criar senha do Pagamento'}
            className="min-h-[40px] rounded-2xl border border-stone-200 bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-stone-600" />
            <span>{paymentPin ? 'Alterar senha' : 'Criar senha'}</span>
          </button>

          {paymentPin && (
            <button
              type="button"
              onClick={onLockPayments}
              aria-label="Bloquear aba de Pagamento"
              className="min-h-[40px] rounded-2xl border border-stone-200 bg-stone-900 hover:bg-stone-800 text-white px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Bloquear</span>
            </button>
          )}
        </div>
      </div>

      {/* Seletor de Mês + Resumo Financeiro */}
      <div className="bg-white rounded-3xl border border-stone-200/80 p-4 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
            aria-label="Mês anterior"
            className="w-10 h-10 rounded-2xl border border-stone-200 hover:bg-stone-50 flex items-center justify-center text-stone-700 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-center">
            <Calendar className="w-4 h-4 text-amber-600" />
            <span className="text-base font-extrabold text-stone-900">
              {formatMonthLabelBR(monthKey)}
            </span>
            {monthKey !== currentMonthKey && (
              <button
                type="button"
                onClick={() => setMonthKey(currentMonthKey)}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200 cursor-pointer"
              >
                Mês atual
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
            aria-label="Próximo mês"
            className="w-10 h-10 rounded-2xl border border-stone-200 hover:bg-stone-50 flex items-center justify-center text-stone-700 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Previsto
            </p>
            <p className="text-xs sm:text-lg font-extrabold text-stone-900 mt-0.5 whitespace-nowrap">
              {formatCurrencyBRL(summary.totalExpected)}
            </p>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Recebido
            </p>
            <p className="text-xs sm:text-lg font-extrabold text-emerald-800 mt-0.5 whitespace-nowrap">
              {formatCurrencyBRL(summary.totalReceived)}
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              A receber
            </p>
            <p className="text-xs sm:text-lg font-extrabold text-amber-900 mt-0.5 whitespace-nowrap">
              {formatCurrencyBRL(summary.totalPending)}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Progresso de recebimento ({summary.percent}%)</span>
            {summary.overdueCount > 0 && (
              <span className="font-bold text-rose-600">
                {summary.overdueCount} vencido(s)
              </span>
            )}
          </div>
          <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${summary.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filtros de Status e Plano */}
      {students.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-3.5 space-y-2 shadow-2xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', 'Todos'],
                ['pending', 'Pendentes'],
                ['overdue', 'Atrasados'],
                ['paid', 'Pagos'],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                  statusFilter === key
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setPlanFilter('all')}
              className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                planFilter === 'all'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              Todos planos
            </button>
            {PAYMENT_PLANS.map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => setPlanFilter(plan)}
                className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                  planFilter === plan
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                }`}
              >
                {plan}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lista Agrupada por Família / Irmãos ou Individual */}
      {students.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Wallet className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-stone-900">
            Nenhum aluno cadastrado ainda
          </h2>
          <p className="text-sm text-stone-500">
            Cadastre seus alunos na aba <strong>Alunos</strong> com plano e vínculo familiar para
            acompanhar vencimentos, descontos e pagamentos aqui.
          </p>
        </div>
      ) : groupedEntries.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-stone-700">
            Nenhum pagamento encontrado com esses filtros.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setPlanFilter('all');
            }}
            className="rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold px-4 py-2 cursor-pointer"
          >
            Mostrar todos
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedEntries.map((group) => {
            if (group.members.length >= 2) {
              const allPaid = group.members.every((m) => m.isPaid);
              const totalBase = group.members.reduce((acc, m) => acc + m.baseAmount, 0);
              const totalFinal = group.members.reduce((acc, m) => acc + m.finalAmount, 0);
              const totalSavings = Math.max(0, totalBase - totalFinal);
              const relations = Array.from(
                new Set(
                  group.members
                    .map((m) => m.familyRelation)
                    .filter((r) => r !== 'Individual'),
                ),
              );

              return (
                <section
                  key={group.key}
                  className={`rounded-3xl border overflow-hidden shadow-2xs ${
                    allPaid
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-white border-stone-200/90'
                  }`}
                >
                  {/* Cabeçalho da Família */}
                  <div className="p-4 bg-stone-50/90 border-b border-stone-200/70 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-100 border border-amber-200 rounded-full px-2.5 py-0.5">
                            <Users className="w-3.5 h-3.5" />
                            {group.hasExplicitGuardian ? 'Responsável' : 'Família / Irmãos'}
                          </span>
                          {relations.map((rel) => (
                            <span
                              key={rel}
                              className="inline-flex items-center rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800"
                            >
                              {rel}
                            </span>
                          ))}
                        </div>
                        <h3 className="text-base font-extrabold text-stone-900">
                          {group.guardianLabel}
                        </h3>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-extrabold text-stone-900">
                          {formatCurrencyBRL(totalFinal)}
                        </p>
                        {totalSavings > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            Economia: {formatCurrencyBRL(totalSavings)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFamilyPaid(group)}
                        className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                          allPaid
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-stone-900 text-white hover:bg-stone-800'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                        <span>{allPaid ? 'Família paga' : 'Marcar família paga'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void copyReminder(buildFamilyReminder(group))}
                        className="min-h-[36px] rounded-xl bg-white border border-stone-200 hover:bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-amber-600" />
                        <span>Copiar lembrete</span>
                      </button>
                    </div>
                  </div>

                  {/* Membros da Família */}
                  <div className="divide-y divide-stone-100">
                    {group.members.map((item) => {
                      const pkgBadge = formatPackageBadge(item);
                      return (
                        <div
                          key={item.student.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectStudent(item.student.id)}
                                className="font-bold text-sm text-stone-900 hover:text-amber-700 text-left cursor-pointer"
                              >
                                {item.student.name}
                              </button>
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${getPlanBadgeClass(item.plan)}`}
                              >
                                {item.plan}
                              </span>
                              {pkgBadge && (
                                <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                                  {pkgBadge}
                                </span>
                              )}
                              {item.isOverdue && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                  <AlertCircle className="w-3 h-3" />
                                  Atrasado
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500">
                              <span>{item.student.durationMinutes} min</span>
                              <span>•</span>
                              <span className="font-bold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-md px-1.5 py-0.5 text-[11px]">
                                {formatCurrencyBRL(item.pricePerLesson)}/aula
                              </span>
                              <span>•</span>
                              <span>Vence dia {item.dueDay}</span>
                              <span>•</span>
                              <span className="font-bold text-stone-800">
                                {formatCurrencyBRL(item.finalAmount)}
                              </span>
                              {item.installments > 1 && (
                                <span className="text-[11px] text-stone-500">
                                  (total {formatCurrencyBRL(item.finalAmount * item.installments)})
                                </span>
                              )}
                              {item.discountPercent > 0 && (
                                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-1.5 py-0.2">
                                  -{item.discountPercent}%
                                </span>
                              )}
                              {item.isPaid && item.paidAt && (
                                <span className="text-[11px] text-emerald-700 font-semibold">
                                  Pago em {formatDateBR(item.paidAt)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleStudentPaid(item)}
                              className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 border cursor-pointer ${
                                item.isPaid
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{item.isPaid ? 'Pago' : 'Pendente'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setCalculatorStudentId(item.student.id)}
                              aria-label={`Calcular desconto para ${item.student.name}`}
                              className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 hover:text-indigo-700 flex items-center justify-center cursor-pointer"
                            >
                              <Calculator className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingBillingStudentId(item.student.id)}
                              aria-label={`Editar cobrança de ${item.student.name}`}
                              className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 hover:text-amber-700 flex items-center justify-center cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            const item = group.members[0];
            if (!item.hasBilling) {
              return (
                <div
                  key={group.key}
                  className="rounded-3xl border border-dashed border-stone-300 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(item.student.id)}
                        className="font-bold text-base text-stone-900 hover:text-amber-700 text-left cursor-pointer"
                      >
                        {item.student.name}
                      </button>
                      <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                        {item.student.durationMinutes} min
                      </span>
                      <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        Sem plano configurado
                      </span>
                    </div>
                    <p className="text-xs text-stone-500">
                      Adicione o valor total do pacote e o número de aulas para calcular o valor por aula.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingBillingStudentId(item.student.id)}
                    className="min-h-[40px] rounded-2xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Configurar pacote e valor</span>
                  </button>
                </div>
              );
            }

            const pkgBadge = formatPackageBadge(item);
            return (
              <div
                key={group.key}
                className={`rounded-3xl border p-4 shadow-2xs space-y-3 ${
                  item.isPaid
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : item.isOverdue
                      ? 'bg-white border-rose-200'
                      : 'bg-white border-stone-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(item.student.id)}
                        className="font-bold text-base text-stone-900 hover:text-amber-700 text-left cursor-pointer"
                      >
                        {item.student.name}
                      </button>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getPlanBadgeClass(item.plan)}`}
                      >
                        {item.plan}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                        {item.student.durationMinutes} min
                      </span>
                      {pkgBadge && (
                        <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                          {pkgBadge}
                        </span>
                      )}
                      {item.familyRelation !== 'Individual' && (
                        <span className="inline-flex items-center rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                          {item.familyRelation}
                        </span>
                      )}
                      {item.isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          <AlertCircle className="w-3 h-3" />
                          Atrasado
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500">
                      <span className="font-bold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-md px-1.5 py-0.5 text-[11px]">
                        {formatCurrencyBRL(item.pricePerLesson)}/aula
                      </span>
                      <span>•</span>
                      <span>Vence dia {item.dueDay}</span>
                      {item.guardianName && (
                        <>
                          <span>•</span>
                          <span>Resp.: {item.guardianName}</span>
                        </>
                      )}
                      {item.installments > 1 && (
                        <>
                          <span>•</span>
                          <span>
                            Total pacote: {formatCurrencyBRL(item.finalAmount * item.installments)}
                          </span>
                        </>
                      )}
                      {item.isPaid && item.paidAt && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-700 font-semibold">
                            Pago em {formatDateBR(item.paidAt)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {item.discountPercent > 0 && (
                      <p className="text-[11px] text-stone-400 line-through">
                        {formatCurrencyBRL(item.baseAmount)}
                      </p>
                    )}
                    <p className="text-base font-extrabold text-stone-900">
                      {formatCurrencyBRL(item.finalAmount)}
                    </p>
                    {item.discountPercent > 0 && (
                      <span className="inline-flex items-center rounded-md bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        -{item.discountPercent}% desc.
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => toggleStudentPaid(item)}
                    className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 border transition cursor-pointer ${
                      item.isPaid
                        ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                        : 'bg-stone-900 text-white border-stone-900 hover:bg-stone-800'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{item.isPaid ? 'Pago' : 'Marcar pago'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyReminder(buildStudentReminder(item))}
                      className="min-h-[38px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-amber-600" />
                      <span>Lembrete</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCalculatorStudentId(item.student.id)}
                      aria-label={`Calculadora de desconto para ${item.student.name}`}
                      className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 hover:text-indigo-700 flex items-center justify-center cursor-pointer"
                    >
                      <Calculator className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingBillingStudentId(item.student.id)}
                      aria-label={`Editar cobrança de ${item.student.name}`}
                      className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 hover:text-amber-700 flex items-center justify-center cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modais do módulo Pagamento */}
      <PaymentDefaultsModal
        isOpen={isDefaultsOpen}
        defaults={paymentDefaults}
        onClose={() => setIsDefaultsOpen(false)}
        onSave={(nextDefaults) => {
          onUpdatePaymentDefaults(nextDefaults);
          setIsDefaultsOpen(false);
        }}
      />

      <DiscountCalculatorModal
        isOpen={calculatorStudentId !== undefined}
        students={students}
        paymentDefaults={paymentDefaults}
        initialStudentId={calculatorStudentId ?? null}
        onClose={() => setCalculatorStudentId(undefined)}
        onApplyToStudent={handleApplyCalculatorDiscount}
      />

      <StudentBillingModal
        isOpen={Boolean(editingStudent)}
        student={editingStudent}
        allStudents={students}
        paymentDefaults={paymentDefaults}
        existingGuardians={existingGuardians}
        onClose={() => setEditingBillingStudentId(null)}
        onSave={(studentId, billing, durationMinutes, linkedStudentId) => {
          onSaveStudentBilling(studentId, billing, durationMinutes, linkedStudentId);
          setEditingBillingStudentId(null);
        }}
      />

      <PaymentPinModal
        isOpen={isPinModalOpen}
        currentPin={paymentPin}
        onClose={() => setIsPinModalOpen(false)}
        onSavePin={onUpdatePaymentPin}
      />
    </div>
  );
}
