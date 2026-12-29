-- 0131 · Formulario de contacto de la web (3bconecta.com/contacto.html)
-- Qué hace:
--   1. Tabla contactos_web: guarda lo que escribe una persona en el formulario público de la web.
--   2. Función web_enviar_contacto(...): la única puerta de entrada. La puede llamar cualquiera (sin iniciar sesión), pero solo para
--      AÑADIR un contacto. Valida longitudes y correo, exige la casilla de privacidad y limita el número de envíos.
--   3. Funciones del panel (solo admin y superadmin): ver los contactos, marcarlos como atendidos o descartados con una nota, y borrarlos.
-- Protección de datos:
--   · Nadie puede leer la tabla directamente (ni la web ni la app): RLS activa y sin permisos para anon/authenticated.
--   · La web solo puede insertar a través de la función. No devuelve nada de lo guardado.
--   · Se guarda cuándo se aceptó la política de privacidad.
--   · Límites contra abuso: campo trampa para robots, máximo 3 envíos por correo y hora y 40 envíos en total por hora.
--   · NO hay borrado automático. Los contactos se borran a mano desde el panel (el plazo de conservación lo decide el asesor legal).
--   · No envía correos ni toca ninguna otra tabla: no crea obras ni peticiones. Administración decide qué hacer con cada contacto.
-- Para volver atrás: drop function web_enviar_contacto(text,text,text,text,text,text,boolean,text);
--   drop function panel_contactos_web(text); drop function panel_contacto_web_actualizar(uuid,text,text);
--   drop function panel_contacto_web_borrar(uuid); drop table contactos_web;
begin;

create table if not exists contactos_web (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null check (length(btrim(nombre)) between 2 and 120),
  empresa text check (empresa is null or length(empresa) <= 120),
  email text not null check (length(email) between 5 and 160 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  telefono text check (telefono is null or length(telefono) <= 30),
  servicio text check (servicio is null or length(servicio) <= 80),
  mensaje text check (mensaje is null or length(mensaje) <= 1500),
  consentimiento_at timestamptz not null default now(),
  origen text not null default 'web',
  estado text not null default 'nuevo' check (estado in ('nuevo', 'atendido', 'descartado')),
  nota_admin text check (nota_admin is null or length(nota_admin) <= 600),
  atendido_por uuid references profiles (id) on delete set null,
  atendido_at timestamptz
);
create index if not exists idx_contactos_web_estado on contactos_web (estado, created_at desc);
create index if not exists idx_contactos_web_email on contactos_web (lower(email), created_at desc);
alter table contactos_web enable row level security;
revoke all on table contactos_web from anon, authenticated;

-- 2) Entrada pública ------------------------------------------------------------------------------------------------------
create or replace function web_enviar_contacto(
  p_nombre text, p_empresa text, p_email text, p_telefono text, p_servicio text, p_mensaje text, p_acepta boolean, p_web text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  -- Campo trampa: las personas no lo ven ni lo rellenan. Si viene con texto es un robot: se responde «ok» y no se guarda nada.
  if coalesce(btrim(p_web), '') <> '' then
    return jsonb_build_object('ok', true);
  end if;
  if p_acepta is distinct from true then
    raise exception 'privacidad_no_aceptada' using errcode = 'P0001';
  end if;
  if length(v_nombre) < 2 or length(v_nombre) > 120 then
    raise exception 'nombre_invalido' using errcode = 'P0001';
  end if;
  if length(v_email) < 5 or length(v_email) > 160 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'correo_invalido' using errcode = 'P0001';
  end if;
  if length(coalesce(p_empresa, '')) > 120 or length(coalesce(p_telefono, '')) > 30 or length(coalesce(p_servicio, '')) > 80
     or length(coalesce(p_mensaje, '')) > 1500 then
    raise exception 'texto_demasiado_largo' using errcode = 'P0001';
  end if;
  if (select count(*) from contactos_web where lower(email) = v_email and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from contactos_web where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'demasiados_envios' using errcode = 'P0001';
  end if;
  insert into contactos_web (nombre, empresa, email, telefono, servicio, mensaje, consentimiento_at)
  values (v_nombre, nullif(btrim(coalesce(p_empresa, '')), ''), v_email, nullif(btrim(coalesce(p_telefono, '')), ''),
          nullif(btrim(coalesce(p_servicio, '')), ''), nullif(btrim(coalesce(p_mensaje, '')), ''), now());
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function web_enviar_contacto(text, text, text, text, text, text, boolean, text) from public;
grant execute on function web_enviar_contacto(text, text, text, text, text, text, boolean, text) to anon, authenticated;

-- 3) Panel (solo administración) ------------------------------------------------------------------------------------------
create or replace function panel_contactos_web(p_estado text default null)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if coalesce(auth_role()::text, '') not in ('admin', 'superadmin') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(c) order by c.created_at desc)
    from (
      select id, created_at, nombre, empresa, email, telefono, servicio, mensaje, estado, nota_admin, atendido_at
      from contactos_web
      where p_estado is null or estado = p_estado
      order by created_at desc
      limit 300
    ) c
  ), '[]'::jsonb);
end;
$$;
revoke all on function panel_contactos_web(text) from public, anon;
grant execute on function panel_contactos_web(text) to authenticated;

create or replace function panel_contacto_web_actualizar(p_id uuid, p_estado text, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth_role()::text, '') not in ('admin', 'superadmin') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_estado not in ('nuevo', 'atendido', 'descartado') then
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  update contactos_web
     set estado = p_estado,
         nota_admin = nullif(left(btrim(coalesce(p_nota, '')), 600), ''),
         atendido_por = case when p_estado = 'nuevo' then null else auth.uid() end,
         atendido_at = case when p_estado = 'nuevo' then null else now() end
   where id = p_id;
end;
$$;
revoke all on function panel_contacto_web_actualizar(uuid, text, text) from public, anon;
grant execute on function panel_contacto_web_actualizar(uuid, text, text) to authenticated;

create or replace function panel_contacto_web_borrar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth_role()::text, '') not in ('admin', 'superadmin') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  delete from contactos_web where id = p_id;
end;
$$;
revoke all on function panel_contacto_web_borrar(uuid) from public, anon;
grant execute on function panel_contacto_web_borrar(uuid) to authenticated;

commit;
