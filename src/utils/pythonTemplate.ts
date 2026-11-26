export interface PythonFileSpec {
  id: string;
  filename: string;
  title: string;
  summary: string;
  code: string;
}

export const PYTHON_PROJECT_FILES: PythonFileSpec[] = [
  {
    id: 'database',
    filename: 'banco_dados.py',
    title: 'Camada de Banco de Dados (SQLite + CRUD)',
    summary: 'Criação das tabelas relacionais, integridade referencial (FOREIGN KEY) e operações Cadastrar, Consultar, Atualizar e Excluir.',
    code: `import sqlite3
from pathlib import Path
from typing import Optional

DB_PATH = Path(__file__).parent / "finandata.db"


def conectar() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def inicializar_banco() -> None:
    with conectar() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                type TEXT NOT NULL CHECK(type IN ('receita', 'despesa')),
                monthly_budget REAL NOT NULL DEFAULT 0,
                color TEXT NOT NULL DEFAULT '#0F766E'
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
                notes TEXT NOT NULL DEFAULT ''
            );
            """
        )


def cadastrar_lancamento(
    title: str,
    amount: float,
    type_: str,
    category_id: int,
    occurred_on: str,
    payment_method: str = "Pix",
    status: str = "confirmado",
    notes: str = "",
) -> int:
    with conectar() as conn:
        cursor = conn.execute(
            """
            INSERT INTO transactions
                (title, amount, type, category_id, occurred_on, payment_method, status, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (title, amount, type_, category_id, occurred_on, payment_method, status, notes),
        )
        return int(cursor.lastrowid)


def consultar_lancamentos(
    busca: str = "",
    tipo: Optional[str] = None,
    mes: Optional[str] = None,
) -> list[dict]:
    filtros = []
    params: list = []

    if busca:
        filtros.append("(t.title LIKE ? OR c.name LIKE ?)")
        params.extend([f"%{busca}%", f"%{busca}%"])
    if tipo in ("receita", "despesa"):
        filtros.append("t.type = ?")
        params.append(tipo)
    if mes:
        filtros.append("substr(t.occurred_on, 1, 7) = ?")
        params.append(mes)

    where_sql = f"WHERE {' AND '.join(filtros)}" if filtros else ""
    query = f"""
        SELECT t.*, c.name AS category_name
        FROM transactions t
        JOIN categories c ON c.id = t.category_id
        {where_sql}
        ORDER BY t.occurred_on DESC, t.id DESC
    """
    with conectar() as conn:
        return [dict(row) for row in conn.execute(query, params).fetchall()]


def atualizar_lancamento(
    lancamento_id: int,
    title: str,
    amount: float,
    type_: str,
    category_id: int,
    occurred_on: str,
    payment_method: str,
    status: str,
    notes: str = "",
) -> bool:
    with conectar() as conn:
        cur = conn.execute(
            """
            UPDATE transactions
            SET title = ?, amount = ?, type = ?, category_id = ?,
                occurred_on = ?, payment_method = ?, status = ?, notes = ?
            WHERE id = ?
            """,
            (title, amount, type_, category_id, occurred_on, payment_method, status, notes, lancamento_id),
        )
        return cur.rowcount > 0


def excluir_lancamento(lancamento_id: int) -> bool:
    with conectar() as conn:
        cur = conn.execute("DELETE FROM transactions WHERE id = ?", (lancamento_id,))
        return cur.rowcount > 0
`,
  },
  {
    id: 'datascience',
    filename: 'ciencia_dados.py',
    title: 'Módulo de Ciência de Dados (Pandas + Estatística + Regressão)',
    summary: 'Cálculo de média, mediana, desvio padrão, detecção de outliers (Z-Score e IQR de Tukey) e previsão linear para o próximo mês.',
    code: `import numpy as np
import pandas as pd
from banco_dados import conectar


def carregar_dataframe() -> pd.DataFrame:
    query = """
        SELECT t.id, t.title, t.amount, t.type, c.name AS category,
               t.occurred_on, t.payment_method, t.status
        FROM transactions t
        JOIN categories c ON c.id = t.category_id
    """
    with conectar() as conn:
        df = pd.read_sql_query(query, conn)
    if not df.empty:
        df["occurred_on"] = pd.to_datetime(df["occurred_on"])
        df["mes"] = df["occurred_on"].dt.to_period("M").astype(str)
    return df


def calcular_indicadores(df: pd.DataFrame) -> dict:
    if df.empty:
        return {"receitas": 0.0, "despesas": 0.0, "saldo": 0.0, "taxa_poupanca": 0.0}

    receitas = float(df.loc[df["type"] == "receita", "amount"].sum())
    despesas = float(df.loc[df["type"] == "despesa", "amount"].sum())
    saldo = receitas - despesas
    taxa_poupanca = ((receitas - despesas) / receitas * 100.0) if receitas > 0 else 0.0

    return {
        "receitas": round(receitas, 2),
        "despesas": round(despesas, 2),
        "saldo": round(saldo, 2),
        "taxa_poupanca": round(taxa_poupanca, 1),
    }


def detectar_anomalias_despesas(df: pd.DataFrame) -> pd.DataFrame:
    despesas = df[df["type"] == "despesa"].copy()
    if len(despesas) < 4:
        return pd.DataFrame()

    media = despesas["amount"].mean()
    desvio = despesas["amount"].std(ddof=1)
    q1 = despesas["amount"].quantile(0.25)
    q3 = despesas["amount"].quantile(0.75)
    iqr = q3 - q1
    limite_iqr = q3 + 1.5 * iqr

    despesas["z_score"] = (despesas["amount"] - media) / desvio if desvio > 0 else 0.0
    anomalias = despesas[(despesas["z_score"] >= 1.5) | (despesas["amount"] > limite_iqr)]
    return anomalias.sort_values(by="z_score", ascending=False)


def projetar_proximo_mes(df: pd.DataFrame) -> dict:
    mensal = (
        df[df["type"] == "despesa"]
        .groupby("mes")["amount"]
        .sum()
        .reset_index()
        .sort_values("mes")
    )
    if len(mensal) < 2:
        return {"projecao_despesa": float(mensal["amount"].mean()) if not mensal.empty else 0.0, "inclinacao": 0.0}

    x = np.arange(len(mensal), dtype=float)
    y = mensal["amount"].to_numpy(dtype=float)
    slope, intercept = np.polyfit(x, y, 1)
    prox = max(0.0, float(slope * len(mensal) + intercept))
    return {"projecao_despesa": round(prox, 2), "inclinacao": round(float(slope), 2)}
`,
  },
  {
    id: 'app',
    filename: 'app_streamlit.py',
    title: 'Interface Gráfica em Python (Streamlit + Matplotlib)',
    summary: 'Aplicação desktop/web em Python integrando o banco SQLite, formulários CRUD completos e gráficos interativos para apresentação na banca.',
    code: `import streamlit as st
import matplotlib.pyplot as plt
from banco_dados import (
    inicializar_banco,
    conectar,
    cadastrar_lancamento,
    consultar_lancamentos,
    atualizar_lancamento,
    excluir_lancamento,
)
from ciencia_dados import (
    carregar_dataframe,
    calcular_indicadores,
    detectar_anomalias_despesas,
    projetar_proximo_mes,
)

st.set_page_config(page_title="FinanData Python", layout="wide")
inicializar_banco()

st.title("FinanData — Controle Financeiro & Ciência de Dados")
df = carregar_dataframe()
kpis = calcular_indicadores(df)

col1, col2, col3, col4 = st.columns(4)
col1.metric("Saldo Líquido", f"R$ {kpis['saldo']:,.2f}")
col2.metric("Receitas Totais", f"R$ {kpis['receitas']:,.2f}")
col3.metric("Despesas Totais", f"R$ {kpis['despesas']:,.2f}")
col4.metric("Taxa de Poupança", f"{kpis['taxa_poupanca']}%")

aba_dash, aba_crud, aba_ds = st.tabs(["Gráficos", "CRUD Lançamentos", "Ciência de Dados"])

with aba_dash:
    if not df.empty:
        resumo = df.groupby(["mes", "type"])["amount"].sum().unstack(fill_value=0)
        fig, ax = plt.subplots(figsize=(9, 4))
        resumo.plot(kind="bar", ax=ax, color=["#DC2626", "#16A34A"])
        ax.set_title("Receitas vs Despesas por Mês")
        ax.set_ylabel("Valor (R$)")
        st.pyplot(fig)

with aba_crud:
    with st.form("novo_registro"):
        titulo = st.text_input("Descrição")
        valor = st.number_input("Valor (R$)", min_value=0.01, step=10.0)
        tipo = st.selectbox("Tipo", ["despesa", "receita"])
        with conectar() as conn:
            cats = conn.execute("SELECT id, name FROM categories WHERE type = ?", (tipo,)).fetchall()
        cat_map = {c["name"]: c["id"] for c in cats}
        cat_nome = st.selectbox("Categoria", list(cat_map.keys()))
        data = st.date_input("Data")
        if st.form_submit_button("Cadastrar no SQLite"):
            cadastrar_lancamento(titulo, valor, tipo, cat_map[cat_nome], str(data))
            st.success("Registro salvo com sucesso!")
            st.rerun()

    st.dataframe(consultar_lancamentos(), use_container_width=True)

with aba_ds:
    proj = projetar_proximo_mes(df)
    st.info(f"Projeção linear de despesas para o próximo mês: R$ {proj['projecao_despesa']:,.2f}")
    anomalias = detectar_anomalias_despesas(df)
    st.subheader("Anomalias Detectadas (Z-Score / IQR)")
    st.dataframe(anomalias, use_container_width=True)
`,
  },
  {
    id: 'requirements',
    filename: 'requirements.txt',
    title: 'Dependências do Projeto Python',
    summary: 'Arquivo padrão para instalação rápida das bibliotecas de Ciência de Dados e Interface Gráfica.',
    code: `streamlit>=1.38.0
pandas>=2.2.0
numpy>=1.26.0
matplotlib>=3.9.0
`,
  },
];
