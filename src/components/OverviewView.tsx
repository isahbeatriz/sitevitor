import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsResponse, TabId, Transaction } from '../types';
import { formatBRL, formatBRLCompact, formatDateBR, formatPct } from '../utils/formatters';

interface OverviewViewProps {
  analytics: AnalyticsResponse | null;
  recentTransactions: Transaction[];
  loading: boolean;
  onNavigate: (tab: TabId) => void;
  onNewTransaction: () => void;
}

export function OverviewView({
  analytics,
  recentTransactions,
  loading,
  onNavigate,
  onNewTransaction,
}: OverviewViewProps) {
  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (!analytics) return null;

  const { kpis, monthlySeries, categoryBreakdown, outliers } = analytics;
  const expenseCategories = categoryBreakdown
    .filter((c) => c.type === 'despesa' && c.total > 0)
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <section aria-label="Indicadores principais" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Saldo Líquido</span>
            <Wallet className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight ${
              kpis.netBalance >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatBRL(kpis.netBalance)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {kpis.transactionCount} lançamentos no período
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Receitas Totais</span>
            <ArrowUpRight className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-green-600 dark:text-green-400">
            {formatBRL(kpis.totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Entradas confirmadas e previstas
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Despesas Totais</span>
            <ArrowDownRight className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-red-600 dark:text-red-400">
            {formatBRL(kpis.totalExpense)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Ticket médio: <span className="font-mono tabular-nums">{formatBRL(kpis.avgExpenseTicket)}</span>
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Taxa de Poupança</span>
            <TrendingUp className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {formatPct(kpis.savingsRate)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {outliers.length > 0
              ? `${outliers.length} anomalia(s) detectada(s)`
              : 'Gastos dentro do padrão estatístico'}
          </p>
        </div>
      </section>

      {/* Main Chart + Category Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Evolução Mensal de Receitas e Despesas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comparativo histórico com saldo líquido mensal e linha de tendência
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-green-600 inline-block" />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                Despesas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-teal-700 dark:bg-teal-400 inline-block" />
                Saldo
              </span>
            </div>
          </div>

          {monthlySeries.length === 0 ? (
            <div className="h-72 flex flex-col items-center justify-center text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhum dado registrado para gerar a série temporal.
              </p>
              <button
                type="button"
                onClick={onNewTransaction}
                className="mt-3 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Cadastrar Primeiro Lançamento
              </button>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatBRLCompact(Number(v))}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={76}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => {
                      const labelMap: Record<string, string> = {
                        income: 'Receitas',
                        expense: 'Despesas',
                        net: 'Saldo do Mês',
                      };
                      const key = String(name);
                      return [formatBRL(Number(value)), labelMap[key] || key];
                    }}
                    contentStyle={{
                      borderRadius: '0.5rem',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="income" name="income" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="expense" name="expense" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="net"
                    stroke="#0F766E"
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: '#0F766E' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="xl:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Despesas por Categoria
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Ajustar metas
              </button>
            </div>

            {expenseCategories.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                Sem despesas registradas neste período.
              </p>
            ) : (
              <div className="space-y-4">
                {expenseCategories.slice(0, 6).map((cat) => (
                  <div key={cat.categoryId}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {cat.categoryName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0 ml-2">
                        {formatBRL(cat.total)} · {formatPct(cat.sharePct)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, cat.sharePct)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {kpis.topExpenseCategory && (
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              Maior concentração em{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {kpis.topExpenseCategory.name}
              </span>{' '}
              ({formatPct(kpis.topExpenseCategory.sharePct)} do total gasto).
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Últimos Lançamentos Registrados
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Movimentações mais recentes armazenadas no banco SQLite
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Gerenciar todos</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-2.5 px-6">Data</th>
                <th className="py-2.5 px-4">Descrição</th>
                <th className="py-2.5 px-4">Categoria</th>
                <th className="py-2.5 px-4">Situação</th>
                <th className="py-2.5 px-6 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {recentTransactions.slice(0, 6).map((t) => (
                <tr
                  key={t.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-3 px-6 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatDateBR(t.occurred_on)}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                    {t.title}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {t.category_name} · {t.payment_method}
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap">
                    {t.status === 'confirmado' ? (
                      <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirmado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" />
                        Pendente
                      </span>
                    )}
                  </td>
                  <td
                    className={`py-3 px-6 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                      t.type === 'receita'
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {t.type === 'receita' ? '+' : '-'} {formatBRL(t.amount)}
                  </td>
                </tr>
              ))}
              {recentTransactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Nenhum lançamento encontrado para este período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
