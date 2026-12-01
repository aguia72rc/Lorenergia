-- Imóveis lançados só para controle (ex.: o apartamento do próprio Ramon):
-- as faturas continuam no sistema, mas não entram no faturamento do Financeiro.
alter table public.clientes add column if not exists somente_controle boolean not null default false;
comment on column public.clientes.somente_controle is 'Faturas só para controle: não contam como receita no Financeiro';
-- Marcado no Apto 10 (Ramon) direto no banco em 01/12/2026.
