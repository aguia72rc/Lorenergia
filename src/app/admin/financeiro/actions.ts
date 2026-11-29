"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessao } from "@/lib/auth";
import { CATEGORIAS_DESPESA } from "@/lib/despesas";


async function exigirAdmin() {
  const sessao = await getSessao();
  if (sessao?.profile?.role !== "admin") throw new Error("Acesso negado.");
}

export async function adicionarDespesa(formData: FormData): Promise<{ ok: boolean; mensagem: string }> {
  await exigirAdmin();
  const mes = String(formData.get("mes") ?? ""); // AAAA-MM
  const categoria = String(formData.get("categoria") ?? "Outros");
  const descricao = String(formData.get("descricao") ?? "").trim();
  const valor = Number(String(formData.get("valor") ?? "").replace(/\./g, "").replace(",", "."));

  if (!/^\d{4}-\d{2}$/.test(mes)) return { ok: false, mensagem: "Escolha o mês da despesa." };
  if (!descricao) return { ok: false, mensagem: "Escreva uma descrição." };
  if (!(valor > 0)) return { ok: false, mensagem: "Informe um valor maior que zero." };

  const supabase = await createClient();
  const { error } = await supabase.from("despesas").insert({
    referencia: `${mes}-01`,
    categoria: (CATEGORIAS_DESPESA as readonly string[]).includes(categoria) ? categoria : "Outros",
    descricao,
    valor: Math.round(valor * 100) / 100,
  });
  if (error) return { ok: false, mensagem: error.message };

  revalidatePath("/admin/financeiro");
  return { ok: true, mensagem: "Despesa lançada." };
}

export async function excluirDespesa(id: string): Promise<{ ok: boolean; mensagem: string }> {
  await exigirAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("despesas").delete().eq("id", id);
  if (error) return { ok: false, mensagem: error.message };
  revalidatePath("/admin/financeiro");
  return { ok: true, mensagem: "Despesa excluída." };
}
