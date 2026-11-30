-- 0108 · Favoritos y pedido guardado del catálogo (para el particular).
-- Ejecutar DESPUÉS de 0107. No enciende nada: sigue dependiendo de ajustes_catalogo.activo.
-- Qué guarda (solo de la propia persona, sin precios, sin datos personales):
--   * Favoritos: qué partidas marcó con el corazón (máx. 100).
--   * Pedido guardado: el pedido a medias (partida, acabado, modalidad, cantidad; máx. 50 líneas) para no perderlo al cerrar la app.
--     El precio NO se guarda: siempre lo calcula el servidor al enviar. Se borra al enviar el pedido o al vaciarlo.
-- Quién lo ve: solo la propia persona (sin políticas de lectura ajenas; todo va por funciones). Ni Administración lo consulta
-- desde el panel. No hay borrados automáticos; el plazo de conservación queda pendiente de validar con el aviso de privacidad.
begin;

create table if not exists catalogo_favoritos (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  partida_id uuid not null references catalogo_partidas (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (usuario_id, partida_id)
);
alter table catalogo_favoritos enable row level security;
-- Sin políticas: nadie accede directamente; solo las funciones de abajo (security definer).
revoke all on catalogo_favoritos from anon, authenticated;

create table if not exists catalogo_pedido_guardado (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  lineas jsonb not null check (jsonb_typeof(lineas) = 'array' and jsonb_array_length(lineas) <= 50),
  updated_at timestamptz not null default now()
);
alter table catalogo_pedido_guardado enable row level security;
revoke all on catalogo_pedido_guardado from anon, authenticated;

create or replace function catalogo_favoritos_listar()
returns uuid[]
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  return coalesce((select array_agg(f.partida_id order by f.created_at desc) from catalogo_favoritos f where f.usuario_id = auth.uid()), '{}');
end;
$$;
revoke all on function catalogo_favoritos_listar() from public, anon;
grant execute on function catalogo_favoritos_listar() to authenticated;

create or replace function catalogo_favorito_poner(p_partida uuid, p_si boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if not catalogo_activo() then raise exception 'El catálogo todavía no está disponible.'; end if;
  if p_si then
    if not exists (select 1 from catalogo_partidas where id = p_partida) then raise exception 'La partida no existe.'; end if;
    if (select count(*) from catalogo_favoritos where usuario_id = v_uid) >= 100 then raise exception 'Has llegado al máximo de 100 favoritos.'; end if;
    insert into catalogo_favoritos (usuario_id, partida_id) values (v_uid, p_partida) on conflict do nothing;
  else
    delete from catalogo_favoritos where usuario_id = v_uid and partida_id = p_partida;
  end if;
end;
$$;
revoke all on function catalogo_favorito_poner(uuid, boolean) from public, anon;
grant execute on function catalogo_favorito_poner(uuid, boolean) to authenticated;

create or replace function catalogo_pedido_guardar(p_lineas jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid(); x jsonb;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' then raise exception 'Pedido no válido.'; end if;
  if jsonb_array_length(p_lineas) = 0 then
    delete from catalogo_pedido_guardado where usuario_id = v_uid;
    return;
  end if;
  if jsonb_array_length(p_lineas) > 50 then raise exception 'El pedido admite hasta 50 partidas.'; end if;
  for x in select * from jsonb_array_elements(p_lineas) loop
    if jsonb_typeof(x) <> 'object'
       or (x ->> 'partida_id') !~ '^[0-9a-f-]{36}$'
       or (x ->> 'acabado') not in ('unico', 'basico', 'medio', 'alto')
       or (x ->> 'modalidad') not in ('mano_obra_materiales', 'solo_mano_obra')
       or (x ->> 'cantidad') !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$' then
      raise exception 'Una de las líneas del pedido no es válida.';
    end if;
  end loop;
  -- Solo se guardan los cuatro campos conocidos (nada de precios ni texto libre)
  insert into catalogo_pedido_guardado (usuario_id, lineas, updated_at)
  select v_uid, jsonb_agg(jsonb_build_object('partida_id', e ->> 'partida_id', 'acabado', e ->> 'acabado', 'modalidad', e ->> 'modalidad', 'cantidad', (e ->> 'cantidad')::numeric)), now()
    from jsonb_array_elements(p_lineas) e
  on conflict (usuario_id) do update set lineas = excluded.lineas, updated_at = now();
end;
$$;
revoke all on function catalogo_pedido_guardar(jsonb) from public, anon;
grant execute on function catalogo_pedido_guardar(jsonb) to authenticated;

create or replace function catalogo_pedido_leer()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  return coalesce((select lineas from catalogo_pedido_guardado where usuario_id = auth.uid()), '[]'::jsonb);
end;
$$;
revoke all on function catalogo_pedido_leer() from public, anon;
grant execute on function catalogo_pedido_leer() to authenticated;

commit;