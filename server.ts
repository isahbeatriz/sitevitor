import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { getDb, seedDatabase } from './src/server/database.ts';
import { computeAnalytics } from './src/server/analytics.ts';

const PORT = Number(process.env.PORT) || 3000;
const PAYMENT_METHODS = new Set([
  'Pix',
  'Cartão de Crédito',
  'Débito',
  'Transferência',
  'Boleto',
  'Dinheiro',
]);

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeSqlLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const db = getDb();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, database: 'sqlite' });
  });

  // List & filter transactions (Consultar)
  app.get('/api/transactions', (req: Request, res: Response) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const type = typeof req.query.type === 'string' ? req.query.type : 'all';
      const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : 'all';
      const month = typeof req.query.month === 'string' ? req.query.month : 'all';
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'occurred_on';
      const sortDir = req.query.sortDir === 'asc' ? 'ASC' : 'DESC';

      const conditions: string[] = [];
      const params: Array<string | number> = [];

      if (search) {
        conditions.push('(t.title LIKE ? OR t.notes LIKE ? OR c.name LIKE ?)');
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern);
      }

      if (type === 'receita' || type === 'despesa') {
        conditions.push('t.type = ?');
        params.push(type);
      }

      if (categoryId !== 'all' && /^\d+$/.test(categoryId)) {
        conditions.push('t.category_id = ?');
        params.push(Number(categoryId));
      }

      if (month !== 'all' && /^\d{4}-\d{2}$/.test(month)) {
        conditions.push('substr(t.occurred_on, 1, 7) = ?');
        params.push(month);
      }

      if (status === 'confirmado' || status === 'pendente') {
        conditions.push('t.status = ?');
        params.push(status);
      }

      const sortColumnMap: Record<string, string> = {
        occurred_on: 't.occurred_on',
        amount: 't.amount',
        title: 't.title',
        category: 'c.name',
      };
      const orderColumn = sortColumnMap[sortBy] ?? 't.occurred_on';

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const sql = `
        SELECT
          t.id,
          t.title,
          t.amount,
          t.type,
          t.category_id,
          c.name AS category_name,
          c.color AS category_color,
          t.occurred_on,
          t.payment_method,
          t.status,
          t.notes,
          t.created_at,
          t.updated_at
        FROM transactions t
        JOIN categories c ON c.id = t.category_id
        ${whereClause}
        ORDER BY ${orderColumn} ${sortDir}, t.id DESC
      `;

      const rows = db.prepare(sql).all(...params);
      res.json({ transactions: rows });
    } catch (err) {
      console.error('Erro ao consultar lançamentos:', err);
      res.status(500).json({ error: 'Erro interno ao consultar lançamentos.' });
    }
  });

  // Create transaction (Cadastrar)
  app.post('/api/transactions', (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const amount = Number(body.amount);
      const type = body.type;
      const categoryId = Number(body.category_id);
      const occurredOn = typeof body.occurred_on === 'string' ? body.occurred_on.trim() : '';
      const paymentMethod =
        typeof body.payment_method === 'string' && PAYMENT_METHODS.has(body.payment_method)
          ? body.payment_method
          : 'Pix';
      const status = body.status === 'pendente' ? 'pendente' : 'confirmado';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';

      if (!title || title.length > 120) {
        res.status(400).json({ error: 'Informe uma descrição válida (até 120 caracteres).' });
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
        res.status(400).json({ error: 'Informe um valor positivo válido.' });
        return;
      }
      if (type !== 'receita' && type !== 'despesa') {
        res.status(400).json({ error: 'Tipo deve ser receita ou despesa.' });
        return;
      }
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        res.status(400).json({ error: 'Selecione uma categoria válida.' });
        return;
      }
      if (!isValidDateString(occurredOn)) {
        res.status(400).json({ error: 'Informe uma data válida no formato AAAA-MM-DD.' });
        return;
      }

      const category = db
        .prepare('SELECT id, type FROM categories WHERE id = ?')
        .get(categoryId) as { id: number; type: string } | undefined;
      if (!category) {
        res.status(404).json({ error: 'Categoria não encontrada no banco de dados.' });
        return;
      }
      if (category.type !== type) {
        res.status(400).json({ error: 'A categoria selecionada não corresponde ao tipo do lançamento.' });
        return;
      }

      const info = db
        .prepare(
          `
          INSERT INTO transactions (title, amount, type, category_id, occurred_on, payment_method, status, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(title, Number(amount.toFixed(2)), type, categoryId, occurredOn, paymentMethod, status, notes);

      const created = db
        .prepare(
          `
          SELECT t.*, c.name AS category_name, c.color AS category_color
          FROM transactions t
          JOIN categories c ON c.id = t.category_id
          WHERE t.id = ?
        `
        )
        .get(info.lastInsertRowid);

      res.status(201).json({ transaction: created });
    } catch (err) {
      console.error('Erro ao cadastrar lançamento:', err);
      res.status(500).json({ error: 'Erro interno ao cadastrar lançamento.' });
    }
  });

  // Update transaction (Atualizar)
  app.put('/api/transactions/:id', (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }

      const existing = db.prepare('SELECT id FROM transactions WHERE id = ?').get(id);
      if (!existing) {
        res.status(404).json({ error: 'Lançamento não encontrado.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const amount = Number(body.amount);
      const type = body.type;
      const categoryId = Number(body.category_id);
      const occurredOn = typeof body.occurred_on === 'string' ? body.occurred_on.trim() : '';
      const paymentMethod =
        typeof body.payment_method === 'string' && PAYMENT_METHODS.has(body.payment_method)
          ? body.payment_method
          : 'Pix';
      const status = body.status === 'pendente' ? 'pendente' : 'confirmado';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';

      if (!title || title.length > 120) {
        res.status(400).json({ error: 'Informe uma descrição válida (até 120 caracteres).' });
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
        res.status(400).json({ error: 'Informe um valor positivo válido.' });
        return;
      }
      if (type !== 'receita' && type !== 'despesa') {
        res.status(400).json({ error: 'Tipo deve ser receita ou despesa.' });
        return;
      }
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        res.status(400).json({ error: 'Selecione uma categoria válida.' });
        return;
      }
      if (!isValidDateString(occurredOn)) {
        res.status(400).json({ error: 'Informe uma data válida no formato AAAA-MM-DD.' });
        return;
      }

      const category = db
        .prepare('SELECT id, type FROM categories WHERE id = ?')
        .get(categoryId) as { id: number; type: string } | undefined;
      if (!category) {
        res.status(404).json({ error: 'Categoria não encontrada.' });
        return;
      }
      if (category.type !== type) {
        res.status(400).json({ error: 'A categoria selecionada não corresponde ao tipo do lançamento.' });
        return;
      }

      db.prepare(
        `
        UPDATE transactions
        SET title = ?, amount = ?, type = ?, category_id = ?, occurred_on = ?,
            payment_method = ?, status = ?, notes = ?, updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(title, Number(amount.toFixed(2)), type, categoryId, occurredOn, paymentMethod, status, notes, id);

      const updated = db
        .prepare(
          `
          SELECT t.*, c.name AS category_name, c.color AS category_color
          FROM transactions t
          JOIN categories c ON c.id = t.category_id
          WHERE t.id = ?
        `
        )
        .get(id);

      res.json({ transaction: updated });
    } catch (err) {
      console.error('Erro ao atualizar lançamento:', err);
      res.status(500).json({ error: 'Erro interno ao atualizar lançamento.' });
    }
  });

  // Delete transaction (Excluir)
  app.delete('/api/transactions/:id', (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }

      const info = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Lançamento não encontrado.' });
        return;
      }

      res.json({ deletedId: id });
    } catch (err) {
      console.error('Erro ao excluir lançamento:', err);
      res.status(500).json({ error: 'Erro interno ao excluir lançamento.' });
    }
  });

  // Categories & Budgets CRUD
  app.get('/api/categories', (req: Request, res: Response) => {
    try {
      const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : 'all';

      const joinCondition =
        month !== 'all'
          ? 'LEFT JOIN transactions t ON t.category_id = c.id AND substr(t.occurred_on, 1, 7) = ?'
          : 'LEFT JOIN transactions t ON t.category_id = c.id';

      const sql = `
        SELECT
          c.id,
          c.name,
          c.type,
          c.monthly_budget,
          c.color,
          COUNT(t.id) AS transaction_count,
          COALESCE(SUM(t.amount), 0) AS total_amount
        FROM categories c
        ${joinCondition}
        GROUP BY c.id
        ORDER BY c.type DESC, c.name ASC
      `;

      const categories = month !== 'all' ? db.prepare(sql).all(month) : db.prepare(sql).all();
      res.json({ categories });
    } catch (err) {
      console.error('Erro ao listar categorias:', err);
      res.status(500).json({ error: 'Erro interno ao listar categorias.' });
    }
  });

  app.post('/api/categories', (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const type = body.type === 'receita' ? 'receita' : 'despesa';
      const monthlyBudget = Number(body.monthly_budget ?? 0);
      const color = typeof body.color === 'string' && isValidHexColor(body.color) ? body.color : '#0F766E';

      if (!name || name.length > 50) {
        res.status(400).json({ error: 'Informe um nome de categoria válido (até 50 caracteres).' });
        return;
      }
      if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || monthlyBudget > 10_000_000) {
        res.status(400).json({ error: 'Informe um orçamento mensal válido (>= 0).' });
        return;
      }

      const info = db
        .prepare('INSERT INTO categories (name, type, monthly_budget, color) VALUES (?, ?, ?, ?)')
        .run(name, type, Number(monthlyBudget.toFixed(2)), color);

      const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ category: created });
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        res.status(409).json({ error: 'Já existe uma categoria com esse nome.' });
        return;
      }
      console.error('Erro ao criar categoria:', err);
      res.status(500).json({ error: 'Erro interno ao criar categoria.' });
    }
  });

  app.put('/api/categories/:id', (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }

      const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
        | { id: number; name: string; monthly_budget: number; color: string }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Categoria não encontrada.' });
        return;
      }

      const body = req.body ?? {};
      const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name;
      const monthlyBudget =
        body.monthly_budget !== undefined ? Number(body.monthly_budget) : existing.monthly_budget;
      const color =
        typeof body.color === 'string' && isValidHexColor(body.color) ? body.color : existing.color;

      if (name.length > 50) {
        res.status(400).json({ error: 'Nome da categoria muito longo.' });
        return;
      }
      if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || monthlyBudget > 10_000_000) {
        res.status(400).json({ error: 'Informe um orçamento mensal válido.' });
        return;
      }

      db.prepare('UPDATE categories SET name = ?, monthly_budget = ?, color = ? WHERE id = ?').run(
        name,
        Number(monthlyBudget.toFixed(2)),
        color,
        id
      );

      const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
      res.json({ category: updated });
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        res.status(409).json({ error: 'Já existe outra categoria com esse nome.' });
        return;
      }
      console.error('Erro ao atualizar categoria:', err);
      res.status(500).json({ error: 'Erro interno ao atualizar categoria.' });
    }
  });

  app.delete('/api/categories/:id', (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }

      const linked = db
        .prepare('SELECT COUNT(*) AS count FROM transactions WHERE category_id = ?')
        .get(id) as { count: number };
      if (linked.count > 0) {
        res.status(409).json({
          error: `Não é possível excluir: existem ${linked.count} lançamento(s) vinculados a esta categoria.`,
        });
        return;
      }

      const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Categoria não encontrada.' });
        return;
      }

      res.json({ deletedId: id });
    } catch (err) {
      console.error('Erro ao excluir categoria:', err);
      res.status(500).json({ error: 'Erro interno ao excluir categoria.' });
    }
  });

  // Analytics & Data Science endpoint
  app.get('/api/analytics', (req: Request, res: Response) => {
    try {
      const month =
        typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
          ? req.query.month
          : 'all';
      const analytics = computeAnalytics(db, month);
      res.json(analytics);
    } catch (err) {
      console.error('Erro ao calcular indicadores:', err);
      res.status(500).json({ error: 'Erro interno ao calcular indicadores.' });
    }
  });

  // Reset demo data for presentation
  app.post('/api/reset-demo', (_req: Request, res: Response) => {
    try {
      seedDatabase(db);
      res.json({ ok: true });
    } catch (err) {
      console.error('Erro ao restaurar dados:', err);
      res.status(500).json({ error: 'Erro ao restaurar base de demonstração.' });
    }
  });

  // Export CSV
  app.get('/api/export/csv', (_req: Request, res: Response) => {
    try {
      const rows = db
        .prepare(
          `
          SELECT t.id, t.occurred_on, t.title, t.type, c.name AS category_name,
                 t.amount, t.payment_method, t.status, t.notes
          FROM transactions t
          JOIN categories c ON c.id = t.category_id
          ORDER BY t.occurred_on DESC, t.id DESC
        `
        )
        .all() as Array<Record<string, string | number>>;

      const headers = ['ID', 'Data', 'Descricao', 'Tipo', 'Categoria', 'Valor_BRL', 'Pagamento', 'Status', 'Observacoes'];
      const lines = [
        headers.join(';'),
        ...rows.map((r) =>
          [
            r.id,
            r.occurred_on,
            r.title,
            r.type,
            r.category_name,
            Number(r.amount).toFixed(2).replace('.', ','),
            r.payment_method,
            r.status,
            r.notes,
          ]
            .map(escapeCsvCell)
            .join(';')
        ),
      ];

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="finandata_lancamentos.csv"');
      res.send('\uFEFF' + lines.join('\n'));
    } catch (err) {
      console.error('Erro ao exportar CSV:', err);
      res.status(500).json({ error: 'Erro ao exportar CSV.' });
    }
  });

  // Export SQL Dump
  app.get('/api/export/sql', (_req: Request, res: Response) => {
    try {
      const categories = db.prepare('SELECT * FROM categories ORDER BY id ASC').all() as Array<{
        id: number;
        name: string;
        type: string;
        monthly_budget: number;
        color: string;
      }>;
      const transactions = db.prepare('SELECT * FROM transactions ORDER BY id ASC').all() as Array<{
        id: number;
        title: string;
        amount: number;
        type: string;
        category_id: number;
        occurred_on: string;
        payment_method: string;
        status: string;
        notes: string;
      }>;

      const sqlLines = [
        '-- FinanData: Exportacao SQL (SQLite / ANSI SQL)',
        'PRAGMA foreign_keys = ON;',
        '',
        'CREATE TABLE IF NOT EXISTS categories (',
        '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
        '  name TEXT NOT NULL UNIQUE,',
        "  type TEXT NOT NULL CHECK(type IN ('receita', 'despesa')),",
        '  monthly_budget REAL NOT NULL DEFAULT 0,',
        "  color TEXT NOT NULL DEFAULT '#0F766E',",
        "  created_at TEXT NOT NULL DEFAULT (datetime('now'))",
        ');',
        '',
        'CREATE TABLE IF NOT EXISTS transactions (',
        '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
        '  title TEXT NOT NULL,',
        '  amount REAL NOT NULL CHECK(amount > 0),',
        "  type TEXT NOT NULL CHECK(type IN ('receita', 'despesa')),",
        '  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,',
        '  occurred_on TEXT NOT NULL,',
        "  payment_method TEXT NOT NULL DEFAULT 'Pix',",
        "  status TEXT NOT NULL CHECK(status IN ('confirmado', 'pendente')) DEFAULT 'confirmado',",
        "  notes TEXT NOT NULL DEFAULT '',",
        "  created_at TEXT NOT NULL DEFAULT (datetime('now')),",
        "  updated_at TEXT NOT NULL DEFAULT (datetime('now'))",
        ');',
        '',
        ...categories.map(
          (c) =>
            `INSERT INTO categories (id, name, type, monthly_budget, color) VALUES (${c.id}, ${escapeSqlLiteral(
              c.name
            )}, ${escapeSqlLiteral(c.type)}, ${c.monthly_budget}, ${escapeSqlLiteral(c.color)});`
        ),
        '',
        ...transactions.map(
          (t) =>
            `INSERT INTO transactions (id, title, amount, type, category_id, occurred_on, payment_method, status, notes) VALUES (${
              t.id
            }, ${escapeSqlLiteral(t.title)}, ${t.amount}, ${escapeSqlLiteral(t.type)}, ${
              t.category_id
            }, ${escapeSqlLiteral(t.occurred_on)}, ${escapeSqlLiteral(
              t.payment_method
            )}, ${escapeSqlLiteral(t.status)}, ${escapeSqlLiteral(t.notes)});`
        ),
      ];

      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="finandata_backup.sql"');
      res.send(sqlLines.join('\n'));
    } catch (err) {
      console.error('Erro ao exportar SQL:', err);
      res.status(500).json({ error: 'Erro ao exportar SQL.' });
    }
  });

  // Vite dev middleware or static dist serving
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinanData rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
