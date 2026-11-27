import { useEffect, useState } from 'react';
import { Check, UserPlus, X } from 'lucide-react';
import type { DayOfWeek, InstrumentType, Student } from '../types';
import { DAYS_OF_WEEK, DURATION_OPTIONS, INSTRUMENT_TYPES } from '../utils/date';

export interface StudentFormValues {
  name: string;
  age: number | '';
  lessonTypes: InstrumentType[];
  dayOfWeek: DayOfWeek;
  time: string;
  durationMinutes: number;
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
  const [age, setAge] = useState<string>('');
  const [lessonTypes, setLessonTypes] = useState<InstrumentType[]>(['Violão']);
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('Quarta-feira');
  const [time, setTime] = useState('15:30');
  const [durationMinutes, setDurationMinutes] = useState<number>(40);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialStudent) {
      setName(initialStudent.name);
      setAge(initialStudent.age === '' ? '' : String(initialStudent.age));
      setLessonTypes(
        initialStudent.lessonTypes.length > 0
          ? initialStudent.lessonTypes
          : [initialStudent.lessonType],
      );
      setDayOfWeek(initialStudent.dayOfWeek);
      setTime(initialStudent.time || '15:30');
      setDurationMinutes(initialStudent.durationMinutes === 30 ? 30 : 40);
    } else {
      setName('');
      setAge('');
      setLessonTypes(['Violão']);
      setDayOfWeek('Quarta-feira');
      setTime('15:30');
      setDurationMinutes(40);
    }
    setError(null);
  }, [isOpen, initialStudent]);

  if (!isOpen) return null;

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

    const parsedAge = age.trim() === '' ? '' : Math.max(1, Math.min(120, Number(age) || 0));

    onSave(
      {
        name: name.trim(),
        age: parsedAge === 0 ? '' : parsedAge,
        lessonTypes,
        dayOfWeek,
        time: time || '15:00',
        durationMinutes,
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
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
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">Idade</label>
              <input
                type="number"
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Ex: 14"
                className="w-full min-h-[46px] rounded-2xl border border-stone-200 px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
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
