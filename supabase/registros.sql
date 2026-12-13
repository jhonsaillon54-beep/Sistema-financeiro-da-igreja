-- ============================================================================
--  VendaPro / IB Shalom — banco de dados na nuvem (Supabase)
--
--  COMO USAR
--  1. Entre em https://supabase.com e abra o seu projeto.
--  2. Menu lateral: "SQL Editor" > "New query".
--  3. Cole TODO o conteúdo deste arquivo e clique em "Run".
--  4. Pode rodar mais de uma vez: o script não apaga dados existentes.
--
--  O sistema guarda cada registro (produto, cliente, venda, recebimento,
--  pedido) como um objeto JSON. Cada conta enxerga somente os próprios dados
--  (Row Level Security abaixo).
-- ============================================================================

create table if not exists public.registros (
  id           text primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  colecao      text not null,
  dados        jsonb not null,
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists registros_dono_colecao_idx
  on public.registros (user_id, colecao);

alter table public.registros enable row level security;

drop policy if exists "registros_somente_do_dono" on public.registros;
create policy "registros_somente_do_dono"
  on public.registros
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.registros to authenticated;

-- ----------------------------------------------------------------------------
--  Controle de "primeiro acesso" (mostra a tela de criar conta quando ainda
--  não existe nenhuma conta neste banco). Leitura liberada; escrita só para
--  quem já entrou.
-- ----------------------------------------------------------------------------

create table if not exists public.vendapro_config (
  id            text primary key,
  tem_conta     boolean not null default false,
  atualizado_em timestamptz not null default now()
);

insert into public.vendapro_config (id, tem_conta)
values ('instalacao', false)
on conflict (id) do nothing;

alter table public.vendapro_config enable row level security;

drop policy if exists "vendapro_config_leitura" on public.vendapro_config;
create policy "vendapro_config_leitura"
  on public.vendapro_config
  for select
  to anon, authenticated
  using (true);

drop policy if exists "vendapro_config_escrita" on public.vendapro_config;
create policy "vendapro_config_escrita"
  on public.vendapro_config
  for update
  to authenticated
  using (true)
  with check (true);

grant select on public.vendapro_config to anon, authenticated;
grant update on public.vendapro_config to authenticated;

-- ----------------------------------------------------------------------------
--  Pronto. Nenhum ajuste extra é necessário.
--
--  IMPORTANTE (para entrar logo após criar a conta):
--  Supabase > Authentication > Providers > Email >
--  desligue "Confirm email" e salve.
--  Sem isso, o Supabase envia um e-mail de confirmação antes do primeiro login.
-- ----------------------------------------------------------------------------
