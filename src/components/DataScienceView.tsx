import { AlertTriangle, LineChart as LineChartIcon, Sigma, TrendingDown, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
} from 'recharts';
import type { AnalyticsResponse } from '../types';
import { formatBRL, formatBRLCompact, formatDateBR, formatPct } from '../utils/formatters';

interface DataScienceViewProps {
  analytics: AnalyticsResponse | null;
  loading: boolean;
}

export function DataScienceView({ analytics, loading }: DataScienceViewProps) {
  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="h-32 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (!analytics) return null;

  const { statistics, forecast, monthlySeries, outliers } = analytics;

  const chartData = [
    ...monthlySeries.map((m) => ({
      label: m.label,
      expense: m.expense,
      movingAvg: m.movingAvgExpense,
      trend: m.trendExpense,
      projected: null as number | null,
    })),
    ...(monthlySeries.length >= 2
      ? [
          {
            label: `${forecast.nextMonthLabel} (Prev.)`,
            expense: null as number | null,
            movingAvg: null as number | null,
            trend: forecast.projectedExpense,
            projected: forecast.projectedExpense,
          },
        ]
      : []),
  ];

  const trendLabel =
    forecast.trendDirection === 'alta'
      ? 'Tendência de alta nos gastos'
      : forecast.trendDirection === 'queda'
      ? 'Tendência de redução nos gastos'
      : 'Comportamento estável';

  return (
    <div className="space-y-6">
      {/* Statistical Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Média e Mediana (Despesas)</span>
            <Sigma className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatBRL(statistics.mean)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Mediana (Q2): <span className="font-mono tabular-nums">{formatBRL(statistics.median)}</span>
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Dispersão (Desvio Padrão)</span>
            <LineChartIcon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatBRL(statistics.stdDev)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Coef. Variação: <span className="font-mono tabular-nums">{formatPct(statistics.cv)}</span>
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Quartis e Limite Tukey (IQR)</span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatBRL(statistics.iqrUpperFence)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Q1: <span className="font-mono tabular-nums">{formatBRL(statistics.q1)}</span> · Q3:{' '}
            <span className="font-mono tabular-nums">{formatBRL(statistics.q3)}</span>
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Projeção ({forecast.nextMonthLabel})</span>
            {forecast.expenseSlope > 0 ? (
              <TrendingUp className="w-4 h-4 text-red-600 dark:text-red-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-green-600 dark:text-green-400" />
            )}
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatBRL(forecast.projectedExpense)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {trendLabel} (R² = <span className="font-mono tabular-nums">{forecast.expenseRSquared}</span>)
          </p>
        </div>
      </section>

      {/* Regression & Moving Average Chart */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Série Temporal, Média Móvel e Regressão Linear de Despesas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Modelo preditivo por mínimos quadrados ordinários com projeção para {forecast.nextMonthLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-700 dark:bg-slate-400 inline-block" />
              Gasto Real
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
              Previsto ({forecast.nextMonthLabel})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-700 dark:bg-teal-400 inline-block" />
              Média Móvel (3m)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-red-600 inline-block" />
              Regressão Linear
            </span>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v) => formatBRLCompact(Number(v))}
                tick={{ fontSize: 12, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={76}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => {
                  const labels: Record<string, string> = {
                    expense: 'Despesa Realizada',
                    projected: 'Despesa Projetada',
                    movingAvg: 'Média Móvel (3 meses)',
                    trend: 'Tendência Linear',
                  };
                  const key = String(name);
                  return [formatBRL(Number(value)), labels[key] || key];
                }}
                contentStyle={{
                  borderRadius: '0.5rem',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="expense" name="expense" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="projected" name="projected" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Line
                type="monotone"
                dataKey="movingAvg"
                name="movingAvg"
                stroke="#0F766E"
                strokeWidth={2.25}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                type="linear"
                dataKey="trend"
                name="trend"
                stroke="#DC2626"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Receita projetada ({forecast.nextMonthLabel}):</span>
            <p className="font-mono tabular-nums font-semibold text-green-600 dark:text-green-400 mt-0.5">
              {formatBRL(forecast.projectedIncome)}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Despesa projetada ({forecast.nextMonthLabel}):</span>
            <p className="font-mono tabular-nums font-semibold text-red-600 dark:text-red-400 mt-0.5">
              {formatBRL(forecast.projectedExpense)}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Saldo líquido estimado:</span>
            <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {formatBRL(forecast.projectedNet)}
            </p>
          </div>
        </div>
      </section>

      {/* Outliers & Anomaly Detection Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Detecção Estatística de Anomalias (Outliers em Despesas)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Registros sinalizados por Z-Score (≥ 1,5σ acima da média) ou regra interquartil de Tukey (acima de{' '}
            <span className="font-mono tabular-nums">{formatBRL(statistics.iqrUpperFence)}</span>)
          </p>
        </div>

        {outliers.length === 0 ? (
          <div className="py-10 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhuma despesa fora da curva foi detectada no período selecionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-2.5 px-6">Data</th>
                  <th className="py-2.5 px-4">Lançamento</th>
                  <th className="py-2.5 px-4">Categoria</th>
                  <th className="py-2.5 px-4">Método de Detecção</th>
                  <th className="py-2.5 px-4 text-right">Z-Score</th>
                  <th className="py-2.5 px-4 text-right">Acima da Média</th>
                  <th className="py-2.5 px-6 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {outliers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-6 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateBR(o.occurred_on)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {o.title}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {o.category_name}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {o.method}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-200">
                      +{o.zScore.toFixed(2).replace('.', ',')}σ
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-red-600 dark:text-red-400">
                      +{o.deviationPct.toFixed(1).replace('.', ',')}%
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                      {formatBRL(o.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
