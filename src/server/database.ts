import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.resolve(process.cwd(), 'finandata.db');

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK(type IN ('receita', 'despesa')),
      monthly_budget REAL NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT '#0F766E',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL CHECK(type IN ('receita', 'despesa')),
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      occurred_on TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'Pix',
      status TEXT NOT NULL CHECK(status IN ('confirmado', 'pendente')) DEFAULT 'confirmado',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_occurred_on ON transactions(occurred_on);
    CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
  `);

  const row = db.prepare('SELECT COUNT(*) AS count FROM categories').get() as { count: number };
  if (row.count === 0) {
    seedDatabase(db);
  }

  dbInstance = db;
  return db;
}

export function seedDatabase(db: Database.Database): void {
  const insertCategory = db.prepare(`
    INSERT INTO categories (name, type, monthly_budget, color)
    VALUES (@name, @type, @monthly_budget, @color)
  `);

  const insertTransaction = db.prepare(`
    INSERT INTO transactions (title, amount, type, category_id, occurred_on, payment_method, status, notes)
    VALUES (@title, @amount, @type, @category_id, @occurred_on, @payment_method, @status, @notes)
  `);

  const seedCategories = [
    { name: 'Salário', type: 'receita', monthly_budget: 0, color: '#16A34A' },
    { name: 'Freelance & Projetos', type: 'receita', monthly_budget: 0, color: '#0D9488' },
    { name: 'Rendimentos', type: 'receita', monthly_budget: 0, color: '#0284C7' },
    { name: 'Moradia', type: 'despesa', monthly_budget: 1850, color: '#0F766E' },
    { name: 'Alimentação', type: 'despesa', monthly_budget: 1100, color: '#D97706' },
    { name: 'Transporte', type: 'despesa', monthly_budget: 650, color: '#2563EB' },
    { name: 'Saúde', type: 'despesa', monthly_budget: 500, color: '#DC2626' },
    { name: 'Educação', type: 'despesa', monthly_budget: 750, color: '#4F46E5' },
    { name: 'Lazer & Assinaturas', type: 'despesa', monthly_budget: 450, color: '#7C3AED' },
    { name: 'Impostos & Taxas', type: 'despesa', monthly_budget: 350, color: '#475569' },
  ];

  const tx = db.transaction(() => {
    db.exec('DELETE FROM transactions; DELETE FROM categories;');

    const catIds: Record<string, number> = {};
    for (const cat of seedCategories) {
      const info = insertCategory.run(cat);
      catIds[cat.name] = Number(info.lastInsertRowid);
    }

    const records = [
      // Junho 2026
      { title: 'Salário Mensal — Empresa Tech', amount: 5200.00, type: 'receita', category: 'Salário', occurred_on: '2026-06-05', payment_method: 'Transferência', status: 'confirmado', notes: 'Pagamento CLT líquido' },
      { title: 'Aluguel e Condomínio', amount: 1680.00, type: 'despesa', category: 'Moradia', occurred_on: '2026-06-08', payment_method: 'Boleto', status: 'confirmado', notes: 'Vencimento dia 10' },
      { title: 'Supermercado Atacadista', amount: 640.50, type: 'despesa', category: 'Alimentação', occurred_on: '2026-06-12', payment_method: 'Débito', status: 'confirmado', notes: 'Compras do mês' },
      { title: 'Mensalidade Faculdade / Curso', amount: 620.00, type: 'despesa', category: 'Educação', occurred_on: '2026-06-15', payment_method: 'Boleto', status: 'confirmado', notes: 'Parcela 06/12' },
      { title: 'Combustível e Transporte App', amount: 410.00, type: 'despesa', category: 'Transporte', occurred_on: '2026-06-20', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: 'Deslocamento semanal' },
      { title: 'Assinaturas Streaming e Nuvem', amount: 129.90, type: 'despesa', category: 'Lazer & Assinaturas', occurred_on: '2026-06-24', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: 'Serviços mensais' },

      // Julho 2026
      { title: 'Salário Mensal — Empresa Tech', amount: 5200.00, type: 'receita', category: 'Salário', occurred_on: '2026-07-05', payment_method: 'Transferência', status: 'confirmado', notes: 'Pagamento CLT líquido' },
      { title: 'Consultoria Planilha & BI', amount: 950.00, type: 'receita', category: 'Freelance & Projetos', occurred_on: '2026-07-18', payment_method: 'Pix', status: 'confirmado', notes: 'Dashboard comercial' },
      { title: 'Aluguel e Condomínio', amount: 1680.00, type: 'despesa', category: 'Moradia', occurred_on: '2026-07-08', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Supermercado & Feira', amount: 710.20, type: 'despesa', category: 'Alimentação', occurred_on: '2026-07-14', payment_method: 'Débito', status: 'confirmado', notes: '' },
      { title: 'Mensalidade Faculdade / Curso', amount: 620.00, type: 'despesa', category: 'Educação', occurred_on: '2026-07-15', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Plano de Saúde e Farmácia', amount: 445.00, type: 'despesa', category: 'Saúde', occurred_on: '2026-07-19', payment_method: 'Débito', status: 'confirmado', notes: 'Consulta e medicamentos' },
      { title: 'Combustível e Estacionamento', amount: 430.00, type: 'despesa', category: 'Transporte', occurred_on: '2026-07-23', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: '' },

      // Agosto 2026
      { title: 'Salário Mensal — Empresa Tech', amount: 5200.00, type: 'receita', category: 'Salário', occurred_on: '2026-08-05', payment_method: 'Transferência', status: 'confirmado', notes: '' },
      { title: 'Rendimento CDB Liquidez Diária', amount: 184.30, type: 'receita', category: 'Rendimentos', occurred_on: '2026-08-28', payment_method: 'Transferência', status: 'confirmado', notes: 'Reserva de emergência' },
      { title: 'Aluguel e Condomínio', amount: 1680.00, type: 'despesa', category: 'Moradia', occurred_on: '2026-08-08', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Supermercado Mensal', amount: 685.40, type: 'despesa', category: 'Alimentação', occurred_on: '2026-08-11', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: '' },
      { title: 'Mensalidade Faculdade / Curso', amount: 620.00, type: 'despesa', category: 'Educação', occurred_on: '2026-08-15', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Restaurantes e Cinema', amount: 315.00, type: 'despesa', category: 'Lazer & Assinaturas', occurred_on: '2026-08-21', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: 'Final de semana' },
      { title: 'Combustível e Pedágio', amount: 390.00, type: 'despesa', category: 'Transporte', occurred_on: '2026-08-26', payment_method: 'Pix', status: 'confirmado', notes: '' },

      // Setembro 2026
      { title: 'Salário Mensal — Empresa Tech', amount: 5450.00, type: 'receita', category: 'Salário', occurred_on: '2026-09-05', payment_method: 'Transferência', status: 'confirmado', notes: 'Reajuste anual aplicado' },
      { title: 'Desenvolvimento Script Python', amount: 1200.00, type: 'receita', category: 'Freelance & Projetos', occurred_on: '2026-09-22', payment_method: 'Pix', status: 'confirmado', notes: 'Automação de relatórios' },
      { title: 'Aluguel e Condomínio', amount: 1750.00, type: 'despesa', category: 'Moradia', occurred_on: '2026-09-08', payment_method: 'Boleto', status: 'confirmado', notes: 'Reajuste IGP-M' },
      { title: 'Supermercado e Açougue', amount: 742.80, type: 'despesa', category: 'Alimentação', occurred_on: '2026-09-10', payment_method: 'Débito', status: 'confirmado', notes: '' },
      { title: 'Upgrade Notebook para Estudos', amount: 2650.00, type: 'despesa', category: 'Educação', occurred_on: '2026-09-14', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: 'Equipamento para projetos de dados' },
      { title: 'Plano de Saúde', amount: 340.00, type: 'despesa', category: 'Saúde', occurred_on: '2026-09-18', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Transporte e Combustível', amount: 455.00, type: 'despesa', category: 'Transporte', occurred_on: '2026-09-24', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: '' },

      // Outubro 2026
      { title: 'Salário Mensal — Empresa Tech', amount: 5450.00, type: 'receita', category: 'Salário', occurred_on: '2026-10-05', payment_method: 'Transferência', status: 'confirmado', notes: '' },
      { title: 'Rendimento CDB Liquidez Diária', amount: 215.80, type: 'receita', category: 'Rendimentos', occurred_on: '2026-10-29', payment_method: 'Transferência', status: 'confirmado', notes: '' },
      { title: 'Aluguel e Condomínio', amount: 1750.00, type: 'despesa', category: 'Moradia', occurred_on: '2026-10-08', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Supermercado do Mês', amount: 790.00, type: 'despesa', category: 'Alimentação', occurred_on: '2026-10-12', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: '' },
      { title: 'Mensalidade Faculdade / Curso', amount: 620.00, type: 'despesa', category: 'Educação', occurred_on: '2026-10-15', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Impostos Municipais e Taxas', amount: 280.00, type: 'despesa', category: 'Impostos & Taxas', occurred_on: '2026-10-20', payment_method: 'Pix', status: 'confirmado', notes: 'Taxa anual de serviço' },
      { title: 'Lazer & Viagem Curta', amount: 420.00, type: 'despesa', category: 'Lazer & Assinaturas', occurred_on: '2026-10-25', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: '' },

      // Novembro 2026 (Mês atual)
      { title: 'Salário Mensal — Empresa Tech', amount: 5450.00, type: 'receita', category: 'Salário', occurred_on: '2026-11-05', payment_method: 'Transferência', status: 'confirmado', notes: '' },
      { title: 'Projeto Freelance Dashboard SQL', amount: 1450.00, type: 'receita', category: 'Freelance & Projetos', occurred_on: '2026-11-16', payment_method: 'Pix', status: 'confirmado', notes: 'Entrega para cliente varejo' },
      { title: 'Rendimento CDB Liquidez Diária', amount: 228.40, type: 'receita', category: 'Rendimentos', occurred_on: '2026-11-25', payment_method: 'Transferência', status: 'confirmado', notes: '' },
      { title: 'Aluguel e Condomínio', amount: 1750.00, type: 'despesa', category: 'Moradia', occurred_on: '2026-11-08', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Supermercado & Hortifruti', amount: 845.30, type: 'despesa', category: 'Alimentação', occurred_on: '2026-11-11', payment_method: 'Débito', status: 'confirmado', notes: '' },
      { title: 'Almoços e Delivery Semanal', amount: 318.00, type: 'despesa', category: 'Alimentação', occurred_on: '2026-11-19', payment_method: 'Pix', status: 'confirmado', notes: 'Ultrapassou leve a média' },
      { title: 'Manutenção Automotiva Emergencial', amount: 1890.00, type: 'despesa', category: 'Transporte', occurred_on: '2026-11-14', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: 'Troca de embreagem e freios' },
      { title: 'Mensalidade Faculdade / Curso', amount: 620.00, type: 'despesa', category: 'Educação', occurred_on: '2026-11-15', payment_method: 'Boleto', status: 'confirmado', notes: '' },
      { title: 'Plano de Saúde e Exames', amount: 410.00, type: 'despesa', category: 'Saúde', occurred_on: '2026-11-21', payment_method: 'Pix', status: 'confirmado', notes: '' },
      { title: 'Streaming & Lazer', amount: 195.00, type: 'despesa', category: 'Lazer & Assinaturas', occurred_on: '2026-11-23', payment_method: 'Cartão de Crédito', status: 'confirmado', notes: '' },
      { title: 'Taxa Bancária & Seguro Cartão', amount: 112.00, type: 'despesa', category: 'Impostos & Taxas', occurred_on: '2026-11-26', payment_method: 'Débito', status: 'pendente', notes: 'Cobrança programada' },
    ];

    for (const r of records) {
      insertTransaction.run({
        title: r.title,
        amount: r.amount,
        type: r.type,
        category_id: catIds[r.category],
        occurred_on: r.occurred_on,
        payment_method: r.payment_method,
        status: r.status,
        notes: r.notes,
      });
    }
  });

  tx();
}
