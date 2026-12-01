-- Conta da Neoenergia paga pelo próprio cliente (ex.: antes de entrar na Lorenergia):
-- fica registrada, mas não é custo da Lorenergia no Financeiro.
alter table public.contas_neoenergia add column if not exists paga_pelo_cliente boolean not null default false;
comment on column public.contas_neoenergia.paga_pelo_cliente is 'Conta paga pelo próprio cliente (antes de entrar na Lorenergia): não é custo da Lorenergia';
-- Marcada em 01/12/2026: conta de set/2026 do Radameres (R$ 290,17), paga pela cliente.
