import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import type { AnalyticsResponse, Category, TransactionType } from '../types';
import { formatBRL, formatPct } from '../utils/formatters';

interface BudgetsViewProps {
  categories: Category[];
  analytics: AnalyticsResponse | null;
  onRefresh: () => Promise<void>;
}

const COLOR_SWATCHES = ['#0F766E', '#D97706', '#2563EB', '#DC2626', '#4F46E5', '#7C3AED', '#16A34A', '#475569'];

export function BudgetsView({ categories, analytics, onRefresh }: BudgetsViewProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('despesa');
  const [budget, setBudget] = useState('500');
  const [color, setColor] = useState('#0F766E');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editBudget, setEditBudget] = useState('');
  const [editName, setEditName] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const breakdownMap = new Map(
    (analytics?.categoryBreakdown ?? []).map((b) => [b.categoryId, b])
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setActionMsg('');
    if (!name.trim()) {
      setError('Informe o nome da categoria.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          type,
          monthly_budget: type === 'despesa' ? Number(budget) || 0 : 0,
          color,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível criar categoria.');
        return;
      }
      setName('');
      setBudget('500');
      setActionMsg('Categoria cadastrada no banco SQLite.');
      await onRefresh();
    } catch {
      setError('Erro de conexão ao salvar categoria.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (c: Category) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditBudget(String(c.monthly_budget));
    setError('');
    setActionMsg('');
  };

  const handleSaveEdit = async (c: Category) => {
    setError('');
    try {
      const res = await fetch(`/api/categories/${c.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          monthly_budget: c.type === 'despesa' ? Number(editBudget) || 0 : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao atualizar meta.');
        return;
      }
      setEditingId(null);
      setActionMsg('Meta atualizada com sucesso.');
      await onRefresh();
    } catch {
      setError('Falha ao atualizar categoria.');
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    setActionMsg('');
    try {
      const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível excluir categoria.');
        return;
      }
      setActionMsg('Categoria removida.');
      await onRefresh();
    } catch {
      setError('Erro ao remover categoria.');
    }
  };

  const expenseCategories = categories.filter((c) => c.type === 'despesa');
  const incomeCategories = categories.filter((c) => c.type === 'receita');

  return (
    <div className="space-y-6">
      {/* Add Category / Budget Form */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Cadastrar Nova Categoria e Limite Mensal
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Defina tetos de gastos para que o sistema monitore desvios orçamentários automaticamente
        </p>

        <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label htmlFor="cat-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Nome da categoria
            </label>
            <input
              id="cat-name"
              type="text"
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Investimentos"
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="cat-type" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Tipo
            </label>
            <select
              id="cat-type"
              value={type}
              onChange={(e) => setType(e.target.value as TransactionType)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="despesa">Despesa</option>
              <option value="receita">Receita</option>
            </select>
          </div>

          <div>
            <label htmlFor="cat-budget" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Teto Mensal (R$)
            </label>
            <input
              id="cat-budget"
              type="number"
              min="0"
              step="50"
              disabled={type === 'receita'}
              value={type === 'receita' ? '0' : budget}
              onChange={(e) => setBudget(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-50"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Cor no gráfico
            </span>
            <div className="h-10 flex items-center gap-1.5">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Cor ${swatch}`}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    color === swatch ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 scale-110' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Adicionar'}</span>
          </button>
        </form>

        {error && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
        {actionMsg && (
          <p className="mt-3 text-sm text-green-700 dark:text-green-400">{actionMsg}</p>
        )}
      </section>

      {/* Expense Budgets Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Controle de Orçamentos de Despesa
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {expenseCategories.map((c) => {
            const stats = breakdownMap.get(c.id);
            const spent = stats?.total ?? 0;
            const effectiveBudget = stats?.effectiveBudget ?? c.monthly_budget;
            const pct = effectiveBudget > 0 ? (spent / effectiveBudget) * 100 : 0;
            const isOver = effectiveBudget > 0 && pct > 100;
            const isWarn = effectiveBudget > 0 && pct >= 80 && pct <= 100;

            return (
              <div
                key={c.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {editingId === c.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-9 px-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="number"
                          min="0"
                          step="50"
                          value={editBudget}
                          onChange={(e) => setEditBudget(e.target.value)}
                          className="w-28 h-9 px-2.5 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(c)}
                          className="h-9 px-3 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-9 px-2.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {c.name}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Meta mensal: <span className="font-mono tabular-nums">{formatBRL(c.monthly_budget)}</span> ·{' '}
                          <span className="font-mono tabular-nums">{stats?.transactionCount ?? 0}</span> registro(s)
                        </p>
                      </>
                    )}
                  </div>

                  {editingId !== c.id && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(c)}
                        aria-label={`Editar meta ${c.name}`}
                        className="p-2 text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        aria-label={`Excluir categoria ${c.name}`}
                        className="p-2 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {formatBRL(spent)} / {formatBRL(effectiveBudget)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        isOver
                          ? 'text-red-600 dark:text-red-400'
                          : isWarn
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-green-700 dark:text-green-400'
                      }`}
                    >
                      {isOver ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {isOver ? 'Excedido' : isWarn ? 'Atenção' : 'Normal'} ({formatPct(pct)})
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-red-600' : isWarn ? 'bg-amber-500' : 'bg-teal-700'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Income Categories */}
      <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Categorias de Receita Cadastradas
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {incomeCategories.map((c) => {
            const stats = breakdownMap.get(c.id);
            return (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: c.color }} />
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {c.name}
                  </span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {stats?.transactionCount ?? 0} registro(s) · {formatBRL(stats?.total ?? 0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    aria-label={`Excluir categoria ${c.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
