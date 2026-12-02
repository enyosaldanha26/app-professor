import { useEffect, useMemo, useState } from 'react';
import { Cake, Calendar, Check, Phone, UserPlus, X } from 'lucide-react';
import type { DayOfWeek, InstrumentType, PaymentPlan, Student } from '../types';
import {
  DAYS_OF_WEEK,
  DURATION_OPTIONS,
  INSTRUMENT_TYPES,
  MONTH_NAMES_PT,
  PLAN_SHORT_LABELS,
  calculateAgeFromBirthDate,
  formatTimeWithTeacher,
  getCurrentMonthKey,
  getTodayLocalISO,
} from '../utils/date';

export interface StudentFormValues {
  name: string;
  whatsapp: string;
  birthDate: string;
  age: number | '';
  startedMonth: string;
  lessonTypes: InstrumentType[];
  dayOfWeek: DayOfWeek;
  time: string;
  durationMinutes: number;
  plan: PaymentPlan;
}

interface StudentFormModalProps {
  isOpen: boolean;
  initialStudent?: Student | null;
  onClose: () => void;
  onSave: (values: StudentFormValues, existingId?: string) => void;
}

export function StudentFormModal({
  isOpen,
  initialStudent,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [startMonthNum, setStartMonthNum] = useState('01');
  const [startYearNum, setStartYearNum] = useState('2026');
  const [lessonTypes, setLessonTypes] = useState<InstrumentType[]>(['Violão']);
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('Quarta-feira');
  const [time, setTime] = useState('15:30');
  const [durationMinutes, setDurationMinutes] = useState<number>(40);
  const [plan, setPlan] = useState<PaymentPlan>('Pacote Semestral');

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
      setWhatsapp(initialStudent.whatsapp || '');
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
      setDurationMinutes(initialStudent.durationMinutes === 30 ? 30 : 40);
      setPlan(initialStudent.billing?.plan || 'Pacote Semestral');
    } else {
      setName('');
      setWhatsapp('');
      setBirthDate('');
      setStartYearNum(curY);
      setStartMonthNum(curM);
      setLessonTypes(['Violão']);
      setDayOfWeek('Quarta-feira');
      setTime('15:30');
      setDurationMinutes(40);
      setPlan('Pacote Semestral');
    }
    setError(null);
  }, [isOpen, initialStudent]);

  if (!isOpen) return null;

  const startedMonthISO = `${startYearNum}-${startMonthNum}`;
  const liveAge = calculateAgeFromBirthDate(birthDate);
  const displayAgePreview =
    liveAge !== '' ? liveAge : initialStudent?.age ?? '';
  const tenurePreview = formatTimeWithTeacher(startedMonthISO);

  const toggleLessonType = (type: InstrumentType) => {
    setError(null);
    setLessonTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    );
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

    onSave(
      {
        name: name.trim(),
        whatsapp: whatsapp.trim(),
        birthDate,
        age: finalAge,
        startedMonth: startedMonthISO,
        lessonTypes,
        dayOfWeek,
        time: time || '15:00',
        durationMinutes,
        plan,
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

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 mb-1.5">
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp (aluno ou responsável)</span>
            </label>
            <input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Ex: (11) 99999-9999"
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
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
                    onClick={() => setDurationMinutes(mins)}
                    className={`min-h-[44px] rounded-2xl text-sm font-semibold border transition cursor-pointer ${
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

          {/* Pacote do aluno */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">
              Pacote do aluno
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PLAN_SHORT_LABELS.map((item) => {
                const selected = plan === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPlan(item.value)}
                    className={`min-h-[44px] px-2 py-2 rounded-2xl text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-stone-400">
            Os valores do pacote e vencimento são configurados na aba <strong>Pagamento</strong>.
          </p>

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
