export type TabId = 'overview' | 'transactions' | 'budgets' | 'datascience' | 'python';

export type TransactionType = 'receita' | 'despesa';
export type TransactionStatus = 'confirmado' | 'pendente';

export interface Category {
  id: number;
  name: string;
  type: TransactionType;
  monthly_budget: number;
  color: string;
  transaction_count?: number;
  total_amount?: number;
}

export interface Transaction {
  id: number;
  title: string;
  amount: number;
  type: TransactionType;
  category_id: number;
  category_name: string;
  category_color: string;
  occurred_on: string;
  payment_method: string;
  status: TransactionStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface MonthlySeriesPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  net: number;
  cumulativeNet: number;
  movingAvgExpense: number;
  trendExpense: number;
  isForecast: boolean;
}

export interface CategoryBreakdownItem {
  categoryId: number;
  categoryName: string;
  type: TransactionType;
  color: string;
  total: number;
  monthlyBudget: number;
  effectiveBudget: number;
  budgetUsagePct: number;
  sharePct: number;
  transactionCount: number;
}

export interface OutlierItem {
  id: number;
  title: string;
  amount: number;
  category_name: string;
  occurred_on: string;
  zScore: number;
  deviationPct: number;
  method: string;
  flagged: boolean;
}

export interface AnalyticsResponse {
  period: string;
  availableMonths: Array<{ value: string; label: string }>;
  tableCounts: {
    categoriesCount: number;
    transactionsCount: number;
  };
  kpis: {
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    savingsRate: number;
    transactionCount: number;
    expenseCount: number;
    pendingCount: number;
    avgExpenseTicket: number;
    topExpenseCategory: {
      name: string;
      total: number;
      sharePct: number;
    } | null;
  };
  statistics: {
    mean: number;
    median: number;
    stdDev: number;
    variance: number;
    q1: number;
    q3: number;
    iqr: number;
    iqrUpperFence: number;
    min: number;
    max: number;
    cv: number;
  };
  forecast: {
    nextMonth: string;
    nextMonthLabel: string;
    projectedExpense: number;
    projectedIncome: number;
    projectedNet: number;
    expenseSlope: number;
    expenseRSquared: number;
    trendDirection: 'alta' | 'queda' | 'estavel';
  };
  monthlySeries: MonthlySeriesPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  outliers: OutlierItem[];
}
