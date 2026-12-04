-- =====================================================================
-- LORENERGIA - Migração 0038: economia total e nº de famílias deixam de ser públicos
-- =====================================================================
-- Rode no SQL Editor do Supabase (pode ser antes ou depois do deploy).
--
-- A landing page e o simulador não mostram mais a economia somada dos
-- clientes nem o número de famílias. Esta migração tira o acesso público
-- (visitantes sem login) à função resumo_publico(), que entregava esses
-- números, para que também não possam ser consultados direto na API.
-- =====================================================================

revoke execute on function public.resumo_publico() from anon;
revoke execute on function public.resumo_publico() from public;
