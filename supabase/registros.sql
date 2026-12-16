-- Tabelas principais do sistema (mantidas para preservar os dados existentes).
create table if not exists public.registros (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  colecao text not null,
  dados jsonb not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists registros_dono_colecao_idx on public.registros(user_id, colecao);
alter table public.registros enable row level security;
grant select, insert, update, delete on public.registros to authenticated;

create table if not exists public.vendapro_config (
  id text primary key,
  tem_conta boolean not null default false,
  atualizado_em timestamptz not null default now()
);
insert into public.vendapro_config(id, tem_conta)
values ('instalacao', false)
on conflict (id) do nothing;
alter table public.vendapro_config enable row level security;
drop policy if exists "vendapro_config_leitura" on public.vendapro_config;
create policy "vendapro_config_leitura" on public.vendapro_config
for select to anon, authenticated using (true);
grant select on public.vendapro_config to anon, authenticated;

-- Controle de acesso compartilhado da IB Shalom Internacional
-- Execute este script no SQL Editor do Supabase. É seguro reexecutar.

create table if not exists public.perfis_usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text not null default '',
  status text not null default 'pendente' check (status in ('pendente','aprovado','bloqueado')),
  papel text not null default 'consulta' check (papel in ('administrador','operador','consulta')),
  principal boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.perfis_usuarios enable row level security;
revoke all on public.perfis_usuarios from anon, authenticated;
grant select on public.perfis_usuarios to authenticated;

create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfis_usuarios (id, nome, email, status, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', split_part(coalesce(new.email,''),'@',1)),
    coalesce(new.email,''),
    'pendente',
    'consulta'
  )
  on conflict (id) do nothing;

  -- Se ainda não existe administrador principal, a primeira conta criada
  -- recebe esse papel automaticamente.
  if not exists (select 1 from public.perfis_usuarios where principal=true) then
    update public.perfis_usuarios
    set status='aprovado', papel='administrador', principal=true, atualizado_em=now()
    where id=new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario_perfil on auth.users;
create trigger ao_criar_usuario_perfil
after insert on auth.users
for each row execute function public.criar_perfil_novo_usuario();

insert into public.perfis_usuarios (id, nome, email, status, papel, criado_em)
select u.id,
       coalesce(u.raw_user_meta_data->>'nome', split_part(coalesce(u.email,''),'@',1)),
       coalesce(u.email,''),
       'pendente',
       'consulta',
       coalesce(u.created_at, now())
from auth.users u
on conflict (id) do nothing;

-- A primeira conta já existente vira administradora principal.
-- As demais contas permanecem pendentes até aprovação.
with primeiro_usuario as (
  select id from public.perfis_usuarios order by criado_em asc, id asc limit 1
)
update public.perfis_usuarios p
set status='aprovado', papel='administrador', principal=true, atualizado_em=now()
from primeiro_usuario u
where p.id=u.id and not exists (
  select 1 from public.perfis_usuarios x where x.principal=true
);

create or replace function public.meu_perfil()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare resultado jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sessão não autenticada.';
  end if;
  select jsonb_build_object(
    'id', p.id,
    'nome', p.nome,
    'email', p.email,
    'status', p.status,
    'papel', p.papel,
    'principal', p.principal
  ) into resultado
  from public.perfis_usuarios p
  where p.id=auth.uid();
  if resultado is null then
    raise exception 'Perfil não encontrado. Execute o script de configuração no Supabase.';
  end if;
  return resultado;
end;
$$;

create or replace function public.listar_usuarios()
returns table (
  id uuid,
  nome text,
  email text,
  status text,
  papel text,
  principal boolean,
  criado_em timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.perfis_usuarios p
    where p.id=auth.uid() and p.status='aprovado' and p.papel='administrador'
  ) then
    raise exception 'Apenas administradores podem consultar os usuários.';
  end if;
  return query
  select p.id,p.nome,p.email,p.status,p.papel,p.principal,p.criado_em
  from public.perfis_usuarios p
  order by case p.status when 'pendente' then 0 when 'aprovado' then 1 else 2 end,
           p.criado_em asc;
end;
$$;

create or replace function public.gerenciar_usuario(p_usuario_id uuid, p_status text, p_papel text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare alvo public.perfis_usuarios%rowtype;
begin
  if not exists (
    select 1 from public.perfis_usuarios p
    where p.id=auth.uid() and p.status='aprovado' and p.papel='administrador'
  ) then
    raise exception 'Apenas administradores podem alterar permissões.';
  end if;
  if p_status not in ('pendente','aprovado','bloqueado') then
    raise exception 'Status de usuário inválido.';
  end if;
  if p_papel not in ('administrador','operador','consulta') then
    raise exception 'Permissão inválida.';
  end if;
  select * into alvo from public.perfis_usuarios where id=p_usuario_id for update;
  if not found then raise exception 'Usuário não encontrado.'; end if;
  -- Apenas o administrador principal pode conceder, retirar ou alterar outro administrador.
  if (alvo.papel = 'administrador' or p_papel = 'administrador')
     and not exists (
       select 1 from public.perfis_usuarios p
       where p.id=auth.uid() and p.status='aprovado'
         and p.papel='administrador' and p.principal=true
     ) then
    raise exception 'Somente o administrador principal pode gerenciar permissões de administrador.';
  end if;
  if alvo.id=auth.uid() and not alvo.principal then
    raise exception 'Para evitar perder o acesso, não altere sua própria permissão. Peça a outro administrador.';
  end if;
  if alvo.principal and (p_status <> 'aprovado' or p_papel <> 'administrador') then
    raise exception 'A conta administradora principal não pode ser bloqueada ou rebaixada.';
  end if;
  update public.perfis_usuarios
  set status=p_status, papel=p_papel, atualizado_em=now()
  where id=p_usuario_id;
  return jsonb_build_object('ok',true,'id',p_usuario_id,'status',p_status,'papel',p_papel);
end;
$$;

revoke all on function public.meu_perfil() from public, anon;
revoke all on function public.listar_usuarios() from public, anon;
revoke all on function public.gerenciar_usuario(uuid,text,text) from public, anon;
grant execute on function public.meu_perfil() to authenticated;
grant execute on function public.listar_usuarios() to authenticated;
grant execute on function public.gerenciar_usuario(uuid,text,text) to authenticated;

create or replace function public.usuario_aprovado()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis_usuarios p
    where p.id=auth.uid() and p.status='aprovado'
  );
$$;

create or replace function public.usuario_pode_escrever()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis_usuarios p
    where p.id=auth.uid() and p.status='aprovado'
      and p.papel in ('administrador','operador')
  );
$$;

revoke all on function public.usuario_aprovado() from public, anon;
revoke all on function public.usuario_pode_escrever() from public, anon;
grant execute on function public.usuario_aprovado() to authenticated;
grant execute on function public.usuario_pode_escrever() to authenticated;

-- Dados compartilhados: qualquer conta aprovada pode consultar os mesmos registros.
-- Somente administradores e operadores podem gravar; contas de consulta são somente leitura.
drop policy if exists "registros_somente_do_dono" on public.registros;
drop policy if exists "registros_usuarios_aprovados_leitura" on public.registros;
drop policy if exists "registros_usuarios_aprovados_escrita" on public.registros;
drop policy if exists "registros_usuarios_aprovados_atualizacao" on public.registros;
drop policy if exists "registros_usuarios_aprovados_exclusao" on public.registros;

create policy "registros_usuarios_aprovados_leitura"
on public.registros for select to authenticated
using (public.usuario_aprovado());

create policy "registros_usuarios_aprovados_escrita"
on public.registros for insert to authenticated
with check (public.usuario_pode_escrever());

create policy "registros_usuarios_aprovados_atualizacao"
on public.registros for update to authenticated
using (public.usuario_pode_escrever())
with check (public.usuario_pode_escrever());

create policy "registros_usuarios_aprovados_exclusao"
on public.registros for delete to authenticated
using (public.usuario_pode_escrever());

grant select, insert, update, delete on public.registros to authenticated;

-- Configuração de instalação não concede privilégios administrativos.
drop policy if exists "vendapro_config_escrita" on public.vendapro_config;
create policy "vendapro_config_escrita"
on public.vendapro_config for update to authenticated
using (id='instalacao')
with check (id='instalacao' and tem_conta=true);
grant select, update on public.vendapro_config to authenticated;


-- Define explicitamente a conta proprietária do sistema como administradora principal.
-- Isso corrige instalações em que outra conta foi cadastrada primeiro.
do $$
declare
  v_admin_id uuid;
begin
  select u.id
    into v_admin_id
  from auth.users u
  where lower(u.email) = lower('jhonsaillon54@gmail.com')
  limit 1;

  if v_admin_id is null then
    raise exception 'A conta jhonsaillon54@gmail.com não foi encontrada em Authentication > Users. Confirme o e-mail e execute novamente.';
  end if;

  -- Remove primeiro a marcação anterior para evitar conflito com o índice único.
  update public.perfis_usuarios
  set principal=false, atualizado_em=now()
  where principal=true and id <> v_admin_id;

  -- Garante que exista um perfil e libera a conta proprietária.
  insert into public.perfis_usuarios (id, nome, email, status, papel, principal)
  select u.id,
         coalesce(u.raw_user_meta_data->>'nome', split_part(coalesce(u.email,''),'@',1)),
         coalesce(u.email,''),
         'aprovado',
         'administrador',
         true
  from auth.users u
  where u.id = v_admin_id
  on conflict (id) do update
    set status='aprovado',
        papel='administrador',
        principal=true,
        atualizado_em=now();
end;
$$;

-- Impede que duas contas sejam marcadas como administradoras principais.
create unique index if not exists perfis_usuarios_unico_principal_idx
on public.perfis_usuarios (principal)
where principal=true;


-- Exclusão permanente de contas: somente o administrador principal pode executar.
-- A exclusão em auth.users remove também o perfil e os registros vinculados (ON DELETE CASCADE).
create or replace function public.excluir_usuario(p_usuario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_alvo public.perfis_usuarios%rowtype;
begin
  if not exists (
    select 1 from public.perfis_usuarios p
    where p.id=auth.uid() and p.status='aprovado'
      and p.papel='administrador' and p.principal=true
  ) then
    raise exception 'Somente o administrador principal pode excluir contas.';
  end if;
  if p_usuario_id is null or p_usuario_id=auth.uid() then
    raise exception 'Não é permitido excluir a própria conta administradora principal.';
  end if;
  select * into v_alvo from public.perfis_usuarios where id=p_usuario_id for update;
  if not found then raise exception 'Usuário não encontrado.'; end if;
  if v_alvo.principal then raise exception 'A conta administradora principal não pode ser excluída.'; end if;
  delete from auth.users where id=p_usuario_id;
  return jsonb_build_object('ok', true, 'id', p_usuario_id);
end;
$$;
revoke all on function public.excluir_usuario(uuid) from public, anon;
grant execute on function public.excluir_usuario(uuid) to authenticated;
