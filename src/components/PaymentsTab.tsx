import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  MessageCircle,
  Settings2,
  SlidersHorizontal,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  FamilyRelation,
  LessonRecord,
  PaymentCondition,
  PaymentDefaults,
  PaymentMethod,
  PaymentPlan,
  Student,
  StudentBilling,
  StudentPaymentRecord,
} from '../types';
import {
  PAYMENT_PLANS,
  PLAN_SHORT_LABELS,
  buildWhatsAppUrl,
  calculateDiscountedAmount,
  calculatePricePerLesson,
  computePlanPricing,
  formatCurrencyBRL,
  formatDateBR,
  formatMonthLabelBR,
  formatShortMonthPT,
  getCurrentMonthKey,
  getPackageLessonProgress,
  getSemesterInfo,
  getTodayLocalISO,
  isLessonPresent,
  isPaymentOverdue,
} from '../utils/date';
import {
  type CalculatorApplyPayload,
  DiscountCalculatorModal,
} from './DiscountCalculatorModal';
import { PaymentDefaultsModal } from './PaymentDefaultsModal';
import { PaymentPinModal } from './PaymentPinGate';
import { FamilyPaymentModal, PaymentRecordModal } from './PaymentRecordModal';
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
  packageFinalTotal: number;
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
  paymentMethod?: PaymentMethod;
  note?: string;
  effectivePaidAmount: number;
  isOverdue: boolean;
  monthLessons: LessonRecord[];
  monthExpectedAmount: number;
  monthReceivedAmount: number;
  monthPendingAmount: number;
}

interface BillingGroup {
  key: string;
  hasExplicitGuardian: boolean;
  guardianLabel: string;
  members: ResolvedStudentBilling[];
}

interface FamilyMonthSnapshot {
  monthKey: string;
  configuredCount: number;
  applicableCount: number;
  paidCount: number;
  allPaid: boolean;
  anyPaid: boolean;
  anyOverdue: boolean;
  allMuted: boolean;
  allIndividual: boolean;
  isAllCashSemester: boolean;
  expectedTotal: number;
  actualPaidTotal: number;
  minDueDay: number | null;
  latestPaidAt?: string;
  latestPaymentMethod?: PaymentMethod;
  latestNote?: string;
}

const FAMILY_COMBINED_NOTE = 'Pago junto na família';

function getShortPlanLabel(plan: PaymentPlan): string {
  return PLAN_SHORT_LABELS.find((p) => p.value === plan)?.label || plan;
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
  const [showPlanFilter, setShowPlanFilter] = useState(false);
  const [showSemesterChart, setShowSemesterChart] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [quickPriceStudentId, setQuickPriceStudentId] = useState<string | null>(
    null,
  );
  const [quickPriceText, setQuickPriceText] = useState<string>('');

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [isDefaultsOpen, setIsDefaultsOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [calculatorStudentId, setCalculatorStudentId] = useState<string | null | undefined>(
    undefined,
  );
  const [editingBillingStudentId, setEditingBillingStudentId] = useState<string | null>(
    null,
  );
  const [editingRecordTarget, setEditingRecordTarget] = useState<{
    studentId: string;
    monthKey: string;
  } | null>(null);
  const [editingLessonTarget, setEditingLessonTarget] = useState<{
    studentId: string;
    lessonId: string;
  } | null>(null);
  const [editingFamilyTarget, setEditingFamilyTarget] = useState<{
    groupKey: string;
    monthKey: string;
  } | null>(null);

  const currentMonthKey = getCurrentMonthKey();
  const semesterInfo = useMemo(() => getSemesterInfo(monthKey), [monthKey]);

  const existingGuardians = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      const g = s.billing?.guardianName?.trim();
      if (g) set.add(g);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const resolvedList = useMemo<ResolvedStudentBilling[]>(() => {
    const todayISO = getTodayLocalISO();
    return students
      .map((student) => {
        const hasBilling = Boolean(
          student.billing &&
            student.billing.plan &&
            (typeof student.billing.finalAmount === 'number' ||
              typeof student.billing.baseAmount === 'number' ||
              typeof student.billing.packageTotalAmount === 'number'),
        );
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
        const packageFinalTotal = hasBilling
          ? typeof student.billing?.packageTotalAmount === 'number'
            ? calculateDiscountedAmount(
                student.billing.packageTotalAmount,
                discountPercent,
              )
            : Math.round(finalAmount * installments * 100) / 100
          : 0;
        const pricePerLesson = hasBilling
          ? calculatePricePerLesson(packageFinalTotal, packageLessons)
          : 0;
        const dueDay = student.billing?.dueDay || 10;
        const guardianName = (student.billing?.guardianName || '').trim();
        const familyGroupId = (student.billing?.familyGroupId || '').trim();
        const familyRelation = student.billing?.familyRelation || 'Individual';

        const isIndividualPlan = hasBilling && plan === 'Aula Individual';
        const monthLessons = isIndividualPlan
          ? (student.history || [])
              .filter(
                (rec) =>
                  isLessonPresent(rec) && rec.date.startsWith(`${monthKey}-`),
              )
              .sort((a, b) => a.date.localeCompare(b.date))
          : [];

        const record = student.paymentRecords?.[monthKey];
        let isPaid = false;
        let paidAt: string | undefined;
        let paymentMethod: PaymentMethod | undefined;
        let note: string | undefined;
        let effectivePaidAmount = finalAmount;
        let isOverdue = false;
        let monthExpectedAmount = 0;
        let monthReceivedAmount = 0;
        let monthPendingAmount = 0;

        if (isIndividualPlan) {
          for (const rec of monthLessons) {
            const lessonPaid = rec.paymentStatus === 'paid';
            const amt = lessonPaid
              ? typeof rec.amountPaid === 'number'
                ? rec.amountPaid
                : finalAmount
              : finalAmount;
            monthExpectedAmount += amt;
            if (lessonPaid) {
              monthReceivedAmount += amt;
            } else {
              monthPendingAmount += finalAmount;
            }
          }
          monthExpectedAmount = Math.round(monthExpectedAmount * 100) / 100;
          monthReceivedAmount = Math.round(monthReceivedAmount * 100) / 100;
          monthPendingAmount = Math.round(monthPendingAmount * 100) / 100;

          isPaid =
            monthLessons.length > 0 &&
            monthLessons.every((rec) => rec.paymentStatus === 'paid');
          isOverdue = monthLessons.some(
            (rec) => rec.paymentStatus !== 'paid' && rec.date < todayISO,
          );
          effectivePaidAmount = monthReceivedAmount;
          const latestPaid = [...monthLessons]
            .reverse()
            .find((rec) => rec.paymentStatus === 'paid');
          paidAt = latestPaid?.paidAt;
          paymentMethod = latestPaid?.paymentMethod;
          note = latestPaid?.paymentNote;
        } else if (hasBilling) {
          isPaid = record?.status === 'paid';
          paidAt = record?.paidAt;
          paymentMethod = record?.paymentMethod;
          note = record?.note;
          effectivePaidAmount =
            isPaid && typeof record?.amountPaid === 'number'
              ? record.amountPaid
              : finalAmount;
          const beforeStudentStart = Boolean(
            student.startedMonth && monthKey < student.startedMonth,
          );
          isOverdue =
            !beforeStudentStart && isPaymentOverdue(monthKey, dueDay, isPaid);
          monthExpectedAmount = isPaid ? effectivePaidAmount : finalAmount;
          monthReceivedAmount = isPaid ? effectivePaidAmount : 0;
          monthPendingAmount = isPaid ? 0 : finalAmount;
        }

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
          packageFinalTotal,
          pricePerLesson,
          baseAmount,
          discountPercent,
          finalAmount,
          dueDay,
          guardianName,
          familyGroupId,
          familyRelation,
          isPaid,
          paidAt,
          paymentMethod,
          note,
          effectivePaidAmount,
          isOverdue,
          monthLessons,
          monthExpectedAmount,
          monthReceivedAmount,
          monthPendingAmount,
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
      totalExpected += item.monthExpectedAmount;
      totalReceived += item.monthReceivedAmount;
      totalPending += item.monthPendingAmount;
      if (item.isOverdue) overdueCount += 1;
    }

    const percent =
      totalExpected > 0 ? Math.min(100, Math.round((totalReceived / totalExpected) * 100)) : 0;

    return {
      totalExpected: Math.round(totalExpected * 100) / 100,
      totalReceived: Math.round(totalReceived * 100) / 100,
      totalPending: Math.round(totalPending * 100) / 100,
      overdueCount,
      percent,
    };
  }, [resolvedList]);

  const semesterSummary = useMemo(() => {
    const todayISO = getTodayLocalISO();
    let semesterReceived = 0;
    let paidSlots = 0;
    let totalSlots = 0;

    const monthIndicators = semesterInfo.months.map((mKey) => {
      let eligible = 0;
      let paid = 0;
      let anyOverdue = false;
      let monthExpected = 0;
      let monthReceived = 0;

      for (const item of resolvedList) {
        if (!item.hasBilling) continue;

        if (item.plan === 'Aula Individual') {
          const lessonsInMonth = (item.student.history || []).filter(
            (rec) =>
              isLessonPresent(rec) && rec.date.startsWith(`${mKey}-`),
          );
          for (const rec of lessonsInMonth) {
            eligible += 1;
            totalSlots += 1;
            const amt =
              rec.paymentStatus === 'paid' && typeof rec.amountPaid === 'number'
                ? rec.amountPaid
                : item.finalAmount;
            monthExpected += amt;
            if (rec.paymentStatus === 'paid') {
              paid += 1;
              paidSlots += 1;
              monthReceived += amt;
              semesterReceived += amt;
            } else if (rec.date < todayISO) {
              anyOverdue = true;
            }
          }
          continue;
        }

        const rec = item.student.paymentRecords?.[mKey];
        const isPaidMonth = rec?.status === 'paid';
        const beforeStart = Boolean(
          item.student.startedMonth && mKey < item.student.startedMonth,
        );

        if (isPaidMonth) {
          eligible += 1;
          paid += 1;
          paidSlots += 1;
          totalSlots += 1;
          const amt =
            typeof rec?.amountPaid === 'number'
              ? rec.amountPaid
              : item.finalAmount;
          monthExpected += amt;
          monthReceived += amt;
          semesterReceived += amt;
        } else if (!beforeStart) {
          eligible += 1;
          totalSlots += 1;
          monthExpected += item.finalAmount;
          if (isPaymentOverdue(mKey, item.dueDay, false)) {
            anyOverdue = true;
          }
        }
      }

      const tone: 'allPaid' | 'overdue' | 'pending' | 'empty' =
        eligible === 0
          ? 'empty'
          : paid === eligible
            ? 'allPaid'
            : anyOverdue
              ? 'overdue'
              : 'pending';

      return {
        monthKey: mKey,
        shortLabel: formatShortMonthPT(mKey),
        tone,
        expected: Math.round(monthExpected * 100) / 100,
        received: Math.round(monthReceived * 100) / 100,
      };
    });

    const maxMonthAmount = monthIndicators.reduce(
      (max, m) => Math.max(max, m.expected, m.received),
      0,
    );

    return {
      semesterReceived: Math.round(semesterReceived * 100) / 100,
      paidSlots,
      totalSlots,
      maxMonthAmount,
      monthIndicators,
    };
  }, [resolvedList, semesterInfo]);

  const filteredList = useMemo(() => {
    return resolvedList.filter((item) => {
      if (!item.hasBilling) {
        if (planFilter !== 'all') return false;
        if (statusFilter === 'paid' || statusFilter === 'overdue') return false;
        return true;
      }
      if (planFilter !== 'all' && item.plan !== planFilter) return false;
      if (statusFilter === 'paid' && !item.isPaid) return false;
      if (
        statusFilter === 'pending' &&
        (item.isPaid || (item.plan === 'Aula Individual' && item.monthPendingAmount === 0))
      ) {
        return false;
      }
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

  const editingFamilyGroup = useMemo(
    () =>
      editingFamilyTarget
        ? groupedEntries.find((g) => g.key === editingFamilyTarget.groupKey) || null
        : null,
    [groupedEntries, editingFamilyTarget],
  );

  const editingStudent = useMemo(
    () => students.find((s) => s.id === editingBillingStudentId) || null,
    [students, editingBillingStudentId],
  );

  const editingRecordResolved = useMemo(
    () =>
      editingRecordTarget
        ? resolvedList.find((r) => r.student.id === editingRecordTarget.studentId) || null
        : null,
    [resolvedList, editingRecordTarget],
  );

  const editingLessonResolved = useMemo(
    () =>
      editingLessonTarget
        ? resolvedList.find((r) => r.student.id === editingLessonTarget.studentId) || null
        : null,
    [resolvedList, editingLessonTarget],
  );

  const editingLessonRecord = useMemo(
    () =>
      editingLessonTarget && editingLessonResolved
        ? editingLessonResolved.student.history.find(
            (rec) => rec.id === editingLessonTarget.lessonId,
          ) || null
        : null,
    [editingLessonTarget, editingLessonResolved],
  );

  const handleSavePaymentRecord = (
    studentId: string,
    targetMonthKey: string,
    record: StudentPaymentRecord,
    coverRemainingMonths?: string[],
  ) => {
    const target = students.find((s) => s.id === studentId);
    if (!target) return;
    const nextRecords = { ...(target.paymentRecords || {}) };
    nextRecords[targetMonthKey] = record;

    if (
      record.status === 'paid' &&
      coverRemainingMonths &&
      coverRemainingMonths.length > 0
    ) {
      for (const remMonth of coverRemainingMonths) {
        const covered: StudentPaymentRecord = {
          status: 'paid',
          paidAt: record.paidAt || getTodayLocalISO(),
          amountPaid: 0,
          note: `Quitado à vista em ${formatShortMonthPT(targetMonthKey)}`,
        };
        if (record.paymentMethod) {
          covered.paymentMethod = record.paymentMethod;
        }
        nextRecords[remMonth] = covered;
      }
    }

    onUpdateStudent(
      {
        ...target,
        paymentRecords: nextRecords,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setEditingRecordTarget(null);
    onNotify(
      `Pagamento de ${target.name} (${formatShortMonthPT(targetMonthKey)}) salvo!`,
    );
  };

  const handleSaveLessonPayment = (
    studentId: string,
    _unusedMonthKey: string,
    record: StudentPaymentRecord,
  ) => {
    if (!editingLessonTarget) return;
    const target = students.find((s) => s.id === studentId);
    if (!target) return;

    const nextHistory = (target.history || []).map((rec) => {
      if (rec.id !== editingLessonTarget.lessonId) return rec;
      const updated: LessonRecord = {
        id: rec.id,
        date: rec.date,
        songIds: rec.songIds,
        notes: rec.notes,
        nextLessonSongIds: rec.nextLessonSongIds,
        nextLessonToLearn: rec.nextLessonToLearn,
        nextLessonNotes: rec.nextLessonNotes,
        paymentStatus: record.status,
      };
      if (rec.attendance) {
        updated.attendance = rec.attendance;
      }
      if (rec.time) updated.time = rec.time;
      if (rec.canceledBy) updated.canceledBy = rec.canceledBy;
      if (rec.contentPending) {
        updated.contentPending = true;
      }
      if (rec.makeupEligibility) updated.makeupEligibility = rec.makeupEligibility;
      if (rec.makeupReason) updated.makeupReason = rec.makeupReason;
      if (rec.makeupCompletedDate) updated.makeupCompletedDate = rec.makeupCompletedDate;
      if (rec.makeupCompletedTime) updated.makeupCompletedTime = rec.makeupCompletedTime;
      if (rec.isMakeupForDate) updated.isMakeupForDate = rec.isMakeupForDate;
      if (record.status === 'paid') {
        updated.paidAt = record.paidAt || getTodayLocalISO();
        if (typeof record.amountPaid === 'number') {
          updated.amountPaid = record.amountPaid;
        }
        if (record.paymentMethod) {
          updated.paymentMethod = record.paymentMethod;
        }
        if (record.note) {
          updated.paymentNote = record.note;
        }
      }
      return updated;
    });

    onUpdateStudent(
      {
        ...target,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setEditingLessonTarget(null);
    onNotify(
      record.status === 'paid'
        ? `Baixa da aula de ${target.name} registrada!`
        : `Aula de ${target.name} marcada como pendente.`,
    );
  };

  const getFamilyMonthSnapshot = (
    group: BillingGroup,
    targetMonthKey: string,
  ): FamilyMonthSnapshot => {
    const todayISO = getTodayLocalISO();
    const configuredMembers = group.members.filter((m) => m.hasBilling);
    let applicableCount = 0;
    let paidCount = 0;
    let anyOverdue = false;
    let applicableExpectedTotal = 0;
    let nominalTotal = 0;
    let actualPaidTotal = 0;
    let minDueDay: number | null = null;
    let latestPaidAt: string | undefined;
    let latestPaymentMethod: PaymentMethod | undefined;
    let latestNote: string | undefined;
    let nonIndividualCount = 0;
    let cashSemesterCount = 0;
    let individualMemberCount = 0;

    for (const m of configuredMembers) {
      if (m.plan === 'Aula Individual') {
        individualMemberCount += 1;
        const lessons = (m.student.history || []).filter(
          (r) => isLessonPresent(r) && r.date.startsWith(`${targetMonthKey}-`),
        );
        if (lessons.length > 0) {
          applicableCount += 1;
          const memberExpected = Math.round(lessons.length * m.finalAmount * 100) / 100;
          applicableExpectedTotal += memberExpected;
          nominalTotal += memberExpected;
          const allLessonsPaid = lessons.every((r) => r.paymentStatus === 'paid');
          if (allLessonsPaid) paidCount += 1;
          if (lessons.some((r) => r.paymentStatus !== 'paid' && r.date < todayISO)) {
            anyOverdue = true;
          }
          for (const rec of lessons) {
            if (rec.paymentStatus === 'paid') {
              actualPaidTotal +=
                typeof rec.amountPaid === 'number' ? rec.amountPaid : m.finalAmount;
              const recDate = rec.paidAt || rec.date;
              if (!latestPaidAt || recDate >= latestPaidAt) {
                latestPaidAt = recDate;
                if (rec.paymentMethod) latestPaymentMethod = rec.paymentMethod;
                if (rec.paymentNote && rec.paymentNote !== FAMILY_COMBINED_NOTE) {
                  latestNote = rec.paymentNote;
                }
              }
            }
          }
        }
        continue;
      }

      nonIndividualCount += 1;
      if (m.plan === 'Pacote Semestral' && m.paymentCondition === 'À vista') {
        cashSemesterCount += 1;
      }
      minDueDay = minDueDay === null ? m.dueDay : Math.min(minDueDay, m.dueDay);
      nominalTotal += m.finalAmount;

      const rec = m.student.paymentRecords?.[targetMonthKey];
      const memberPaid = rec?.status === 'paid';
      const beforeStart = Boolean(
        m.student.startedMonth && targetMonthKey < m.student.startedMonth,
      );

      if (memberPaid) {
        applicableCount += 1;
        paidCount += 1;
        applicableExpectedTotal += m.finalAmount;
        actualPaidTotal +=
          typeof rec?.amountPaid === 'number' ? rec.amountPaid : m.finalAmount;
        if (rec?.paidAt && (!latestPaidAt || rec.paidAt >= latestPaidAt)) {
          latestPaidAt = rec.paidAt;
          if (rec.paymentMethod) latestPaymentMethod = rec.paymentMethod;
          if (rec.note && rec.note !== FAMILY_COMBINED_NOTE) {
            latestNote = rec.note;
          }
        } else if (!latestPaymentMethod && rec?.paymentMethod) {
          latestPaymentMethod = rec.paymentMethod;
        }
      } else if (!beforeStart) {
        applicableCount += 1;
        applicableExpectedTotal += m.finalAmount;
        if (isPaymentOverdue(targetMonthKey, m.dueDay, false)) {
          anyOverdue = true;
        }
      }
    }

    const expectedTotal =
      applicableCount > 0
        ? Math.round(applicableExpectedTotal * 100) / 100
        : Math.round(nominalTotal * 100) / 100;

    return {
      monthKey: targetMonthKey,
      configuredCount: configuredMembers.length,
      applicableCount,
      paidCount,
      allPaid: applicableCount > 0 && paidCount === applicableCount,
      anyPaid: paidCount > 0,
      anyOverdue,
      allMuted: applicableCount === 0,
      allIndividual:
        configuredMembers.length > 0 &&
        individualMemberCount === configuredMembers.length,
      isAllCashSemester:
        nonIndividualCount > 0 && nonIndividualCount === cashSemesterCount,
      expectedTotal,
      actualPaidTotal: Math.round(actualPaidTotal * 100) / 100,
      minDueDay,
      latestPaidAt,
      latestPaymentMethod,
      latestNote,
    };
  };

  const handleConfirmFamilyPayment = (
    targetStatus: 'paid' | 'pending',
    paidAt: string,
    totalAmountPaid: number,
    paymentMethod?: PaymentMethod,
    note?: string,
    coverRemainingMonths?: string[],
  ) => {
    if (!editingFamilyGroup || !editingFamilyTarget) return;
    const targetMonthKey = editingFamilyTarget.monthKey;
    const configuredMembers = editingFamilyGroup.members.filter((m) => m.hasBilling);
    if (configuredMembers.length === 0) return;

    const nonIndividualMembers = configuredMembers.filter(
      (m) => m.plan !== 'Aula Individual',
    );
    const individualMembers = configuredMembers.filter(
      (m) => m.plan === 'Aula Individual',
    );

    const individualExpectedTotal = individualMembers.reduce((acc, m) => {
      const count = (m.student.history || []).filter(
        (r) => isLessonPresent(r) && r.date.startsWith(`${targetMonthKey}-`),
      ).length;
      return acc + count * m.finalAmount;
    }, 0);

    const nonIndividualExpectedTotal = nonIndividualMembers.reduce(
      (acc, m) => acc + m.finalAmount,
      0,
    );
    const expectedSum =
      Math.round((individualExpectedTotal + nonIndividualExpectedTotal) * 100) / 100;
    const useExactPerMemberAmount = Math.abs(totalAmountPaid - expectedSum) < 0.01;
    const firstNonIndividualId = nonIndividualMembers[0]?.student.id;
    const nonIndividualCustomTotal = Math.max(
      0,
      Math.round((totalAmountPaid - individualExpectedTotal) * 100) / 100,
    );

    let assignedFirstIndividualLesson = false;
    const now = new Date().toISOString();

    const updated = configuredMembers.map((item) => {
      if (item.plan === 'Aula Individual') {
        const nextHistory = (item.student.history || []).map((rec) => {
          if (!isLessonPresent(rec) || !rec.date.startsWith(`${targetMonthKey}-`)) {
            return rec;
          }
          const baseRec: LessonRecord = {
            id: rec.id,
            date: rec.date,
            songIds: rec.songIds,
            notes: rec.notes,
            nextLessonSongIds: rec.nextLessonSongIds,
            nextLessonToLearn: rec.nextLessonToLearn,
            nextLessonNotes: rec.nextLessonNotes,
            paymentStatus: targetStatus,
          };
          if (rec.attendance) baseRec.attendance = rec.attendance;
          if (rec.time) baseRec.time = rec.time;
          if (rec.canceledBy) baseRec.canceledBy = rec.canceledBy;
          if (rec.contentPending) baseRec.contentPending = true;
          if (rec.makeupEligibility) baseRec.makeupEligibility = rec.makeupEligibility;
          if (rec.makeupReason) baseRec.makeupReason = rec.makeupReason;
          if (rec.makeupCompletedDate) baseRec.makeupCompletedDate = rec.makeupCompletedDate;
          if (rec.makeupCompletedTime) baseRec.makeupCompletedTime = rec.makeupCompletedTime;
          if (rec.isMakeupForDate) baseRec.isMakeupForDate = rec.isMakeupForDate;
          if (targetStatus === 'paid') {
            baseRec.paidAt = paidAt;
            if (useExactPerMemberAmount || nonIndividualMembers.length > 0) {
              baseRec.amountPaid = item.finalAmount;
            } else if (!assignedFirstIndividualLesson) {
              baseRec.amountPaid = totalAmountPaid;
              assignedFirstIndividualLesson = true;
            } else {
              baseRec.amountPaid = 0;
              baseRec.paymentNote = FAMILY_COMBINED_NOTE;
            }
            if (paymentMethod) baseRec.paymentMethod = paymentMethod;
            if (note && !baseRec.paymentNote) baseRec.paymentNote = note;
          }
          return baseRec;
        });
        return {
          ...item.student,
          history: nextHistory,
          updatedAt: now,
        };
      }

      const nextRecords = { ...(item.student.paymentRecords || {}) };
      if (targetStatus === 'pending') {
        nextRecords[targetMonthKey] = { status: 'pending' };
      } else {
        const isFirstNonIndividual = item.student.id === firstNonIndividualId;
        const memberAmountPaid = useExactPerMemberAmount
          ? item.finalAmount
          : isFirstNonIndividual
            ? nonIndividualCustomTotal
            : 0;
        const paidRec: StudentPaymentRecord = {
          status: 'paid',
          paidAt,
          amountPaid: memberAmountPaid,
        };
        if (paymentMethod) paidRec.paymentMethod = paymentMethod;
        if (!useExactPerMemberAmount && !isFirstNonIndividual) {
          paidRec.note = FAMILY_COMBINED_NOTE;
        } else if (note) {
          paidRec.note = note;
        }
        nextRecords[targetMonthKey] = paidRec;

        if (coverRemainingMonths && coverRemainingMonths.length > 0) {
          for (const remMonth of coverRemainingMonths) {
            const covered: StudentPaymentRecord = {
              status: 'paid',
              paidAt,
              amountPaid: 0,
              note: `Quitado à vista em ${formatShortMonthPT(targetMonthKey)}`,
            };
            if (paymentMethod) covered.paymentMethod = paymentMethod;
            nextRecords[remMonth] = covered;
          }
        }
      }

      return {
        ...item.student,
        paymentRecords: nextRecords,
        updatedAt: now,
      };
    });

    onUpdateStudentsBatch(updated);
    setEditingFamilyTarget(null);
    onNotify(
      targetStatus === 'pending'
        ? `${editingFamilyGroup.guardianLabel} (${formatShortMonthPT(targetMonthKey)}) marcado como pendente.`
        : `Pagamento de ${editingFamilyGroup.guardianLabel} (${formatShortMonthPT(targetMonthKey)}) salvo!`,
    );
  };

  const renderIndividualLessonsList = (item: ResolvedStudentBilling) => (
    <div className="rounded-2xl border border-teal-200/80 bg-teal-50/30 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-teal-900">
          Aulas dadas em {formatMonthLabelBR(monthKey)} ({item.monthLessons.length})
        </span>
        {item.monthLessons.length > 0 && item.monthPendingAmount > 0 && (
          <span className="text-[11px] font-bold text-rose-700">
            Em aberto: {formatCurrencyBRL(item.monthPendingAmount)}
          </span>
        )}
      </div>

      {item.monthLessons.length === 0 ? (
        <div className="rounded-xl border border-dashed border-teal-200 bg-white/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-stone-500">Nenhuma aula dada registrada neste mês.</span>
          <button
            type="button"
            onClick={() => onSelectStudent(item.student.id)}
            className="font-bold text-amber-700 hover:text-amber-800 cursor-pointer"
          >
            Registrar no aluno →
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {item.monthLessons.map((rec) => {
            const lessonPaid = rec.paymentStatus === 'paid';
            const lessonAmt =
              lessonPaid && typeof rec.amountPaid === 'number'
                ? rec.amountPaid
                : item.finalAmount;

            return (
              <div
                key={rec.id}
                className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
                  lessonPaid
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-white border-stone-200'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-stone-900">
                      {formatDateBR(rec.date)}
                    </span>
                    <span className="text-xs font-bold text-stone-700">
                      • {formatCurrencyBRL(lessonAmt)}
                    </span>
                    {rec.contentPending && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        Conteúdo pendente
                      </span>
                    )}
                  </div>
                  {lessonPaid ? (
                    <p className="text-[11px] font-semibold text-emerald-700">
                      Pago em {formatDateBR(rec.paidAt || rec.date)}
                      {rec.paymentMethod ? ` • ${rec.paymentMethod}` : ''}
                      {rec.paymentNote ? ` (${rec.paymentNote})` : ''}
                    </p>
                  ) : (
                    <p className="text-[11px] text-stone-500">
                      {rec.date < getTodayLocalISO()
                        ? 'Aguardando baixa (atrasada)'
                        : 'Aguardando baixa'}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setEditingLessonTarget({
                      studentId: item.student.id,
                      lessonId: rec.id,
                    })
                  }
                  className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 border shrink-0 cursor-pointer ${
                    lessonPaid
                      ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                      : 'bg-stone-900 text-white border-stone-900 hover:bg-stone-800'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{lessonPaid ? 'Pago ✓' : 'Dar baixa'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderSemesterMonthsGrid = (item: ResolvedStudentBilling) => {
    const todayISO = getTodayLocalISO();
    const isIndividual = item.plan === 'Aula Individual';
    return (
      <div className="space-y-1 pt-2 border-t border-stone-100">
        <div className="flex items-center justify-between text-[10px] font-semibold text-stone-400">
          <span>Meses do semestre ({semesterInfo.shortLabel})</span>
          <span>
            {isIndividual
              ? 'Toque no mês para ver aulas'
              : 'Toque para editar/dar OK'}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {semesterInfo.months.map((mKey) => {
            let paid = false;
            let overdue = false;
            let muted = false;

            if (isIndividual) {
              const lessonsInM = (item.student.history || []).filter(
                (r) => isLessonPresent(r) && r.date.startsWith(`${mKey}-`),
              );
              if (lessonsInM.length === 0) {
                muted = true;
              } else {
                paid = lessonsInM.every((r) => r.paymentStatus === 'paid');
                overdue = lessonsInM.some(
                  (r) => r.paymentStatus !== 'paid' && r.date < todayISO,
                );
              }
            } else {
              const rec = item.student.paymentRecords?.[mKey];
              paid = rec?.status === 'paid';
              muted =
                !paid &&
                Boolean(item.student.startedMonth && mKey < item.student.startedMonth);
              overdue =
                !paid && !muted && isPaymentOverdue(mKey, item.dueDay, false);
            }
            const isSelected = mKey === monthKey;

            return (
              <button
                key={mKey}
                type="button"
                onClick={() => {
                  if (isIndividual) {
                    setMonthKey(mKey);
                  } else {
                    setEditingRecordTarget({
                      studentId: item.student.id,
                      monthKey: mKey,
                    });
                  }
                }}
                aria-label={
                  isIndividual
                    ? `Ver aulas de ${item.student.name} em ${formatMonthLabelBR(mKey)}`
                    : `Editar pagamento de ${item.student.name} em ${formatMonthLabelBR(mKey)}`
                }
                className={`min-h-[34px] rounded-xl text-[11px] font-bold border transition cursor-pointer flex items-center justify-center gap-0.5 ${
                  paid
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200/80'
                    : overdue
                      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      : muted
                        ? 'bg-stone-50/50 text-stone-400 border-stone-200/60 hover:bg-stone-100'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50'
                } ${isSelected ? 'ring-2 ring-amber-500/80 ring-offset-1' : ''}`}
              >
                <span>{formatShortMonthPT(mKey)}</span>
                {paid ? <span>✓</span> : overdue ? <span>!</span> : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderFamilySemesterMonthsGrid = (group: BillingGroup) => {
    const firstSnapshot = getFamilyMonthSnapshot(group, semesterInfo.months[0] || monthKey);
    return (
      <div className="space-y-1 pt-2 border-t border-stone-200/70">
        <div className="flex items-center justify-between text-[10px] font-semibold text-stone-400">
          <span>Meses do semestre ({semesterInfo.shortLabel})</span>
          <span>
            {firstSnapshot.allIndividual
              ? 'Toque no mês para ver aulas'
              : 'Toque para editar/dar OK'}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {semesterInfo.months.map((mKey) => {
            const snap = getFamilyMonthSnapshot(group, mKey);
            const isSelected = mKey === monthKey;
            const partialPaid = !snap.allPaid && !snap.anyOverdue && snap.anyPaid;

            return (
              <button
                key={mKey}
                type="button"
                onClick={() => {
                  if (snap.allIndividual) {
                    setMonthKey(mKey);
                  } else {
                    setEditingFamilyTarget({
                      groupKey: group.key,
                      monthKey: mKey,
                    });
                  }
                }}
                aria-label={
                  snap.allIndividual
                    ? `Ver aulas de ${group.guardianLabel} em ${formatMonthLabelBR(mKey)}`
                    : `Editar pagamento de ${group.guardianLabel} em ${formatMonthLabelBR(mKey)}`
                }
                className={`min-h-[34px] rounded-xl text-[11px] font-bold border transition cursor-pointer flex items-center justify-center gap-0.5 ${
                  snap.allPaid
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200/80'
                    : snap.anyOverdue
                      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      : partialPaid
                        ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        : snap.allMuted
                          ? 'bg-stone-50/50 text-stone-400 border-stone-200/60 hover:bg-stone-100'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-amber-50'
                } ${isSelected ? 'ring-2 ring-amber-500/80 ring-offset-1' : ''}`}
              >
                <span>{formatShortMonthPT(mKey)}</span>
                {snap.allPaid ? (
                  <span>✓</span>
                ) : snap.anyOverdue ? (
                  <span>!</span>
                ) : partialPaid ? (
                  <span>•</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const toggleStudentPaid = (item: ResolvedStudentBilling) => {
    setEditingRecordTarget({
      studentId: item.student.id,
      monthKey,
    });
  };

  const toggleFamilyPaid = (group: BillingGroup) => {
    const configuredMembers = group.members.filter((m) => m.hasBilling);
    if (configuredMembers.length === 0) return;
    setEditingFamilyTarget({
      groupKey: group.key,
      monthKey,
    });
  };

  const handleStartQuickEditPrice = (item: ResolvedStudentBilling) => {
    if (quickPriceStudentId === item.student.id) {
      setQuickPriceStudentId(null);
      return;
    }
    setQuickPriceStudentId(item.student.id);
    setQuickPriceText(String(item.pricePerLesson));
  };

  const handleSaveQuickEditPrice = (item: ResolvedStudentBilling) => {
    const parsedUnit = Math.max(
      0,
      Math.round((Number(quickPriceText.replace(',', '.')) || 0) * 100) / 100,
    );
    const lessons =
      item.plan === 'Aula Individual' ? 1 : item.packageLessons || 20;
    const installments =
      item.plan === 'Pacote Semestral' ? item.installments || 6 : 1;
    const newPackageTotal = Math.round(parsedUnit * lessons * 100) / 100;
    const newInstallment =
      Math.round((newPackageTotal / installments) * 100) / 100;

    const nextBilling: StudentBilling = {
      plan: item.plan,
      packageLessons: lessons,
      installments,
      packageTotalAmount: newPackageTotal,
      baseAmount: newInstallment,
      discountPercent: 0,
      finalAmount: newInstallment,
      dueDay: item.dueDay,
      familyRelation: item.familyRelation,
    };
    const cond =
      item.student.billing?.paymentCondition ||
      (item.plan === 'Pacote Semestral' ? '6x' : 'À vista');
    nextBilling.paymentCondition = cond;
    if (item.guardianName) nextBilling.guardianName = item.guardianName;
    if (item.familyGroupId) nextBilling.familyGroupId = item.familyGroupId;

    onUpdateStudent(
      {
        ...item.student,
        billing: nextBilling,
        updatedAt: new Date().toISOString(),
      },
      true,
    );
    setQuickPriceStudentId(null);
    onNotify(
      `Valor por aula de ${item.student.name} atualizado para ${formatCurrencyBRL(parsedUnit)}!`,
    );
  };

  const renderQuickLessonPriceEditor = (item: ResolvedStudentBilling) => {
    const previewUnit = Math.max(
      0,
      Math.round((Number(quickPriceText.replace(',', '.')) || 0) * 100) / 100,
    );
    const lessons =
      item.plan === 'Aula Individual' ? 1 : item.packageLessons || 20;
    const installments =
      item.plan === 'Pacote Semestral' ? item.installments || 6 : 1;
    const previewTotal = Math.round(previewUnit * lessons * 100) / 100;
    const previewInstallment =
      Math.round((previewTotal / installments) * 100) / 100;

    return (
      <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-bold text-amber-950">
            Editar valor por aula ({item.student.name.split(' ')[0]})
          </label>
          <span className="text-[10px] font-semibold text-amber-800">
            {lessons} {lessons === 1 ? 'aula' : 'aulas'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={0}
            step="0.01"
            autoFocus
            aria-label={`Novo valor por aula de ${item.student.name}`}
            value={quickPriceText}
            onChange={(e) => setQuickPriceText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveQuickEditPrice(item);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setQuickPriceStudentId(null);
              }
            }}
            className="min-w-0 flex-1 min-h-[38px] rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-base sm:text-sm font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="button"
            onClick={() => handleSaveQuickEditPrice(item)}
            className="min-h-[38px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer shrink-0"
          >
            Salvar
          </button>
          <button
            type="button"
            onClick={() => setQuickPriceStudentId(null)}
            className="min-h-[38px] rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-600 px-2.5 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            Cancelar
          </button>
        </div>

        <p className="text-[11px] text-amber-900 font-medium">
          {installments > 1
            ? `Total: ${formatCurrencyBRL(previewTotal)} • ${installments}x de ${formatCurrencyBRL(previewInstallment)}`
            : item.plan === 'Aula Individual'
              ? `Cobrança por aula: ${formatCurrencyBRL(previewTotal)}`
              : `Total do pacote: ${formatCurrencyBRL(previewTotal)}`}
          {item.discountPercent > 0 ? ' (zera o % de desconto anterior)' : ''}
        </p>
      </div>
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
    const total = group.members.reduce(
      (acc, m) =>
        acc + (m.plan === 'Aula Individual' ? m.monthExpectedAmount : m.finalAmount),
      0,
    );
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
    if (item.plan === 'Aula Individual') {
      const unpaidLessons = item.monthLessons.filter(
        (rec) => rec.paymentStatus !== 'paid',
      );
      if (unpaidLessons.length > 0) {
        const dates = unpaidLessons.map((rec) => formatDateBR(rec.date)).join(', ');
        return `Olá, ${greeting}! Tudo bem? Passando para lembrar do pagamento ${subject} (aulas individuais dos dias ${dates}), no valor total de ${formatCurrencyBRL(item.monthPendingAmount)}. Obrigado!`;
      }
      return `Olá, ${greeting}! Tudo bem? Passando para lembrar do pagamento ${subject} (${formatCurrencyBRL(item.finalAmount)} por aula) referente a ${monthLabel}. Obrigado!`;
    }
    return `Olá, ${greeting}! Tudo bem? Passando para lembrar do pagamento ${subject} (${item.plan}) referente a ${monthLabel}, no valor de ${formatCurrencyBRL(item.finalAmount)}, com vencimento dia ${item.dueDay}. Obrigado!`;
  };

  return (
    <div className="space-y-3.5">
      {/* Cabeçalho Clean */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-stone-900">
            Pagamento
          </h1>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsDefaultsOpen(true)}
              aria-label="Valores padrão"
              className="min-h-[36px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-stone-700 inline-flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-amber-600" />
              <span>Padrão</span>
            </button>

            <button
              type="button"
              onClick={() => setCalculatorStudentId(null)}
              aria-label="Calculadora"
              className="min-h-[36px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Calc</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPinModalOpen(true)}
              aria-label={paymentPin ? 'Alterar senha do Pagamento' : 'Criar senha do Pagamento'}
              title={paymentPin ? 'Alterar senha' : 'Criar senha'}
              className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 flex items-center justify-center shadow-2xs cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
            </button>

            {paymentPin && (
              <button
                type="button"
                onClick={onLockPayments}
                aria-label="Bloquear aba de Pagamento"
                title="Bloquear"
                className="w-9 h-9 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 flex items-center justify-center shadow-2xs cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        <p className="text-xs text-stone-500">
          Toque no aluno ou família para abrir completo
        </p>
      </div>

      {/* Seletor de Semestre (Fev–Jul / Ago–Jan) + Meses + Resumo Financeiro */}
      <div className="bg-white rounded-3xl border border-stone-200/80 p-3.5 sm:p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMonthKey(semesterInfo.prevSemesterMonthKey)}
            aria-label="Semestre anterior"
            className="w-9 h-9 rounded-2xl border border-stone-200 hover:bg-stone-50 flex items-center justify-center text-stone-700 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center min-w-0">
            <div className="inline-flex items-center gap-1.5 justify-center">
              <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="text-sm font-extrabold text-stone-900">
                {semesterInfo.shortLabel}
              </span>
            </div>
            <div className="flex items-center justify-center gap-1.5 mt-0.5">
              <span className="text-xs font-semibold text-stone-500">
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
          </div>

          <button
            type="button"
            onClick={() => setMonthKey(semesterInfo.nextSemesterMonthKey)}
            aria-label="Próximo semestre"
            className="w-9 h-9 rounded-2xl border border-stone-200 hover:bg-stone-50 flex items-center justify-center text-stone-700 shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Faixa de 6 meses do semestre */}
        <div className="grid grid-cols-6 gap-1.5">
          {semesterSummary.monthIndicators.map((ind) => {
            const selected = ind.monthKey === monthKey;
            const dotClass =
              ind.tone === 'allPaid'
                ? 'bg-emerald-500'
                : ind.tone === 'overdue'
                  ? 'bg-rose-500'
                  : ind.tone === 'pending'
                    ? 'bg-amber-400'
                    : 'bg-stone-300';
            return (
              <button
                key={ind.monthKey}
                type="button"
                aria-pressed={selected}
                onClick={() => setMonthKey(ind.monthKey)}
                className={`min-h-[36px] rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${
                  selected
                    ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <span>{ind.shortLabel}</span>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              Previsto
            </p>
            <p className="text-xs sm:text-base font-extrabold text-stone-900 mt-0.5 whitespace-nowrap">
              {formatCurrencyBRL(summary.totalExpected)}
            </p>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              Recebido
            </p>
            <p className="text-xs sm:text-base font-extrabold text-emerald-800 mt-0.5 whitespace-nowrap">
              {formatCurrencyBRL(summary.totalReceived)}
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
              A receber
            </p>
            <p className="text-xs sm:text-base font-extrabold text-amber-900 mt-0.5 whitespace-nowrap">
              {formatCurrencyBRL(summary.totalPending)}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${summary.percent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-stone-500">
            <span>
              {summary.percent}% recebido
              {semesterSummary.totalSlots > 0 &&
                ` • Semestre: ${formatCurrencyBRL(semesterSummary.semesterReceived)} (${semesterSummary.paidSlots}/${semesterSummary.totalSlots})`}
            </span>
            <div className="flex items-center gap-2">
              {summary.overdueCount > 0 && (
                <span className="font-bold text-rose-600">
                  {summary.overdueCount} vencido(s)
                </span>
              )}
              <button
                type="button"
                aria-expanded={showSemesterChart}
                onClick={() => setShowSemesterChart((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-700 cursor-pointer"
              >
                <BarChart3 className="w-3 h-3 text-amber-600" />
                <span>Gráfico</span>
                {showSemesterChart ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          {showSemesterChart && (
            <div className="pt-2.5 border-t border-stone-100 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-semibold text-stone-500">
                <span>Recebido vs. Previsto ({semesterInfo.shortLabel})</span>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-stone-300" />
                    Previsto
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-emerald-500" />
                    Recebido
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5 items-end pt-1">
                {semesterSummary.monthIndicators.map((ind) => {
                  const maxVal = semesterSummary.maxMonthAmount || 1;
                  const expPct =
                    ind.expected > 0
                      ? Math.max(8, Math.round((ind.expected / maxVal) * 100))
                      : 0;
                  const recPct =
                    ind.received > 0
                      ? Math.max(8, Math.round((ind.received / maxVal) * 100))
                      : 0;
                  const isCurrentSelected = ind.monthKey === monthKey;
                  const compactRec =
                    ind.received >= 1000
                      ? `${(ind.received / 1000).toFixed(1).replace('.0', '')}k`
                      : ind.received > 0
                        ? `${Math.round(ind.received)}`
                        : '—';

                  return (
                    <button
                      key={ind.monthKey}
                      type="button"
                      onClick={() => setMonthKey(ind.monthKey)}
                      className={`rounded-xl p-1.5 border text-center transition cursor-pointer ${
                        isCurrentSelected
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-stone-50/60 border-stone-200/70 hover:bg-stone-100'
                      }`}
                    >
                      <div className="h-14 flex items-end justify-center gap-1">
                        <div
                          className="w-2.5 rounded-t bg-stone-300 transition-all"
                          style={{ height: `${expPct}%` }}
                          title={`Previsto: ${formatCurrencyBRL(ind.expected)}`}
                        />
                        <div
                          className={`w-2.5 rounded-t transition-all ${
                            ind.tone === 'overdue' && ind.received < ind.expected
                              ? 'bg-rose-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ height: `${recPct}%` }}
                          title={`Recebido: ${formatCurrencyBRL(ind.received)}`}
                        />
                      </div>
                      <p className="text-[10px] font-bold text-stone-700 mt-1 leading-none">
                        {ind.shortLabel}
                      </p>
                      <p className="text-[9px] font-semibold text-stone-500 mt-0.5 leading-none truncate">
                        {compactRec}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filtros compactos (status em 1 linha + Planos recolhível) */}
      {students.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 px-2 py-2.5 sm:p-3 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <div className="min-w-0 flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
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
                  className={`min-h-[30px] px-1.5 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold border shrink-0 transition cursor-pointer ${
                    statusFilter === key
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-expanded={showPlanFilter}
              onClick={() => setShowPlanFilter((prev) => !prev)}
              className={`min-h-[30px] px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold border shrink-0 inline-flex items-center gap-1 transition cursor-pointer ${
                showPlanFilter || planFilter !== 'all'
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{planFilter === 'all' ? 'Planos' : getShortPlanLabel(planFilter)}</span>
            </button>
          </div>

          {showPlanFilter && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setPlanFilter('all')}
                className={`min-h-[30px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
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
                  className={`min-h-[30px] px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition cursor-pointer ${
                    planFilter === plan
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {plan}
                </button>
              ))}
            </div>
          )}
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
        <div className="space-y-2.5">
          {groupedEntries.map((group) => {
            const isExpanded = Boolean(expandedKeys[group.key]);

            if (group.members.length >= 2) {
              const familySnap = getFamilyMonthSnapshot(group, monthKey);
              const configuredMembers = group.members.filter((m) => m.hasBilling);
              const nonIndividualMembers = configuredMembers.filter(
                (m) => m.plan !== 'Aula Individual',
              );
              const installmentCounts = Array.from(
                new Set(nonIndividualMembers.map((m) => m.installments)),
              );
              const commonInstallments =
                nonIndividualMembers.length > 0 &&
                nonIndividualMembers.length === configuredMembers.length &&
                installmentCounts.length === 1
                  ? installmentCounts[0]
                  : null;
              const familyPackageTotal =
                Math.round(
                  configuredMembers.reduce(
                    (acc, m) =>
                      acc +
                      (m.plan === 'Aula Individual'
                        ? m.monthExpectedAmount
                        : m.packageFinalTotal),
                    0,
                  ) * 100,
                ) / 100;
              const totalBase = configuredMembers.reduce(
                (acc, m) =>
                  acc + (m.plan === 'Aula Individual' ? m.monthExpectedAmount : m.baseAmount),
                0,
              );
              const displayedMonthTotal = familySnap.allPaid
                ? familySnap.actualPaidTotal
                : familySnap.expectedTotal;
              const totalSavings = Math.max(
                0,
                Math.round((totalBase - familySnap.expectedTotal) * 100) / 100,
              );
              const relations = Array.from(
                new Set(
                  group.members
                    .map((m) => m.familyRelation)
                    .filter((r) => r !== 'Individual'),
                ),
              );
              const firstNamesSummary = group.members
                .map((m) => m.student.name.split(' ')[0])
                .join(', ');

              return (
                <section
                  key={group.key}
                  className={`rounded-3xl border overflow-hidden shadow-2xs ${
                    familySnap.allPaid
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : familySnap.anyOverdue
                        ? 'bg-white border-rose-200'
                        : 'bg-white border-stone-200/90'
                  }`}
                >
                  {/* Linha resumida clicável da Família (visual clean) */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpanded(group.key)}
                    className={`w-full px-4 py-3.5 flex items-center justify-between gap-2.5 text-left transition cursor-pointer ${
                      isExpanded ? 'bg-stone-50/90' : 'hover:bg-stone-50/60'
                    }`}
                  >
                    <span className="min-w-0 space-y-0.5 block">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Users className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="font-extrabold text-sm sm:text-base text-stone-900 truncate">
                          {group.guardianLabel}
                        </span>
                        {relations[0] && (
                          <span className="inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 text-[10px] font-bold text-indigo-800 shrink-0">
                            {relations[0]}
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-stone-500 truncate">
                        {firstNamesSummary}
                        {configuredMembers.length > 0 && familySnap.minDueDay !== null
                          ? ` • Vence dia ${familySnap.minDueDay}`
                          : ''}
                      </span>
                    </span>

                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-right block">
                        <span className="block text-sm sm:text-base font-extrabold text-stone-900 whitespace-nowrap">
                          {formatCurrencyBRL(displayedMonthTotal)}
                        </span>
                        {configuredMembers.length === 0 ? (
                          <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Configurar
                          </span>
                        ) : familySnap.allPaid ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            ✓ Pago
                          </span>
                        ) : familySnap.anyOverdue ? (
                          <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            ! Atrasado
                          </span>
                        ) : familySnap.anyPaid ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {familySnap.paidCount}/{familySnap.applicableCount} pago(s)
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                            Pendente
                          </span>
                        )}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-stone-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-stone-400" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-stone-200/70">
                      {/* Cabeçalho completo da Família (somente quando aberto) */}
                      <div className="px-4 py-3 bg-stone-50/70 border-b border-stone-200/70 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-200 rounded-full px-2 py-0.5">
                                <Users className="w-3 h-3" />
                                {group.hasExplicitGuardian ? 'Responsável' : 'Família'}
                              </span>
                              {relations.map((rel) => (
                                <span
                                  key={rel}
                                  className="inline-flex items-center rounded-full bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800"
                                >
                                  {rel}
                                </span>
                              ))}
                              {familySnap.anyOverdue && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                  <AlertCircle className="w-3 h-3" />
                                  Atrasado
                                </span>
                              )}
                            </div>

                            {configuredMembers.length > 0 && familySnap.allPaid && (
                              <p className="text-xs font-semibold text-emerald-700">
                                {familySnap.latestPaidAt
                                  ? `Pago em ${formatDateBR(familySnap.latestPaidAt)}`
                                  : 'Pago'}
                                {familySnap.latestPaymentMethod
                                  ? ` • ${familySnap.latestPaymentMethod}`
                                  : ''}
                                {familySnap.latestNote ? ` (${familySnap.latestNote})` : ''}
                              </p>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            {commonInstallments && commonInstallments > 1 ? (
                              <p className="text-xs font-bold text-stone-700">
                                {commonInstallments}x de{' '}
                                {formatCurrencyBRL(displayedMonthTotal)} • Total{' '}
                                {formatCurrencyBRL(familyPackageTotal)}
                              </p>
                            ) : (
                              familyPackageTotal > displayedMonthTotal && (
                                <p className="text-xs font-bold text-stone-700">
                                  Total {formatCurrencyBRL(familyPackageTotal)}
                                </p>
                              )
                            )}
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
                            className={`min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                              familySnap.allPaid
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-stone-900 text-white hover:bg-stone-800'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                            <span>
                              {familySnap.allPaid ? 'Família paga' : 'Marcar família paga'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void copyReminder(buildFamilyReminder(group))}
                            className="min-h-[36px] rounded-xl bg-white border border-stone-200 hover:bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-amber-600" />
                            <span>Copiar</span>
                          </button>

                          <a
                            href={buildWhatsAppUrl(
                              group.members.find((m) => m.student.whatsapp?.trim())
                                ?.student.whatsapp,
                              buildFamilyReminder(group),
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        </div>

                        {configuredMembers.length > 0 && renderFamilySemesterMonthsGrid(group)}
                      </div>

                      {/* Membros da Família */}
                      <div className="divide-y divide-stone-100">
                        {group.members.map((item) => {
                          const isIndividual = item.plan === 'Aula Individual';
                          const prog = getPackageLessonProgress(
                            item.student,
                            monthKey,
                            paymentDefaults.packageLessonCount,
                          );
                          return (
                            <div key={item.student.id} className="px-4 py-3 space-y-2.5">
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="min-w-0 space-y-1.5">
                                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                    <button
                                      type="button"
                                      onClick={() => onSelectStudent(item.student.id)}
                                      className="font-bold text-sm text-stone-900 hover:text-amber-700 text-left cursor-pointer"
                                    >
                                      {item.student.name}
                                    </button>
                                    <span className="text-xs text-stone-500">
                                      {item.student.durationMinutes} min
                                      {item.hasBilling &&
                                        ` • ${getShortPlanLabel(item.plan)}`}
                                      {item.hasBilling &&
                                        !isIndividual &&
                                        prog.targetLessons !== null &&
                                        ` • ${prog.consumedCount}/${prog.targetLessons} aulas`}
                                    </span>
                                    {prog.pendingMakeupCount > 0 && (
                                      <span className="text-[10px] font-bold text-sky-800 bg-sky-50 border border-sky-200 rounded-full px-1.5 py-0.5">
                                        {prog.pendingMakeupCount} repos.
                                      </span>
                                    )}
                                    {item.hasBilling && item.discountPercent > 0 && (
                                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">
                                        -{item.discountPercent}%
                                      </span>
                                    )}
                                  </div>

                                  {item.hasBilling ? (
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                      <button
                                        type="button"
                                        onClick={() => handleStartQuickEditPrice(item)}
                                        aria-label={`Editar valor por aula de ${item.student.name}`}
                                        className="font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300/90 rounded-lg px-2 py-0.5 text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                      >
                                        <span>{formatCurrencyBRL(item.pricePerLesson)}/aula</span>
                                        <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                      </button>

                                      {!isIndividual && item.installments > 1 ? (
                                        <>
                                          <span className="font-bold text-indigo-800 bg-indigo-50 border border-indigo-200/80 rounded-lg px-2 py-0.5 text-[11px]">
                                            {item.installments}x de{' '}
                                            {formatCurrencyBRL(item.finalAmount)}
                                          </span>
                                          <span className="text-[11px] font-semibold text-stone-600">
                                            Total {formatCurrencyBRL(item.packageFinalTotal)}
                                          </span>
                                        </>
                                      ) : item.plan === 'Pacote Semestral' ? (
                                        <span className="font-semibold text-stone-700 bg-stone-100 border border-stone-200 rounded-lg px-2 py-0.5 text-[11px]">
                                          À vista: {formatCurrencyBRL(item.finalAmount)}
                                        </span>
                                      ) : item.plan === 'Pacote Mensal' ? (
                                        <span className="font-semibold text-stone-700 bg-stone-100 border border-stone-200 rounded-lg px-2 py-0.5 text-[11px]">
                                          Mensal: {formatCurrencyBRL(item.finalAmount)}
                                        </span>
                                      ) : (
                                        <span className="text-[11px] font-medium text-stone-600">
                                          {item.monthLessons.length}{' '}
                                          {item.monthLessons.length === 1
                                            ? 'aula no mês'
                                            : 'aulas no mês'}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-xs font-medium text-amber-700">
                                      Pacote ainda não configurado
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {!item.hasBilling ? (
                                    <button
                                      type="button"
                                      onClick={() => setEditingBillingStudentId(item.student.id)}
                                      className="min-h-[34px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 text-xs font-semibold cursor-pointer"
                                    >
                                      Configurar
                                    </button>
                                  ) : (
                                    <>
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
                                        onClick={() =>
                                          setEditingBillingStudentId(item.student.id)
                                        }
                                        aria-label={`Editar cobrança de ${item.student.name}`}
                                        className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 hover:text-amber-700 flex items-center justify-center cursor-pointer"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {quickPriceStudentId === item.student.id &&
                                renderQuickLessonPriceEditor(item)}
                              {isIndividual && renderIndividualLessonsList(item)}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            const item = group.members[0];
            if (!item.hasBilling) {
              return (
                <div
                  key={group.key}
                  className="rounded-3xl border border-dashed border-stone-300 bg-white overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpanded(group.key)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-50/60 transition cursor-pointer"
                  >
                    <span className="min-w-0 space-y-0.5 block">
                      <span className="block font-bold text-sm sm:text-base text-stone-900 truncate">
                        {item.student.name}
                      </span>
                      <span className="block text-xs text-stone-500 truncate">
                        {item.student.durationMinutes} min
                        {item.student.billing?.plan
                          ? ` • ${getShortPlanLabel(item.student.billing.plan)}`
                          : ''}
                      </span>
                    </span>

                    <span className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Configurar valor
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-stone-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-stone-400" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2.5">
                      <p className="text-xs text-stone-500">
                        Configure o pacote e o número de aulas para calcular o valor por aula.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(item.student.id)}
                          className="min-h-[36px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5 text-stone-500" />
                          <span>Ficha</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBillingStudentId(item.student.id)}
                          className="min-h-[36px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Configurar pacote e valor</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            const isIndividual = item.plan === 'Aula Individual';
            const soloProg = getPackageLessonProgress(
              item.student,
              monthKey,
              paymentDefaults.packageLessonCount,
            );
            const paidIndividualCount = isIndividual
              ? item.monthLessons.filter((rec) => rec.paymentStatus === 'paid').length
              : 0;
            const summaryAmount = isIndividual
              ? item.monthExpectedAmount
              : item.isPaid
                ? item.effectivePaidAmount
                : item.finalAmount;

            return (
              <div
                key={group.key}
                className={`rounded-3xl border overflow-hidden shadow-2xs ${
                  item.isPaid
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : item.isOverdue
                      ? 'bg-white border-rose-200'
                      : 'bg-white border-stone-200/80'
                }`}
              >
                {/* Linha resumida clicável do aluno (visual clean) */}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpanded(group.key)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-50/50 transition cursor-pointer"
                >
                  <span className="min-w-0 space-y-0.5 block">
                    <span className="block font-bold text-sm sm:text-base text-stone-900 truncate">
                      {item.student.name}
                    </span>
                    <span className="block text-xs text-stone-500 truncate">
                      {item.student.durationMinutes} min • {getShortPlanLabel(item.plan)}
                      {isIndividual
                        ? ` • ${item.monthLessons.length} ${item.monthLessons.length === 1 ? 'aula no mês' : 'aulas no mês'}`
                        : ` • Vence dia ${item.dueDay}`}
                    </span>
                  </span>

                  <span className="flex items-center gap-2 shrink-0">
                    <span className="text-right block">
                      <span className="block text-sm sm:text-base font-extrabold text-stone-900 whitespace-nowrap">
                        {formatCurrencyBRL(summaryAmount)}
                      </span>
                      {isIndividual && item.monthLessons.length === 0 ? (
                        <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                          Sem aulas
                        </span>
                      ) : item.isPaid ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          ✓ Pago
                        </span>
                      ) : item.isOverdue ? (
                        <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          ! Atrasado
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                          Pendente
                        </span>
                      )}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-stone-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-stone-400" />
                    )}
                  </span>
                </button>

                {/* Detalhes completos ao clicar no aluno */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-stone-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${getPlanBadgeClass(item.plan)}`}
                          >
                            {item.plan}
                          </span>
                          {!isIndividual && soloProg.targetLessons !== null && (
                            <span className="text-xs font-bold text-stone-600">
                              {soloProg.consumedCount}/{soloProg.targetLessons} aulas{' '}
                              {soloProg.periodLabel}
                            </span>
                          )}
                          {soloProg.pendingMakeupCount > 0 && (
                            <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                              {soloProg.pendingMakeupCount} repos. pendente
                            </span>
                          )}
                          {item.familyRelation !== 'Individual' && (
                            <span className="inline-flex items-center rounded-full bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                              {item.familyRelation}
                            </span>
                          )}
                          {item.guardianName && (
                            <span className="text-xs text-stone-500">
                              Resp.: {item.guardianName}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => handleStartQuickEditPrice(item)}
                            aria-label={`Editar valor por aula de ${item.student.name}`}
                            className="font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300/90 rounded-lg px-2 py-0.5 text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <span>{formatCurrencyBRL(item.pricePerLesson)}/aula</span>
                            <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                          </button>
                          {!isIndividual && item.installments > 1 ? (
                            <>
                              <span className="font-bold text-indigo-800 bg-indigo-50 border border-indigo-200/80 rounded-lg px-2 py-0.5 text-[11px]">
                                {item.installments}x de {formatCurrencyBRL(item.finalAmount)}
                              </span>
                              <span className="text-[11px] font-medium text-stone-600">
                                Total {formatCurrencyBRL(item.packageFinalTotal)}
                              </span>
                            </>
                          ) : item.plan === 'Pacote Semestral' ? (
                            <span className="font-semibold text-stone-700 bg-stone-100 border border-stone-200 rounded-lg px-2 py-0.5 text-[11px]">
                              À vista
                            </span>
                          ) : null}
                          {item.discountPercent > 0 && (
                            <span className="inline-flex items-center rounded-lg bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              -{item.discountPercent}%
                            </span>
                          )}
                        </div>

                        {!isIndividual && item.isPaid && item.paidAt && (
                          <p className="text-xs font-semibold text-emerald-700">
                            Pago em {formatDateBR(item.paidAt)}
                            {item.paymentMethod ? ` • ${item.paymentMethod}` : ''}
                            {item.note ? (
                              <span className="text-[11px] text-stone-500 font-normal italic ml-1">
                                ({item.note})
                              </span>
                            ) : null}
                          </p>
                        )}
                      </div>

                      {!isIndividual && item.discountPercent > 0 && !item.isPaid && (
                        <div className="text-right shrink-0">
                          <p className="text-[11px] text-stone-400 line-through">
                            {formatCurrencyBRL(item.baseAmount)}
                          </p>
                          <p className="text-[10px] font-semibold text-emerald-700">
                            com desconto
                          </p>
                        </div>
                      )}
                    </div>

                    {quickPriceStudentId === item.student.id &&
                      renderQuickLessonPriceEditor(item)}
                    {isIndividual && renderIndividualLessonsList(item)}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                      {isIndividual ? (
                        <span className="text-xs font-bold text-stone-600">
                          {item.monthLessons.length === 0
                            ? 'Sem aulas no mês'
                            : `${paidIndividualCount}/${item.monthLessons.length} aula(s) paga(s)`}
                        </span>
                      ) : (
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
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={buildWhatsAppUrl(
                            item.student.whatsapp,
                            buildStudentReminder(item),
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => void copyReminder(buildStudentReminder(item))}
                          className="min-h-[38px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-amber-600" />
                          <span>Copiar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectStudent(item.student.id)}
                          aria-label={`Abrir ficha de ${item.student.name}`}
                          className="min-h-[38px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5 text-stone-500" />
                          <span>Ficha</span>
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

                    {renderSemesterMonthsGrid(item)}
                  </div>
                )}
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

      {editingRecordTarget && editingRecordResolved && (
        <PaymentRecordModal
          isOpen
          student={editingRecordResolved.student}
          whatsapp={editingRecordResolved.student.whatsapp}
          monthKey={editingRecordTarget.monthKey}
          expectedAmount={
            editingRecordResolved.hasBilling ? editingRecordResolved.finalAmount : 0
          }
          isCashSemesterPackage={
            editingRecordResolved.plan === 'Pacote Semestral' &&
            editingRecordResolved.paymentCondition === 'À vista'
          }
          semesterMonths={getSemesterInfo(editingRecordTarget.monthKey).months}
          semesterLabel={getSemesterInfo(editingRecordTarget.monthKey).shortLabel}
          onClose={() => setEditingRecordTarget(null)}
          onSave={handleSavePaymentRecord}
          onCopyReceipt={(text) => {
            void copyReminder(text);
          }}
        />
      )}

      {editingLessonTarget && editingLessonResolved && editingLessonRecord && (
        <PaymentRecordModal
          isOpen
          student={editingLessonResolved.student}
          whatsapp={editingLessonResolved.student.whatsapp}
          monthKey={editingLessonRecord.date.slice(0, 7)}
          expectedAmount={editingLessonResolved.finalAmount}
          isCashSemesterPackage={false}
          semesterMonths={getSemesterInfo(editingLessonRecord.date.slice(0, 7)).months}
          semesterLabel={getSemesterInfo(editingLessonRecord.date.slice(0, 7)).shortLabel}
          initialStatus={editingLessonRecord.paymentStatus}
          initialPaidAt={editingLessonRecord.paidAt}
          initialAmountPaid={editingLessonRecord.amountPaid}
          initialPaymentMethod={editingLessonRecord.paymentMethod}
          initialNote={editingLessonRecord.paymentNote}
          customTitle="Baixa de aula individual"
          customSubtitle={`Aula dada em ${formatDateBR(editingLessonRecord.date)}`}
          customPeriodLabel={`Aula de ${formatDateBR(editingLessonRecord.date)}`}
          hideSemesterCashOption
          onClose={() => setEditingLessonTarget(null)}
          onSave={handleSaveLessonPayment}
          onCopyReceipt={(text) => {
            void copyReminder(text);
          }}
        />
      )}

      {editingFamilyTarget && editingFamilyGroup && (() => {
        const modalSnap = getFamilyMonthSnapshot(
          editingFamilyGroup,
          editingFamilyTarget.monthKey,
        );
        const modalSemInfo = getSemesterInfo(editingFamilyTarget.monthKey);
        return (
          <FamilyPaymentModal
            isOpen
            familyLabel={editingFamilyGroup.guardianLabel}
            whatsapp={
              editingFamilyGroup.members.find((m) => m.student.whatsapp?.trim())
                ?.student.whatsapp
            }
            memberNames={editingFamilyGroup.members.map((m) => m.student.name)}
            memberCount={modalSnap.configuredCount}
            monthKey={editingFamilyTarget.monthKey}
            semesterMonths={modalSemInfo.months}
            semesterLabel={modalSemInfo.shortLabel}
            expectedAmount={modalSnap.expectedTotal}
            initialStatus={modalSnap.allPaid ? 'paid' : 'pending'}
            initialPaidAt={modalSnap.latestPaidAt}
            initialAmountPaid={
              modalSnap.allPaid ? modalSnap.actualPaidTotal : modalSnap.expectedTotal
            }
            initialPaymentMethod={modalSnap.latestPaymentMethod}
            initialNote={modalSnap.latestNote}
            isCashSemesterPackage={modalSnap.isAllCashSemester}
            onClose={() => setEditingFamilyTarget(null)}
            onConfirm={handleConfirmFamilyPayment}
            onCopyReceipt={(text) => {
              void copyReminder(text);
            }}
          />
        );
      })()}
    </div>
  );
}
