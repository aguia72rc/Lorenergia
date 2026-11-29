import { TrendingUp, HandCoins, Receipt, PiggyBank } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatReferencia, formatReferenciaCurta, primeiroDiaMesAtual } from "@/lib/format";
import { NovaDespesaForm, ExcluirDespesaButton } from "@/components/DespesasForm";
import { resumoFinanceiro, INICIO_FINANCEIRO } from "@/lib/financeiro";

export const dynamic = "force-dynamic";

export default async function FinanceiroPage() {
  const supabase = await createClient();

  const { linhas, totais: tot, despesas, semTabelaDespesas: semTabela, erro } = await resumoFinanceiro(supabase);
  const custos = tot.neoenergia + tot.despesas;
  const liquido = tot.liquido;
  const previsto = tot.previsto;
  const margem = tot.recebido > 0 ? Math.round((liquido / tot.recebido) * 100) : 0;
  const corValor = (v: number) => (v < 0 ? "text-red-300" : "text-eco-300");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Financeiro</h1>
        <p className="text-sm text-slate-400">
          Rendimento bruto e líquido da Lorenergia, mês a mês, desde {formatReferencia(INICIO_FINANCEIRO)}.
        </p>
      </div>

      {erro && <div className="card text-sm text-red-300">Não consegui carregar os dados: {erro}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={<TrendingUp />} titulo="Rendimento bruto (faturado)" valor={formatBRL(tot.faturado)} detalhe={`${formatBRL(tot.aberto)} ainda em aberto`} cor="bg-brand-500/15 text-brand-300" />
        <Kpi icon={<HandCoins />} titulo="Recebido dos clientes" valor={formatBRL(tot.recebido)} detalhe="faturas já pagas" cor="bg-eco-500/15 text-eco-300" />
        <Kpi icon={<Receipt />} titulo="Custos" valor={formatBRL(custos)} detalhe={`Neoenergia ${formatBRL(tot.neoenergia)} · outras ${formatBRL(tot.despesas)}`} cor="bg-amber-500/15 text-amber-300" />
        <Kpi icon={<PiggyBank />} titulo="Rendimento líquido" valor={formatBRL(liquido)} detalhe={`${margem}% do recebido · previsto ${formatBRL(previsto)}`} cor="bg-eco-500/15 text-eco-300" />
      </div>

      <div className="card overflow-x-auto">
        <h2 className="mb-1 font-semibold text-white">Mês a mês</h2>
        <p className="mb-4 text-xs text-slate-400">
          Cada linha é o mês de referência das faturas. <b>Líquido</b> = recebido − contas da Neoenergia − outras despesas.{" "}
          <b>Previsto</b> considera que todas as faturas do mês serão pagas.
        </p>
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-slate-400">
              <th className="pb-2 font-medium">Mês</th>
              <th className="pb-2 text-right font-medium">Faturado</th>
              <th className="pb-2 text-right font-medium">Recebido</th>
              <th className="pb-2 text-right font-medium">Em aberto</th>
              <th className="pb-2 text-right font-medium">Contas Neoenergia</th>
              <th className="pb-2 text-right font-medium">Outras despesas</th>
              <th className="pb-2 text-right font-medium">Líquido</th>
              <th className="pb-2 text-right font-medium">Previsto</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const liq = l.liquido;
              const prev = l.previsto;
              return (
                <tr key={l.ref} className="border-b border-white/5 last:border-0">
                  <td className="py-3 font-medium capitalize text-white">{formatReferenciaCurta(l.ref)}</td>
                  <td className="py-3 text-right text-slate-200">{formatBRL(l.faturado)}</td>
                  <td className="py-3 text-right text-eco-300">{formatBRL(l.recebido)}</td>
                  <td className="py-3 text-right text-amber-300">{l.aberto ? formatBRL(l.aberto) : "—"}</td>
                  <td className="py-3 text-right text-slate-300">
                    {formatBRL(l.neoenergia)}
                    <div className="text-xs text-slate-500">{l.contasNeo} conta(s)</div>
                  </td>
                  <td className="py-3 text-right text-slate-300">{l.despesas ? formatBRL(l.despesas) : "—"}</td>
                  <td className={`py-3 text-right font-bold ${corValor(liq)}`}>{formatBRL(liq)}</td>
                  <td className={`py-3 text-right ${corValor(prev)}`}>{formatBRL(prev)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-white/10 font-semibold text-white">
              <td className="pt-3">Total</td>
              <td className="pt-3 text-right">{formatBRL(tot.faturado)}</td>
              <td className="pt-3 text-right text-eco-300">{formatBRL(tot.recebido)}</td>
              <td className="pt-3 text-right text-amber-300">{formatBRL(tot.aberto)}</td>
              <td className="pt-3 text-right">{formatBRL(tot.neoenergia)}</td>
              <td className="pt-3 text-right">{formatBRL(tot.despesas)}</td>
              <td className={`pt-3 text-right ${corValor(liquido)}`}>{formatBRL(liquido)}</td>
              <td className={`pt-3 text-right ${corValor(previsto)}`}>{formatBRL(previsto)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="card space-y-4">
        <div>
          <h2 className="font-semibold text-white">Outras despesas</h2>
          <p className="text-xs text-slate-400">
            Impostos, manutenção, internet, parcelas e o que mais sair do caixa da Lorenergia. As contas da Neoenergia entram
            sozinhas (o robô lê do e-mail); se faltar alguma, lance aqui em &quot;Conta Neoenergia (não registrada)&quot;.
          </p>
        </div>
        {semTabela ? (
          <p className="text-sm text-amber-300">A tabela de despesas ainda não existe no banco. Rode a migração <code>0035_despesas.sql</code>.</p>
        ) : (
          <>
            <NovaDespesaForm mesPadrao={primeiroDiaMesAtual().slice(0, 7)} />
            {despesas.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">Nenhuma despesa lançada ainda.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-slate-400">
                      <th className="pb-2 font-medium">Mês</th>
                      <th className="pb-2 font-medium">Categoria</th>
                      <th className="pb-2 font-medium">Descrição</th>
                      <th className="pb-2 text-right font-medium">Valor</th>
                      <th className="pb-2"><span className="sr-only">Ações</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {despesas.map((d) => (
                      <tr key={d.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2 capitalize text-slate-300">{formatReferenciaCurta(d.referencia)}</td>
                        <td className="py-2 text-slate-300">{d.categoria}</td>
                        <td className="py-2 text-white">{d.descricao}</td>
                        <td className="py-2 text-right text-amber-300">{formatBRL(d.valor)}</td>
                        <td className="py-2 text-right"><ExcluirDespesaButton id={d.id} descricao={d.descricao} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Kpi({ icon, titulo, valor, detalhe, cor }: { icon: React.ReactNode; titulo: string; valor: string; detalhe: string; cor: string }) {
  return (
    <div className="card">
      <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg ${cor}`}>{icon}</div>
      <p className="text-sm text-slate-400">{titulo}</p>
      <p className="mt-1 text-xl font-bold text-white">{valor}</p>
      <p className="mt-1 text-xs text-slate-500">{detalhe}</p>
    </div>
  );
}
