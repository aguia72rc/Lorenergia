import Link from "next/link";
import { Users, FileText, Wallet, Leaf, Plus, AlertTriangle, Send, TrendingUp, CheckCircle2, Sun, ChevronRight, PiggyBank } from "lucide-react";
import { lerUsinas } from "@/lib/sungrow-servidor";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatKwh, formatReferencia, formatReferenciaCurta, primeiroDiaMesAtual, hojeISO } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import FaturamentoChart from "@/components/FaturamentoChart";
import EconomiaChart from "@/components/EconomiaChart";
import { beneficioDaFatura, economiaPorMes, economiaTotal, type FaturaEconomia } from "@/lib/economia";
import { AnimatedNumber } from "@/components/motion";
import { resumoFinanceiro } from "@/lib/financeiro";
import type { FaturaComCliente, Fatura } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const supabase = await createClient();
  const refMes = primeiroDiaMesAtual();

  const usinasPromessa = lerUsinas();
  const financeiroPromessa = resumoFinanceiro(supabase);
  const [{ count: totalMoradores }, { data: faturasMes }, { data: pendentes }, { data: vencidas }, { data: ultimas }, { data: todasFaturas }, { data: controle }] =
    await Promise.all([
      supabase.from("clientes").select("*", { count: "exact", head: true }).eq("ativo", true),
      supabase.from("faturas").select("cliente_id, valor_liquido, economia, cashback_valor, modalidade_beneficio, referencia, status").eq("publicada", true).eq("referencia", refMes),
      supabase.from("faturas").select("cliente_id, valor_liquido").eq("publicada", true).eq("status", "pendente"),
      supabase.from("faturas").select("cliente_id, valor_liquido").eq("publicada", true).eq("status", "pendente").lt("vencimento", hojeISO()),
      supabase
        .from("faturas")
        .select("*, clientes(id, nome, unidade, telefone, email)")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase.from("faturas").select("cliente_id, referencia, valor_liquido, status, economia, cashback_valor, modalidade_beneficio").eq("publicada", true),
      // Imóveis lançados só para controle (ex.: o apartamento do Ramon) não contam como receita
      supabase.from("clientes").select("id").eq("somente_controle", true),
    ]);

  const usinas = await usinasPromessa;
  const financeiro = await financeiroPromessa;
  const finMes = financeiro.linhas.find((l) => l.ref.slice(0, 7) === refMes.slice(0, 7));
  const soControle = new Set((controle ?? []).map((c) => c.id as string));
  const contaReceita = (f: { cliente_id?: string | null }) => !soControle.has(f.cliente_id ?? "");
  const receitaMes = (faturasMes ?? []).filter(contaReceita).reduce((s, f) => s + Number(f.valor_liquido), 0);
  const economiaMes = (faturasMes ?? [])
    .filter((f) => f.status !== "cancelada")
    .reduce((s, f) => s + beneficioDaFatura(f as FaturaEconomia), 0);
  const totalPendente = (pendentes ?? []).filter(contaReceita).reduce((s, f) => s + Number(f.valor_liquido), 0);
  const totalVencido = (vencidas ?? []).filter(contaReceita).reduce((s, f) => s + Number(f.valor_liquido), 0);
  const qtdVencidas = (vencidas ?? []).filter(contaReceita).length;

  // ---- Faturamento da Lorenergia, mês a mês (acumulado) ----
  // Faturado = todas as faturas emitidas (exceto canceladas).
  // Recebido = faturas efetivamente pagas.
  type FaturaFat = Pick<Fatura, "referencia" | "valor_liquido" | "status">;
  const faturadoPorMes = new Map<string, number>();
  const recebidoPorMes = new Map<string, number>();
  for (const f of (todasFaturas ?? []) as (FaturaFat & { cliente_id?: string | null })[]) {
    if (f.status === "cancelada" || !contaReceita(f)) continue;
    faturadoPorMes.set(f.referencia, (faturadoPorMes.get(f.referencia) ?? 0) + Number(f.valor_liquido));
    if (f.status === "paga") {
      recebidoPorMes.set(f.referencia, (recebidoPorMes.get(f.referencia) ?? 0) + Number(f.valor_liquido));
    }
  }
  const faturamentoAcumulado = Array.from(faturadoPorMes.values()).reduce((s, v) => s + v, 0);
  const recebidoAcumulado = Array.from(recebidoPorMes.values()).reduce((s, v) => s + v, 0);
  const pontosFaturamento = Array.from(faturadoPorMes.keys())
    .sort((a, b) => a.localeCompare(b))
    .slice(-12)
    .map((ref) => ({
      label: formatReferenciaCurta(ref),
      faturado: faturadoPorMes.get(ref) ?? 0,
      recebido: recebidoPorMes.get(ref) ?? 0,
    }));

  // ---- Economia gerada para os clientes (consolidada, mês a mês) ----
  // Desconto → economia; cashback → cashback acumulado. Só publicadas, sem canceladas.
  const economiaMeses = economiaPorMes((todasFaturas ?? []) as FaturaEconomia[]);
  const economiaAcumulada = economiaTotal(economiaMeses);
  const pontosEconomia = Array.from(economiaMeses.keys())
    .sort((a, b) => a.localeCompare(b))
    .slice(-12)
    .map((ref) => ({ label: formatReferenciaCurta(ref), valor: economiaMeses.get(ref) ?? 0, referencia: ref }));
  const mesesComEconomia = economiaMeses.size;
  const mediaMensalEconomia = mesesComEconomia > 0 ? economiaAcumulada / mesesComEconomia : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>Painel</h1>
          <p className="text-sm text-slate-400">Resumo de {formatReferencia(refMes)}</p>
        </div>
        <Link href="/admin/faturas/nova" className="btn-primary">
          <Plus className="h-4 w-4" /> Nova fatura
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={<Users />} titulo="Moradores ativos" valor={totalMoradores ?? 0} cor="bg-blue-500/15 text-blue-300" />
        <Kpi icon={<Wallet />} titulo="A receber (pendente)" valor={totalPendente} fmt="brl" cor="bg-amber-500/15 text-amber-300" />
        <Kpi icon={<FileText />} titulo="Faturado no mês" valor={receitaMes} fmt="brl" cor="bg-brand-500/15 text-brand-300" />
        <Kpi icon={<Leaf />} titulo="Economia gerada no mês" valor={economiaMes} fmt="brl" cor="bg-eco-500/15 text-eco-300" />
      </div>

      {finMes && !financeiro.erro && (
        <Link href="/admin/financeiro" className="card card-hover block">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-eco-500/15 text-eco-300">
                <PiggyBank className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-white">Financeiro de {formatReferencia(refMes)}</p>
                <p className="text-xs text-slate-400">
                  Acumulado desde ago/26: líquido <strong className={financeiro.totais.liquido < 0 ? "text-red-300" : "text-eco-300"}>{formatBRL(financeiro.totais.liquido)}</strong>
                  {" "}· previsto {formatBRL(financeiro.totais.previsto)}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-500" />
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <FinItem titulo="Faturado" valor={formatBRL(finMes.faturado)} cor="text-white" />
            <FinItem titulo="Recebido" valor={formatBRL(finMes.recebido)} detalhe={finMes.aberto ? `${formatBRL(finMes.aberto)} em aberto` : "tudo recebido"} cor="text-eco-300" />
            <FinItem titulo="Custos" valor={formatBRL(finMes.neoenergia + finMes.despesas)} detalhe={`Neoenergia ${formatBRL(finMes.neoenergia)}`} cor="text-amber-300" />
            <FinItem titulo="Líquido" valor={formatBRL(finMes.liquido)} detalhe={`previsto ${formatBRL(finMes.previsto)}`} cor={finMes.liquido < 0 ? "text-red-300" : "text-eco-300"} />
          </div>
        </Link>
      )}

      {usinas.conectado && usinas.usinas.length > 0 && (
        <Link href="/admin/usinas" className="card card-hover flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
              <Sun className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-white">Usinas agora</p>
              <p className="text-xs text-slate-400">
                {usinas.usinas.map((u) => u.status.rotulo).filter((r, i, a) => a.indexOf(r) === i).join(" · ")}
                {usinas.erro ? " · sem atualização recente" : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <span><span className="text-slate-400">Potência </span><strong className="text-white">{(usinas.totais.potenciaW / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kW</strong></span>
            <span><span className="text-slate-400">Hoje </span><strong className="text-white">{formatKwh(usinas.totais.hojeKwh)}</strong></span>
            <span><span className="text-slate-400">Mês </span><strong className="text-white">{formatKwh(usinas.totais.mesKwh)}</strong></span>
            <ChevronRight className="h-4 w-4 text-slate-500" />
          </div>
        </Link>
      )}

      <div className="card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-white">Faturamento da Lorenergia</h2>
            <p className="text-sm text-slate-400">Somado mês a mês (últimos 12 meses).</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <MiniKpi icon={<TrendingUp />} titulo="Faturado (acumulado)" valor={faturamentoAcumulado} cor="bg-brand-500/15 text-brand-300" />
            <MiniKpi icon={<CheckCircle2 />} titulo="Recebido (acumulado)" valor={recebidoAcumulado} cor="bg-eco-500/15 text-eco-300" />
          </div>
        </div>
        <FaturamentoChart dados={pontosFaturamento} />
      </div>

      <div className="card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-white">Economia gerada para os clientes</h2>
            <p className="text-sm text-slate-400">
              Consolidado de todas as faturas publicadas ({mesesComEconomia} {mesesComEconomia === 1 ? "mês" : "meses"}). Cashback entra pelo valor acumulado.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <MiniKpi icon={<Leaf />} titulo="Economia total acumulada" valor={economiaAcumulada} cor="bg-eco-500/15 text-eco-300" />
            <MiniKpi icon={<TrendingUp />} titulo="Média por mês" valor={mediaMensalEconomia} cor="bg-brand-500/15 text-brand-300" />
          </div>
        </div>
        <EconomiaChart
          dados={pontosEconomia}
          destaqueRef={refMes}
          ariaLabel="Gráfico da economia gerada para os clientes por mês"
          textoVazio="Ainda não há faturas publicadas para somar a economia."
        />
      </div>

      {qtdVencidas > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 backdrop-blur">
          <div className="flex items-center gap-3 text-red-300">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <p className="text-sm">
              <strong>{qtdVencidas} fatura(s) vencida(s)</strong> somando {formatBRL(totalVencido)}. Envie um lembrete aos moradores.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/admin/faturas/lembretes" className="btn-outline">Enviar lembretes</Link>
            <Link href="/admin/faturas/enviar" className="btn-eco"><Send className="h-4 w-4" /> Enviar lembrete</Link>
          </div>
        </div>
      )}

      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-white">Últimas faturas</h2>
          <Link href="/admin/faturas" className="text-sm text-brand-300 hover:underline">
            Ver todas →
          </Link>
        </div>
        {(ultimas ?? []).length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            Nenhuma fatura ainda. Cadastre os moradores e gere a primeira fatura.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-slate-500">
                  <th className="pb-2 font-medium">Morador</th>
                  <th className="pb-2 font-medium">Referência</th>
                  <th className="pb-2 font-medium">Valor</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {(ultimas as FaturaComCliente[]).map((f) => (
                  <tr key={f.id} className="border-b border-white/5 last:border-0">
                    <td className="py-2.5">
                      <Link href={`/fatura/${f.id}`} className="font-medium text-white hover:text-brand-300">
                        {f.clientes?.nome ?? "-"}
                      </Link>
                      <span className="ml-1 text-xs text-slate-500">{f.clientes?.unidade}</span>
                    </td>
                    <td className="py-2.5 text-slate-300">{formatReferencia(f.referencia)}</td>
                    <td className="py-2.5 text-slate-200">{formatBRL(f.valor_liquido)}</td>
                    <td className="py-2.5"><StatusBadge status={f.status} rascunho={f.publicada === false} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Kpi({ icon, titulo, valor, fmt = "int", cor }: { icon: React.ReactNode; titulo: string; valor: number; fmt?: "int" | "brl"; cor: string }) {
  return (
    <div className="card card-hover">
      <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl ${cor}`}>{icon}</div>
      <p className="text-sm text-slate-400">{titulo}</p>
      <p className="mt-1 text-xl font-bold text-white">
        <AnimatedNumber value={valor} format={fmt} />
      </p>
    </div>
  );
}

function MiniKpi({ icon, titulo, valor, cor }: { icon: React.ReactNode; titulo: string; valor: number; cor: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <div className={`mb-2 inline-flex h-7 w-7 items-center justify-center rounded-lg ${cor}`}>{icon}</div>
      <p className="text-xs text-slate-400">{titulo}</p>
      <p className="mt-0.5 text-lg font-bold text-white">
        <AnimatedNumber value={valor} format="brl" />
      </p>
    </div>
  );
}

function FinItem({ titulo, valor, detalhe, cor }: { titulo: string; valor: string; detalhe?: string; cor: string }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-xs text-slate-400">{titulo}</p>
      <p className={`mt-0.5 font-bold ${cor}`}>{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p>}
    </div>
  );
}
