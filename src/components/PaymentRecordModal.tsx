import { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Users,
  X,
} from 'lucide-react';
import type { PaymentMethod, Student, StudentPaymentRecord } from '../types';
import {
  PAYMENT_METHODS,
  buildWhatsAppUrl,
  formatCurrencyBRL,
  formatDateBR,
  formatMonthLabelBR,
  formatShortMonthPT,
  getTodayLocalISO,
} from '../utils/date';

interface PaymentRecordModalProps {
  isOpen: boolean;
  student: Student | null;
  whatsapp?: string;
  monthKey: string;
  expectedAmount: number;
  isCashSemesterPackage: boolean;
  semesterMonths: string[];
  semesterLabel: string;
  defaultStatus?: 'paid' | 'pending';
  initialStatus?: 'paid' | 'pending';
  initialPaidAt?: string;
  initialAmountPaid?: number;
  initialPaymentMethod?: PaymentMethod;
  initialNote?: string;
  customTitle?: string;
  customSubtitle?: string;
  customPeriodLabel?: string;
  hideSemesterCashOption?: boolean;
  onClose: () => void;
  onSave: (
    studentId: string,
    monthKey: string,
    record: StudentPaymentRecord,
    coverRemainingSemesterMonths?: string[],
  ) => void;
  onCopyReceipt: (text: string) => void;
}

export function PaymentRecordModal({
  isOpen,
  student,
  whatsapp,
  monthKey,
  expectedAmount,
  isCashSemesterPackage,
  semesterMonths,
  semesterLabel,
  defaultStatus = 'paid',
  initialStatus,
  initialPaidAt,
  initialAmountPaid,
  initialPaymentMethod,
  initialNote,
  customTitle,
  customSubtitle,
  customPeriodLabel,
  hideSemesterCashOption = false,
  onClose,
  onSave,
  onCopyReceipt,
}: PaymentRecordModalProps) {
  const [status, setStatus] = useState<'paid' | 'pending'>('paid');
  const [paidAt, setPaidAt] = useState<string>('');
  const [amountText, setAmountText] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | undefined>(undefined);
  const [note, setNote] = useState<string>('');
  const [coverRemainingSemester, setCoverRemainingSemester] = useState(false);

  useEffect(() => {
    if (!isOpen || !student || !monthKey) return;
    const existing = student.paymentRecords?.[monthKey];
    const resolvedInitialStatus =
      initialStatus !== undefined ? initialStatus : existing?.status;
    const resolvedPaidAt =
      initialPaidAt !== undefined ? initialPaidAt : existing?.paidAt;
    const resolvedAmount =
      initialAmountPaid !== undefined ? initialAmountPaid : existing?.amountPaid;
    const resolvedMethod =
      initialPaymentMethod !== undefined
        ? initialPaymentMethod
        : existing?.paymentMethod;
    const resolvedNote =
      initialNote !== undefined ? initialNote : existing?.note;

    setStatus(resolvedInitialStatus === 'paid' ? 'paid' : defaultStatus);
    setPaidAt(resolvedPaidAt || getTodayLocalISO());
    setAmountText(
      String(typeof resolvedAmount === 'number' ? resolvedAmount : expectedAmount),
    );
    setPaymentMethod(resolvedMethod);
    setNote(resolvedNote || '');
    setCoverRemainingSemester(false);
  }, [
    isOpen,
    student,
    monthKey,
    expectedAmount,
    defaultStatus,
    initialStatus,
    initialPaidAt,
    initialAmountPaid,
    initialPaymentMethod,
    initialNote,
  ]);

  if (!isOpen || !student || !monthKey) return null;

  const currentIdx = semesterMonths.indexOf(monthKey);
  const remainingMonths =
    currentIdx >= 0 ? semesterMonths.slice(currentIdx + 1) : [];

  const parsedAmount = Math.max(
    0,
    Math.round((Number(amountText.replace(',', '.')) || 0) * 100) / 100,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'pending') {
      onSave(student.id, monthKey, { status: 'pending' });
      return;
    }

    const record: StudentPaymentRecord = {
      status: 'paid',
      paidAt: paidAt || getTodayLocalISO(),
      amountPaid: parsedAmount,
    };
    if (paymentMethod) {
      record.paymentMethod = paymentMethod;
    }
    if (note.trim()) {
      record.note = note.trim();
    }

    onSave(
      student.id,
      monthKey,
      record,
      !hideSemesterCashOption &&
        coverRemainingSemester &&
        isCashSemesterPackage &&
        remainingMonths.length > 0
        ? remainingMonths
        : undefined,
    );
  };

  const buildReceiptText = () => {
    const effectiveDate = formatDateBR(paidAt || getTodayLocalISO());
    const methodPart = paymentMethod ? ` via ${paymentMethod}` : '';
    const refLabel = customSubtitle || formatMonthLabelBR(monthKey);
    return `Recibo — ${student.name}: Pagamento referente a ${refLabel} (${formatCurrencyBRL(parsedAmount)})${methodPart}, pago em ${effectiveDate}. Obrigado!`;
  };

  const handleCopyReceipt = () => {
    onCopyReceipt(buildReceiptText());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {customTitle || 'Registrar / Editar pagamento'}
              </h2>
              <p className="text-xs text-stone-500">
                {student.name} • {customSubtitle || formatMonthLabelBR(monthKey)}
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
          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-stone-500 font-medium">
              {customPeriodLabel || semesterLabel}
            </span>
            <span className="font-bold text-stone-800">
              Previsto: {formatCurrencyBRL(expectedAmount)}
            </span>
          </div>

          {/* Situação Pago / Pendente */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Situação do pagamento
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={status === 'paid'}
                onClick={() => setStatus('paid')}
                className={`min-h-[44px] rounded-2xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  status === 'paid'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Pago (OK)</span>
              </button>

              <button
                type="button"
                aria-pressed={status === 'pending'}
                onClick={() => setStatus('pending')}
                className={`min-h-[44px] rounded-2xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  status === 'pending'
                    ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Pendente</span>
              </button>
            </div>
          </div>

          {status === 'paid' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Data do pagamento
                  </label>
                  <input
                    type="date"
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Valor pago (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Forma de pagamento (opcional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_METHODS.map((method) => {
                    const selected = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setPaymentMethod((prev) =>
                            prev === method ? undefined : method,
                          )
                        }
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          selected
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Observação (opcional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex: Parcela 2/6, pago em aula..."
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {!hideSemesterCashOption &&
                isCashSemesterPackage &&
                remainingMonths.length > 0 && (
                  <label className="flex items-start gap-2.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={coverRemainingSemester}
                      onChange={(e) => setCoverRemainingSemester(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-indigo-600 rounded shrink-0"
                    />
                    <span className="text-xs text-stone-700 leading-snug">
                      Marcar os demais meses do semestre ({remainingMonths.map(formatShortMonthPT).join(', ')}) como{' '}
                      <strong>quitados (À vista)</strong>
                    </span>
                  </label>
                )}

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={buildWhatsAppUrl(whatsapp ?? student.whatsapp, buildReceiptText())}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Enviar WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyReceipt}
                  className="min-h-[40px] rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-600" />
                  <span>Copiar recibo</span>
                </button>
              </div>
            </>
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
              Salvar pagamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface FamilyPaymentModalProps {
  isOpen: boolean;
  familyLabel: string;
  whatsapp?: string;
  memberNames: string[];
  memberCount: number;
  monthKey: string;
  semesterMonths: string[];
  semesterLabel: string;
  expectedAmount: number;
  initialStatus?: 'paid' | 'pending';
  initialPaidAt?: string;
  initialAmountPaid?: number;
  initialPaymentMethod?: PaymentMethod;
  initialNote?: string;
  isCashSemesterPackage?: boolean;
  onClose: () => void;
  onConfirm: (
    targetStatus: 'paid' | 'pending',
    paidAt: string,
    totalAmountPaid: number,
    paymentMethod?: PaymentMethod,
    note?: string,
    coverRemainingSemesterMonths?: string[],
  ) => void;
  onCopyReceipt: (text: string) => void;
}

export function FamilyPaymentModal({
  isOpen,
  familyLabel,
  whatsapp,
  memberNames,
  memberCount,
  monthKey,
  semesterMonths,
  semesterLabel,
  expectedAmount,
  initialStatus,
  initialPaidAt,
  initialAmountPaid,
  initialPaymentMethod,
  initialNote,
  isCashSemesterPackage = false,
  onClose,
  onConfirm,
  onCopyReceipt,
}: FamilyPaymentModalProps) {
  const [status, setStatus] = useState<'paid' | 'pending'>('paid');
  const [paidAt, setPaidAt] = useState<string>(() => getTodayLocalISO());
  const [amountText, setAmountText] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | undefined>(undefined);
  const [note, setNote] = useState<string>('');
  const [coverRemainingSemester, setCoverRemainingSemester] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStatus(initialStatus === 'paid' ? 'paid' : 'paid');
    setPaidAt(initialPaidAt || getTodayLocalISO());
    setAmountText(
      String(typeof initialAmountPaid === 'number' ? initialAmountPaid : expectedAmount),
    );
    setPaymentMethod(initialPaymentMethod);
    setNote(initialNote || '');
    setCoverRemainingSemester(false);
  }, [
    isOpen,
    monthKey,
    expectedAmount,
    initialStatus,
    initialPaidAt,
    initialAmountPaid,
    initialPaymentMethod,
    initialNote,
  ]);

  if (!isOpen) return null;

  const currentIdx = semesterMonths.indexOf(monthKey);
  const remainingMonths =
    currentIdx >= 0 ? semesterMonths.slice(currentIdx + 1) : [];

  const parsedAmount = Math.max(
    0,
    Math.round((Number(amountText.replace(',', '.')) || 0) * 100) / 100,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const coverMonths =
      status === 'paid' &&
      coverRemainingSemester &&
      isCashSemesterPackage &&
      remainingMonths.length > 0
        ? remainingMonths
        : undefined;
    onConfirm(
      status,
      paidAt || getTodayLocalISO(),
      parsedAmount,
      paymentMethod,
      note.trim() || undefined,
      coverMonths,
    );
  };

  const buildFamilyReceiptText = () => {
    const effectiveDate = formatDateBR(paidAt || getTodayLocalISO());
    const methodPart = paymentMethod ? ` via ${paymentMethod}` : '';
    const membersPart = memberNames.length > 0 ? ` (${memberNames.join(' e ')})` : '';
    return `Recibo — ${familyLabel}${membersPart}: Pagamento referente a ${formatMonthLabelBR(monthKey)} (${formatCurrencyBRL(parsedAmount)})${methodPart}, pago em ${effectiveDate}. Obrigado!`;
  };

  const handleCopyFamilyReceipt = () => {
    onCopyReceipt(buildFamilyReceiptText());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Pagamento da família
              </h2>
              <p className="text-xs text-stone-500">
                {familyLabel} • {formatMonthLabelBR(monthKey)}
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
          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-600 font-medium">
              {semesterLabel} • {memberCount} {memberCount === 1 ? 'aluno' : 'alunos'}
            </span>
            <span className="font-extrabold text-stone-900 shrink-0">
              Previsto: {formatCurrencyBRL(expectedAmount)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={status === 'paid'}
              onClick={() => setStatus('paid')}
              className={`min-h-[44px] rounded-2xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                status === 'paid'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Pago (OK)</span>
            </button>

            <button
              type="button"
              aria-pressed={status === 'pending'}
              onClick={() => setStatus('pending')}
              className={`min-h-[44px] rounded-2xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                status === 'pending'
                  ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Pendente</span>
            </button>
          </div>

          {status === 'paid' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Data do pagamento
                  </label>
                  <input
                    type="date"
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Valor total pago (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3 py-2 text-base sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Forma de pagamento (opcional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_METHODS.map((method) => {
                    const selected = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setPaymentMethod((prev) =>
                            prev === method ? undefined : method,
                          )
                        }
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          selected
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Observação (opcional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex: Parcela 2/6 da família, desconto irmão..."
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 px-3.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {isCashSemesterPackage && remainingMonths.length > 0 && (
                <label className="flex items-start gap-2.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={coverRemainingSemester}
                    onChange={(e) => setCoverRemainingSemester(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-indigo-600 rounded shrink-0"
                  />
                  <span className="text-xs text-stone-700 leading-snug">
                    Marcar os demais meses do semestre ({remainingMonths.map(formatShortMonthPT).join(', ')}) como{' '}
                    <strong>quitados (À vista)</strong>
                  </span>
                </label>
              )}

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={buildWhatsAppUrl(whatsapp, buildFamilyReceiptText())}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Enviar WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyFamilyReceipt}
                  className="min-h-[40px] rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-600" />
                  <span>Copiar recibo</span>
                </button>
              </div>
            </>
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
              Confirmar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
