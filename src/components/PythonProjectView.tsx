import { useState } from 'react';
import { Check, Copy, Database, Download, FileCode2, TableProperties } from 'lucide-react';
import { PYTHON_PROJECT_FILES } from '../utils/pythonTemplate';

interface PythonProjectViewProps {
  counts: { categoriesCount: number; transactionsCount: number };
}

export function PythonProjectView({ counts }: PythonProjectViewProps) {
  const [selectedFileId, setSelectedFileId] = useState(PYTHON_PROJECT_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile =
    PYTHON_PROJECT_FILES.find((f) => f.id === selectedFileId) ?? PYTHON_PROJECT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard blocked in some restricted iframes
    }
  };

  const handleDownloadFile = () => {
    const blob = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Architecture & Database Schema Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Arquitetura do Sistema & Modelagem Relacional (SQLite)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Esquema normalizado com chave estrangeira (1:N) compartilhado entre esta aplicação e os scripts Python para a banca
              </p>
            </div>
            <Database className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <TableProperties className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  categories
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {counts.categoriesCount} linhas
                </span>
              </div>
              <ul className="space-y-1 text-xs font-mono text-slate-600 dark:text-slate-300">
                <li>PK id (INTEGER)</li>
                <li>name (TEXT UNIQUE)</li>
                <li>type ('receita' | 'despesa')</li>
                <li>monthly_budget (REAL)</li>
                <li>color (TEXT)</li>
              </ul>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <TableProperties className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  transactions
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {counts.transactionsCount} linhas
                </span>
              </div>
              <ul className="space-y-1 text-xs font-mono text-slate-600 dark:text-slate-300">
                <li>PK id (INTEGER)</li>
                <li>FK category_id → categories(id)</li>
                <li>title, amount (REAL &gt; 0)</li>
                <li>type, occurred_on (TEXT)</li>
                <li>payment_method, status</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Exportação Direta do Banco Atual
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Baixe o backup completo em SQL (com todos os registros cadastrados hoje) ou a planilha CSV para usar nos scripts Python e na apresentação.
            </p>
          </div>

          <div className="space-y-2.5">
            <a
              href="/api/export/sql"
              download="finandata_backup.sql"
              className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Dump SQL (.sql)</span>
            </a>

            <a
              href="/api/export/csv"
              download="finandata_lancamentos.csv"
              className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Dataset (.csv)</span>
            </a>
          </div>
        </div>
      </section>

      {/* Python Source Code Explorer */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Código-Fonte Python Equivalente (Banca de Avaliação)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Módulos em Python com <span className="font-mono">sqlite3</span>,{' '}
                <span className="font-mono">pandas</span>, <span className="font-mono">numpy</span>,{' '}
                <span className="font-mono">matplotlib</span> e <span className="font-mono">streamlit</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {copiedId === activeFile.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-green-600" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar código</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadFile}
              className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar {activeFile.filename}</span>
            </button>
          </div>
        </div>

        <div className="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto bg-slate-50/70 dark:bg-slate-950/40">
          {PYTHON_PROJECT_FILES.map((file) => {
            const active = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedFileId(file.id)}
                className={`px-3.5 py-2 text-xs font-mono border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-teal-700 text-teal-700 dark:text-teal-400 font-semibold bg-white dark:bg-slate-900 rounded-t-md'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {file.filename}
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3 bg-slate-50/40 dark:bg-slate-950/20 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{activeFile.title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeFile.summary}</p>
        </div>

        <div className="overflow-x-auto bg-slate-950 text-slate-100 p-5 text-xs leading-relaxed font-mono max-h-[460px]">
          <pre>
            <code>{activeFile.code}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
