import { Menu, Plus } from 'lucide-react';
import type { TabId } from '../types';

interface TopBarProps {
  activeTab: TabId;
  selectedMonth: string;
  availableMonths: Array<{ value: string; label: string }>;
  onChangeMonth: (month: string) => void;
  onNewTransaction: () => void;
  onOpenMobileMenu: () => void;
}

const TAB_TITLES: Record<TabId, string> = {
  overview: 'Visão Geral',
  transactions: 'Lançamentos',
  budgets: 'Orçamentos & Metas',
  datascience: 'Ciência de Dados',
  python: 'Código Python & BD',
};

export function TopBar({
  activeTab,
  selectedMonth,
  availableMonths,
  onChangeMonth,
  onNewTransaction,
  onOpenMobileMenu,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu lateral"
          className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
            FinanData
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {activeTab !== 'python' && (
          <select
            aria-label="Filtrar período"
            value={selectedMonth}
            onChange={(e) => onChangeMonth(e.target.value)}
            className="h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <option value="all">Todos os meses</option>
            {availableMonths.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={onNewTransaction}
          className="h-10 inline-flex items-center gap-2 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Novo Lançamento</span>
        </button>
      </div>
    </header>
  );
}
