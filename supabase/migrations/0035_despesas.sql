-- =====================================================================
-- LORENERGIA - Migração 0035: despesas da operação (tela Financeiro)
-- =====================================================================
-- Outras despesas do mês (impostos, manutenção, internet, parcela das
-- usinas etc.) para calcular o rendimento líquido no Financeiro.
-- As contas da Neoenergia NÃO entram aqui: vêm de contas_neoenergia.
-- Só o administrador lê e escreve.
-- =====================================================================

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  referencia date not null,            -- 1º dia do mês a que a despesa pertence
  categoria text not null default 'Outros',
  descricao text not null,
  valor numeric(12,2) not null check (valor > 0),
  criado_em timestamptz not null default now()
);
create index if not exists despesas_referencia_idx on public.despesas (referencia);
alter table public.despesas enable row level security;
drop policy if exists "despesas_admin" on public.despesas;
create policy "despesas_admin" on public.despesas for all using (public.is_admin()) with check (public.is_admin());
comment on table public.despesas is 'Despesas da operação por mês (fora as contas da Neoenergia), para o rendimento líquido no Financeiro. Somente admin.';
