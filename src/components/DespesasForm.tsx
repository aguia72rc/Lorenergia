"use client";

import { useRef, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { adicionarDespesa, excluirDespesa } from "@/app/admin/financeiro/actions";
import { CATEGORIAS_DESPESA } from "@/lib/despesas";

export function NovaDespesaForm({ mesPadrao }: { mesPadrao: string }) {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    setMsg(null);
    startTransition(async () => {
      const r = await adicionarDespesa(dados);
      setMsg({ ok: r.ok, texto: r.mensagem });
      if (r.ok) {
        form.current?.querySelector<HTMLInputElement>("input[name=descricao]")?.focus();
        const d = form.current?.querySelector<HTMLInputElement>("input[name=descricao]");
        const v = form.current?.querySelector<HTMLInputElement>("input[name=valor]");
        if (d) d.value = "";
        if (v) v.value = "";
      }
    });
  }

  return (
    <form ref={form} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[150px_1fr_1.4fr_140px_auto] lg:items-end">
      <div>
        <label className="label" htmlFor="desp-mes">Mês</label>
        <input id="desp-mes" name="mes" type="month" defaultValue={mesPadrao} className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="desp-cat">Categoria</label>
        <select id="desp-cat" name="categoria" className="input" defaultValue="Impostos">
          {CATEGORIAS_DESPESA.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="desp-desc">Descrição</label>
        <input id="desp-desc" name="descricao" className="input" placeholder="Ex.: DAS do Simples, troca de inversor…" required />
      </div>
      <div>
        <label className="label" htmlFor="desp-valor">Valor (R$)</label>
        <input id="desp-valor" name="valor" inputMode="decimal" className="input" placeholder="0,00" required />
      </div>
      <button type="submit" disabled={pending} className="btn-primary whitespace-nowrap">
        <Plus className="h-4 w-4" /> {pending ? "Lançando…" : "Lançar despesa"}
      </button>
      {msg && (
        <p className={`text-sm sm:col-span-2 lg:col-span-5 ${msg.ok ? "text-eco-300" : "text-red-300"}`}>{msg.texto}</p>
      )}
    </form>
  );
}

export function ExcluirDespesaButton({ id, descricao }: { id: string; descricao: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Excluir despesa ${descricao}`}
      title="Excluir"
      onClick={() => {
        if (!confirm(`Excluir a despesa "${descricao}"?`)) return;
        startTransition(async () => {
          const r = await excluirDespesa(id);
          if (!r.ok) alert(r.mensagem);
        });
      }}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-300"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
