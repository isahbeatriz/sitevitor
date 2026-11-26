import type Database from 'better-sqlite3';

export interface TransactionRow {
  id: number;
  title: string;
  amount: number;
  type: 'receita' | 'despesa';
  category_id: number;
  category_name: string;
  category_color: string;
  occurred_on: string;
  payment_method: string;
  status: 'confirmado' | 'pendente';
  notes: string;
  created_at: string;
  updated_at: string;
}

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_NAMES[idx] ?? m}/${y}`;
}

function nextMonthKey(ym: string): string {
  const [yStr, mStr] = ym.split('-');
  let y = Number(yStr);
  let m = Number(mStr) + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

function linearRegression(values: number[]): {
  slope: number;
  intercept: number;
  rSquared: number;
  nextValue: number;
} {
  const n = values.length;
  if (n === 0) return { slope: 0, intercept: 0, rSquared: 0, nextValue: 0 };
  if (n === 1) return { slope: 0, intercept: values[0], rSquared: 1, nextValue: values[0] };

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }

  const denom = n * sumXX - sumX * sumX;
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * i + intercept;
    ssTot += (values[i] - meanY) ** 2;
    ssRes += (values[i] - pred) ** 2;
  }
  const rSquared = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
  const nextValue = Math.max(0, slope * n + intercept);

  return { slope, intercept, rSquared, nextValue };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeAnalytics(db: Database.Database, monthFilter: string) {
  const hasMonth = Boolean(monthFilter && monthFilter !== 'all');

  const baseWhere = hasMonth ? `WHERE substr(t.occurred_on, 1, 7) = ?` : '';
  const params = hasMonth ? [monthFilter] : [];

  const rows = db
    .prepare(
      `
      SELECT t.*, c.name AS category_name, c.color AS category_color
      FROM transactions t
      JOIN categories c ON c.id = t.category_id
      ${baseWhere}
      ORDER BY t.occurred_on DESC, t.id DESC
    `
    )
    .all(...params) as TransactionRow[];

  let totalIncome = 0;
  let totalExpense = 0;
  let pendingCount = 0;
  const expenseAmounts: number[] = [];

  for (const r of rows) {
    if (r.status === 'pendente') pendingCount++;
    if (r.type === 'receita') {
      totalIncome += r.amount;
    } else {
      totalExpense += r.amount;
      expenseAmounts.push(r.amount);
    }
  }

  const netBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  // Descriptive statistics on expenses
  const sortedExp = [...expenseAmounts].sort((a, b) => a - b);
  const expCount = sortedExp.length;
  const expMean = expCount > 0 ? totalExpense / expCount : 0;
  const expMedian = quantile(sortedExp, 0.5);
  const q1 = quantile(sortedExp, 0.25);
  const q3 = quantile(sortedExp, 0.75);
  const iqr = q3 - q1;

  const variance =
    expCount > 1
      ? sortedExp.reduce((acc, v) => acc + (v - expMean) ** 2, 0) / (expCount - 1)
      : 0;
  const stdDev = Math.sqrt(variance);
  const cv = expMean > 0 ? (stdDev / expMean) * 100 : 0;

  // Outlier / anomaly detection on expense transactions
  const iqrUpperFence = q3 + 1.5 * iqr;
  const outliers = rows
    .filter((r) => r.type === 'despesa' && expCount >= 4)
    .map((r) => {
      const zScore = stdDev > 0 ? (r.amount - expMean) / stdDev : 0;
      const isIqrOutlier = iqr > 0 && r.amount > iqrUpperFence;
      const isZOutlier = zScore >= 1.5;
      const deviationPct = expMean > 0 ? ((r.amount - expMean) / expMean) * 100 : 0;
      return {
        id: r.id,
        title: r.title,
        amount: r.amount,
        category_name: r.category_name,
        occurred_on: r.occurred_on,
        zScore: Number(zScore.toFixed(2)),
        deviationPct: Number(deviationPct.toFixed(1)),
        method:
          isZOutlier && isIqrOutlier
            ? 'Z-Score & IQR'
            : isZOutlier
            ? 'Z-Score (≥ 1.5σ)'
            : isIqrOutlier
            ? 'Tukey IQR'
            : '',
        flagged: isZOutlier || isIqrOutlier,
      };
    })
    .filter((item) => item.flagged)
    .sort((a, b) => b.zScore - a.zScore);

  // Category breakdown (for selected period)
  const categoriesAll = db
    .prepare('SELECT id, name, type, monthly_budget, color FROM categories ORDER BY type DESC, name ASC')
    .all() as Array<{
    id: number;
    name: string;
    type: 'receita' | 'despesa';
    monthly_budget: number;
    color: string;
  }>;

  const monthsCountRow = db
    .prepare(`SELECT COUNT(DISTINCT substr(occurred_on, 1, 7)) AS cnt FROM transactions ${hasMonth ? 'WHERE substr(occurred_on, 1, 7) = ?' : ''}`)
    .get(...params) as { cnt: number };
  const activeMonths = Math.max(1, monthsCountRow.cnt || 1);

  const catAgg = new Map<number, { total: number; count: number }>();
  for (const r of rows) {
    const prev = catAgg.get(r.category_id) ?? { total: 0, count: 0 };
    catAgg.set(r.category_id, { total: prev.total + r.amount, count: prev.count + 1 });
  }

  const categoryBreakdown = categoriesAll.map((c) => {
    const agg = catAgg.get(c.id) ?? { total: 0, count: 0 };
    const effectiveBudget = c.monthly_budget * (hasMonth ? 1 : activeMonths);
    const budgetUsagePct =
      c.type === 'despesa' && effectiveBudget > 0 ? (agg.total / effectiveBudget) * 100 : 0;
    const sharePct =
      c.type === 'despesa' && totalExpense > 0
        ? (agg.total / totalExpense) * 100
        : c.type === 'receita' && totalIncome > 0
        ? (agg.total / totalIncome) * 100
        : 0;

    return {
      categoryId: c.id,
      categoryName: c.name,
      type: c.type,
      color: c.color,
      total: Number(agg.total.toFixed(2)),
      monthlyBudget: c.monthly_budget,
      effectiveBudget: Number(effectiveBudget.toFixed(2)),
      budgetUsagePct: Number(budgetUsagePct.toFixed(1)),
      sharePct: Number(sharePct.toFixed(1)),
      transactionCount: agg.count,
    };
  });

  // Always compute full monthly series across all data for trend / regression
  const monthlyRaw = db
    .prepare(
      `
      SELECT
        substr(occurred_on, 1, 7) AS month,
        SUM(CASE WHEN type = 'receita' THEN amount ELSE 0 END) AS income,
        SUM(CASE WHEN type = 'despesa' THEN amount ELSE 0 END) AS expense
      FROM transactions
      GROUP BY substr(occurred_on, 1, 7)
      ORDER BY month ASC
    `
    )
    .all() as Array<{ month: string; income: number; expense: number }>;

  let cumulativeNet = 0;
  const expenseValues = monthlyRaw.map((m) => m.expense);
  const incomeValues = monthlyRaw.map((m) => m.income);
  const expReg = linearRegression(expenseValues);
  const incReg = linearRegression(incomeValues);

  const monthlySeries = monthlyRaw.map((m, idx) => {
    const net = m.income - m.expense;
    cumulativeNet += net;
    const windowStart = Math.max(0, idx - 2);
    const windowSlice = expenseValues.slice(windowStart, idx + 1);
    const movingAvgExpense =
      windowSlice.reduce((a, b) => a + b, 0) / windowSlice.length;
    const trendExpense = Math.max(0, expReg.slope * idx + expReg.intercept);

    return {
      month: m.month,
      label: formatMonthLabel(m.month),
      income: Number(m.income.toFixed(2)),
      expense: Number(m.expense.toFixed(2)),
      net: Number(net.toFixed(2)),
      cumulativeNet: Number(cumulativeNet.toFixed(2)),
      movingAvgExpense: Number(movingAvgExpense.toFixed(2)),
      trendExpense: Number(trendExpense.toFixed(2)),
      isForecast: false,
    };
  });

  const lastMonthKey = monthlyRaw.length > 0 ? monthlyRaw[monthlyRaw.length - 1].month : '2026-11';
  const forecastMonthKey = nextMonthKey(lastMonthKey);
  const forecastLabel = formatMonthLabel(forecastMonthKey);

  const topExpenseCat = categoryBreakdown
    .filter((c) => c.type === 'despesa' && c.total > 0)
    .sort((a, b) => b.total - a.total)[0] ?? null;

  const availableMonths = monthlyRaw.map((m) => ({
    value: m.month,
    label: formatMonthLabel(m.month),
  }));

  const tableCounts = db
    .prepare(
      `
      SELECT
        (SELECT COUNT(*) FROM categories) AS categoriesCount,
        (SELECT COUNT(*) FROM transactions) AS transactionsCount
    `
    )
    .get() as { categoriesCount: number; transactionsCount: number };

  return {
    period: monthFilter || 'all',
    availableMonths,
    tableCounts,
    kpis: {
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpense: Number(totalExpense.toFixed(2)),
      netBalance: Number(netBalance.toFixed(2)),
      savingsRate: Number(savingsRate.toFixed(1)),
      transactionCount: rows.length,
      expenseCount: expCount,
      pendingCount,
      avgExpenseTicket: Number(expMean.toFixed(2)),
      topExpenseCategory: topExpenseCat
        ? { name: topExpenseCat.categoryName, total: topExpenseCat.total, sharePct: topExpenseCat.sharePct }
        : null,
    },
    statistics: {
      mean: Number(expMean.toFixed(2)),
      median: Number(expMedian.toFixed(2)),
      stdDev: Number(stdDev.toFixed(2)),
      variance: Number(variance.toFixed(2)),
      q1: Number(q1.toFixed(2)),
      q3: Number(q3.toFixed(2)),
      iqr: Number(iqr.toFixed(2)),
      iqrUpperFence: Number(iqrUpperFence.toFixed(2)),
      min: sortedExp[0] ?? 0,
      max: sortedExp[sortedExp.length - 1] ?? 0,
      cv: Number(cv.toFixed(1)),
    },
    forecast: {
      nextMonth: forecastMonthKey,
      nextMonthLabel: forecastLabel,
      projectedExpense: Number(expReg.nextValue.toFixed(2)),
      projectedIncome: Number(incReg.nextValue.toFixed(2)),
      projectedNet: Number((incReg.nextValue - expReg.nextValue).toFixed(2)),
      expenseSlope: Number(expReg.slope.toFixed(2)),
      expenseRSquared: Number(expReg.rSquared.toFixed(3)),
      trendDirection:
        expReg.slope > 35 ? 'alta' : expReg.slope < -35 ? 'queda' : 'estavel',
    },
    monthlySeries,
    categoryBreakdown,
    outliers,
  };
}
