import { useCallback, useEffect, useState } from 'react';
import type { AnalyticsResponse, Category, TabId, Transaction } from './types';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { DataScienceView } from './components/DataScienceView';
import { PythonProjectView } from './components/PythonProjectView';
import { TransactionModal } from './components/TransactionModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const loadAllData = useCallback(async (monthParam: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = monthParam !== 'all' ? `?month=${encodeURIComponent(monthParam)}` : '';
      const [txRes, catRes, analyticsRes] = await Promise.all([
        fetch(`/api/transactions${qs}`),
        fetch(`/api/categories${qs}`),
        fetch(`/api/analytics${qs}`),
      ]);

      if (!txRes.ok || !catRes.ok || !analyticsRes.ok) {
        throw new Error('Falha ao carregar os dados do banco SQLite.');
      }

      const [txData, catData, analyticsData] = await Promise.all([
        txRes.json(),
        catRes.json(),
        analyticsRes.json(),
      ]);

      setTransactions(txData.transactions ?? []);
      setCategories(catData.categories ?? []);
      setAnalytics(analyticsData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao conectar com o servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData(selectedMonth);
  }, [selectedMonth, loadAllData]);

  const handleOpenNewModal = () => {
    setEditingTx(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalOpen(true);
  };

  const handleDeleteTransaction = async (id: number) => {
    const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErrorMsg(data.error || 'Erro ao excluir lançamento.');
      return;
    }
    await loadAllData(selectedMonth);
  };

  const handleResetDemo = async () => {
    const res = await fetch('/api/reset-demo', { method: 'POST' });
    if (res.ok) {
      setSelectedMonth('all');
      await loadAllData('all');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onResetDemo={handleResetDemo}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        counts={analytics?.tableCounts ?? { categoriesCount: categories.length, transactionsCount: transactions.length }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeTab={activeTab}
          selectedMonth={selectedMonth}
          availableMonths={analytics?.availableMonths ?? []}
          onChangeMonth={setSelectedMonth}
          onNewTransaction={handleOpenNewModal}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {errorMsg && (
            <div
              role="alert"
              className="mb-6 px-4 py-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-4"
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => loadAllData(selectedMonth)}
                className="text-xs font-semibold underline shrink-0"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              analytics={analytics}
              recentTransactions={transactions}
              loading={loading}
              onNavigate={setActiveTab}
              onNewTransaction={handleOpenNewModal}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              categories={categories}
              loading={loading}
              onEdit={handleOpenEditModal}
              onDelete={handleDeleteTransaction}
              onNewTransaction={handleOpenNewModal}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              categories={categories}
              analytics={analytics}
              onRefresh={() => loadAllData(selectedMonth)}
            />
          )}

          {activeTab === 'datascience' && (
            <DataScienceView analytics={analytics} loading={loading} />
          )}

          {activeTab === 'python' && (
            <PythonProjectView
              counts={analytics?.tableCounts ?? { categoriesCount: categories.length, transactionsCount: transactions.length }}
            />
          )}
        </main>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        editingTransaction={editingTx}
        categories={categories}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadAllData(selectedMonth)}
      />
    </div>
  );
}
