import type { ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
  CalendarDays,
  ClipboardList,
  Cloud,
  CloudOff,
  Loader2,
  Moon,
  Music,
  Music2,
  Smartphone,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import type { ActiveTab, AppTheme, SyncStatus } from '../types';

interface LayoutProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  studentCount: number;
  planningCount?: number;
  songCount: number;
  user: User | null;
  syncStatus: SyncStatus;
  theme: AppTheme;
  onToggleTheme: () => void;
  onOpenAccount: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof Users;
}> = [
  { id: 'alunos', label: 'Alunos', icon: Users },
  { id: 'planejamento', label: 'Planejamento', icon: ClipboardList },
  { id: 'musicas', label: 'Músicas', icon: Music },
  { id: 'calendario', label: 'Calendário', icon: CalendarDays },
  { id: 'pagamento', label: 'Pagamento', icon: Wallet },
];

function SyncBadge({ syncStatus, isCloud }: { syncStatus: SyncStatus; isCloud: boolean }) {
  if (!isCloud) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-600">
        <Smartphone className="w-3 h-3 text-amber-600" />
        Local
      </span>
    );
  }

  if (syncStatus === 'syncing') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
        <Loader2 className="w-3 h-3 animate-spin" />
        Salvando
      </span>
    );
  }

  if (syncStatus === 'error' || syncStatus === 'offline') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
        <CloudOff className="w-3 h-3" />
        Offline
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
      <Cloud className="w-3 h-3" />
      Nuvem
    </span>
  );
}

export function Layout({
  activeTab,
  onTabChange,
  studentCount,
  planningCount = 0,
  songCount,
  user,
  syncStatus,
  theme,
  onToggleTheme,
  onOpenAccount,
  children,
}: LayoutProps) {
  const isCloud = Boolean(user);

  const getCountForTab = (tab: ActiveTab): number | null => {
    if (tab === 'alunos') return studentCount;
    if (tab === 'planejamento') return planningCount > 0 ? planningCount : null;
    if (tab === 'musicas') return songCount;
    return null;
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5] text-stone-900 flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-white border-r border-stone-200/80 z-30">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-stone-100">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white flex items-center justify-center shadow-xs">
            <Music2 className="w-5 h-5" />
          </div>
          <div>
            <p className="font-extrabold text-base leading-tight text-stone-900">
              Gestor de Aulas
            </p>
            <p className="text-xs text-stone-500 mt-0.5">Aulas de Música</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const count = getCountForTab(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs'
                    : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-5 h-5 ${active ? 'text-amber-600' : 'text-stone-400'}`} />
                  {item.label}
                </span>
                {count !== null && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      active ? 'bg-amber-200/70 text-amber-900' : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-stone-100 space-y-2.5">
          <div className="px-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-400">Armazenamento</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
                title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
                className="w-7 h-7 rounded-full border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-600 flex items-center justify-center cursor-pointer transition"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>
              <SyncBadge syncStatus={syncStatus} isCloud={isCloud} />
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAccount}
            className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-stone-100 transition text-left cursor-pointer"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Conta'}
                className="w-9 h-9 rounded-full object-cover border border-stone-200"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-800 font-bold text-sm flex items-center justify-center shrink-0">
                {user ? (user.displayName || user.email || 'P')[0].toUpperCase() : 'L'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-stone-900 truncate">
                {user ? user.displayName || 'Minha Conta' : 'Modo Local'}
              </p>
              <p className="text-xs text-stone-500 truncate">
                {user ? user.email : 'Backup e Google'}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Top Header Mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-stone-200/80 pt-safe">
        <div className="h-14 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white flex items-center justify-center shadow-xs">
              <Music2 className="w-4 h-4" />
            </div>
            <span className="font-extrabold text-base tracking-tight text-stone-900">
              Gestor de Aulas
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <SyncBadge syncStatus={syncStatus} isCloud={isCloud} />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              className="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 flex items-center justify-center cursor-pointer transition"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Conta e backup"
              className="w-9 h-9 rounded-full overflow-hidden border border-stone-200 bg-white flex items-center justify-center cursor-pointer"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Conta'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-xs font-bold text-amber-800">
                  {user ? (user.displayName || user.email || 'P')[0].toUpperCase() : 'L'}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6">{children}</div>
      </main>

      {/* Bottom Tab Bar Mobile */}
      <nav
        aria-label="Abas principais"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] px-0.5 transition cursor-pointer ${
                  active ? 'text-amber-700' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <div
                  className={`px-2 py-1 rounded-full transition ${
                    active ? 'bg-amber-100/90' : 'bg-transparent'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                </div>
                <span
                  className={`text-[10px] leading-none truncate max-w-full px-0.5 ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
