/** Cálculo do Financeiro (rendimento bruto e líquido), usado na tela Financeiro e no Painel. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { primeiroDiaMesAtual } from "@/lib/format";

/** O Financeiro começa em agosto/2026: antes disso as contas da Neoenergia não estão no sistema. */
export const INICIO_FINANCEIRO = "2026-08-01";

export interface LinhaFinanceiro {
  ref: string;
  faturado: number;
  recebido: number;
  aberto: number;
  neoenergia: number;
  contasNeo: number;
  despesas: number;
  liquido: number;
  previsto: number;
}

export interface Despesa { id: string; referencia: string; categoria: string; descricao: string; valor: number }

export interface ResumoFinanceiro {
  linhas: LinhaFinanceiro[];
  totais: Omit<LinhaFinanceiro, "ref" | "contasNeo">;
  despesas: Despesa[];
  semTabelaDespesas: boolean;
  erro: string | null;
}

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const r2 = (v: number) => Math.round(v * 100) / 100;
const mes = (ref: string) => ref.slice(0, 7);

function mesesEntre(inicio: string, fim: string): string[] {
  const out: string[] = [];
  let [a, m] = inicio.split("-").map(Number);
  const [af, mf] = fim.split("-").map(Number);
  while (a < af || (a === af && m <= mf)) {
    out.push(`${a}-${String(m).padStart(2, "0")}-01`);
    m += 1;
    if (m > 12) { m = 1; a += 1; }
  }
  return out;
}

export async function resumoFinanceiro(supabase: SupabaseClient): Promise<ResumoFinanceiro> {
  const [fat, neo, desp, ctrl] = await Promise.all([
    supabase.from("faturas").select("cliente_id, referencia, valor_liquido, valor_pago, status").eq("publicada", true).neq("status", "cancelada").gte("referencia", INICIO_FINANCEIRO),
    supabase.from("contas_neoenergia").select("referencia, total_pagar").eq("paga_pelo_cliente", false).gte("referencia", INICIO_FINANCEIRO),
    supabase.from("despesas").select("id, referencia, categoria, descricao, valor").gte("referencia", INICIO_FINANCEIRO).order("referencia", { ascending: false }).order("criado_em", { ascending: false }),
    // Imóveis lançados só para controle (ex.: o apartamento do Ramon) não entram como receita
    supabase.from("clientes").select("id").eq("somente_controle", true),
  ]);

  const semTabelaDespesas = Boolean(desp.error && /despesas/.test(desp.error.message));
  const erro = fat.error?.message || neo.error?.message || (!semTabelaDespesas ? desp.error?.message : null) || null;

  const soControle = new Set(((ctrl.error ? [] : ctrl.data) ?? []).map((c: { id: string }) => c.id));
  const faturas = ((fat.data ?? []) as { cliente_id: string; referencia: string; valor_liquido: number; valor_pago: number | null; status: string }[])
    .filter((f) => !soControle.has(f.cliente_id));
  const contas = (neo.data ?? []) as { referencia: string; total_pagar: number | null }[];
  const despesas = (semTabelaDespesas ? [] : desp.data ?? []) as Despesa[];

  const hoje = primeiroDiaMesAtual();
  const ultimo = [hoje, ...faturas.map((f) => f.referencia), ...contas.map((c) => c.referencia)].sort().at(-1)!;
  const linhas = mesesEntre(INICIO_FINANCEIRO, ultimo)
    .map((ref): LinhaFinanceiro => {
      const doMes = faturas.filter((f) => mes(f.referencia) === mes(ref));
      const contasMes = contas.filter((c) => mes(c.referencia) === mes(ref));
      const faturado = r2(soma(doMes.map((f) => Number(f.valor_liquido) || 0)));
      const recebido = r2(soma(doMes.filter((f) => f.status === "paga").map((f) => Number(f.valor_pago ?? f.valor_liquido) || 0)));
      const aberto = r2(soma(doMes.filter((f) => f.status !== "paga").map((f) => Number(f.valor_liquido) || 0)));
      const neoenergia = r2(soma(contasMes.map((c) => Number(c.total_pagar) || 0)));
      const desp = r2(soma(despesas.filter((d) => mes(d.referencia) === mes(ref)).map((d) => Number(d.valor) || 0)));
      return {
        ref, faturado, recebido, aberto, neoenergia, contasNeo: contasMes.length, despesas: desp,
        liquido: r2(recebido - neoenergia - desp), previsto: r2(faturado - neoenergia - desp),
      };
    })
    .filter((l) => l.faturado || l.neoenergia || l.despesas || l.ref <= hoje);

  const tot = (k: keyof Omit<LinhaFinanceiro, "ref" | "contasNeo">) => r2(soma(linhas.map((l) => l[k])));
  return {
    linhas,
    totais: { faturado: tot("faturado"), recebido: tot("recebido"), aberto: tot("aberto"), neoenergia: tot("neoenergia"), despesas: tot("despesas"), liquido: tot("liquido"), previsto: tot("previsto") },
    despesas,
    semTabelaDespesas,
    erro,
  };
}
