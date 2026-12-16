-- MEI Caixa: cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.

-- 1) Tabela de lançamentos
create table if not exists public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('receita', 'despesa')),
  valor numeric(12,2) not null check (valor > 0),
  data date not null,
  descricao text not null default '',
  categoria text not null,
  foto_path text,
  criado_em timestamptz not null default now()
);
create index if not exists lancamentos_user_data on public.lancamentos (user_id, data desc);

-- 2) Segurança: cada usuário só enxerga e altera os próprios lançamentos
alter table public.lancamentos enable row level security;

create policy "ver os proprios" on public.lancamentos
  for select to authenticated using (user_id = (select auth.uid()));
create policy "inserir os proprios" on public.lancamentos
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "editar os proprios" on public.lancamentos
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "apagar os proprios" on public.lancamentos
  for delete to authenticated using (user_id = (select auth.uid()));

-- 3) Depósito privado para as fotos dos comprovantes (pasta = id do usuário)
insert into storage.buckets (id, name, public)
values ('comprovantes', 'comprovantes', false)
on conflict (id) do nothing;

create policy "fotos: ver as proprias" on storage.objects
  for select to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: enviar as proprias" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: trocar as proprias" on storage.objects
  for update to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: apagar as proprias" on storage.objects
  for delete to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);
