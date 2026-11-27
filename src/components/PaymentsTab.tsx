import { CheckCircle2, Clock3, Users, Wallet } from 'lucide-react';
import type { Student } from '../types';

interface PaymentsTabProps {
  students: Student[];
}

export function PaymentsTab({ students }: PaymentsTabProps) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Pagamento</h1>
        <p className="text-sm text-stone-500">
          Controle financeiro dos seus alunos particulares
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-stone-200/80 p-6 shadow-2xs space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Pronto para a próxima etapa
            </span>
            <h2 className="text-lg font-bold text-stone-900 mt-1.5">
              Módulo de Mensalidades em preparação
            </h2>
            <p className="text-sm text-stone-600 mt-1 leading-relaxed">
              Deixamos esta aba reservada no seu menu principal para o próximo passo, quando vamos
              definir juntos como você cobra suas aulas (mensalidade fixa ou por aula).
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-600" />
            <span className="text-sm font-semibold text-stone-700">
              Alunos ativos vinculados
            </span>
          </div>
          <span className="text-lg font-extrabold text-stone-900">{students.length}</span>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            O que poderemos colocar aqui depois
          </p>
          <ul className="space-y-2 text-sm text-stone-700">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Valor da mensalidade ou pacote de aulas por aluno</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Marcação rápida de Pago / Pendente por mês</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Clock3 className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Dia de vencimento e resumo do total recebido no mês</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
