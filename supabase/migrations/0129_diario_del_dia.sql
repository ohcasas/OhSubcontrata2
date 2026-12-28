-- 0129 · Diario del día (panel de administración)
-- Qué hace:
--   1. Tabla diario_notas: notas que escribe Administración a mano para un día («qué he hecho hoy»). Solo la ven y editan admins.
--   2. Función panel_diario(dia): junta en un solo JSON todo lo que pasó ese día en la app (altas, cuentas, documentos, obras,
--      pedidos del catálogo, ofertas, pagos, contratos, mensajes, cambios de precios y catálogo, auditoría) para imprimirlo en PDF.
-- Protección de datos:
--   · Solo admin y superadmin pueden ejecutarla (si no, error 42501).
--   · No devuelve teléfonos, correos, direcciones ni documentos de identidad. Las personas salen como «Nombre I.» (nombre + inicial).
--   · De los mensajes de chat solo se cuentan (nunca se devuelve el texto).
--   · Cada sección va aislada: si una tabla o columna no existiera en tu base de datos, esa sección sale marcada «no disponible»
--     y el resto del diario funciona igual.
--   · Solo lectura: no modifica nada ni envía nada. Las horas son hora de Madrid.
-- Para volver atrás: drop function panel_diario(date); drop function diario_nombre(uuid); drop table diario_notas;
begin;

-- 1) Notas del día ---------------------------------------------------------------------------------------------------
create table if not exists diario_notas (
  id uuid primary key default gen_random_uuid(),
  dia date not null,
  texto text not null check (length(btrim(texto)) between 3 and 600),
  autor uuid references profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists idx_diario_notas_dia on diario_notas (dia, created_at);
alter table diario_notas enable row level security;
drop policy if exists diario_notas_admin on diario_notas;
create policy diario_notas_admin on diario_notas for all to authenticated
  using (coalesce(auth_role()::text, '') in ('admin', 'superadmin'))
  with check (coalesce(auth_role()::text, '') in ('admin', 'superadmin'));
revoke all on table diario_notas from anon, authenticated;
grant select, insert, update, delete on table diario_notas to authenticated;

-- 2) Nombre corto de una persona: «Ainhoa L.» ------------------------------------------------------------------------
create or replace function diario_nombre(p_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_id is null then 'Sistema'
    else coalesce(
      (select nullif(btrim(split_part(btrim(p.nombre_completo), ' ', 1)
              || ' ' || coalesce(left(nullif(split_part(btrim(p.nombre_completo), ' ', 2), ''), 1) || '.', '')), '')
         from profiles p where p.id = p_id),
      'Sin nombre')
  end;
$$;
revoke all on function diario_nombre(uuid) from public, anon, authenticated;

-- 3) El diario ----------------------------------------------------------------------------------------------------------
create or replace function panel_diario(p_dia date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dia date;
  d0 timestamptz;
  d1 timestamptz;
  r jsonb := '{}'::jsonb;
  q record;
  res jsonb;
begin
  if coalesce(auth_role()::text, '') not in ('admin', 'superadmin') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  v_dia := coalesce(p_dia, (now() at time zone 'Europe/Madrid')::date);
  d0 := v_dia::timestamp at time zone 'Europe/Madrid';
  d1 := (v_dia + 1)::timestamp at time zone 'Europe/Madrid';

  for q in
    select * from (values
      ('altas', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.id), 'tipo', x.role::text, 'estado', x.estado_cuenta) order by x.t), '[]'::jsonb)
        from (select p.id, p.role, p.estado_cuenta, p.created_at as t from profiles p
              where p.created_at >= $1 and p.created_at < $2 order by p.created_at limit 300) x
      $s$),
      ('cuentas', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.profile_id), 'de', x.estado_anterior, 'a', x.estado_nuevo, 'motivo', x.motivo,
                 'hecho_por', diario_nombre(x.hecho_por)) order by x.t), '[]'::jsonb)
        from (select h.profile_id, h.estado_anterior, h.estado_nuevo, h.motivo, h.hecho_por, h.created_at as t
              from cuenta_historial h where h.created_at >= $1 and h.created_at < $2 order by h.created_at limit 300) x
      $s$),
      ('documentos_subidos', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.profile_id), 'tipo', x.tipo, 'estado', x.estado) order by x.t), '[]'::jsonb)
        from (select d.profile_id, d.tipo, d.estado, d.created_at as t from documentos_cuenta d
              where d.created_at >= $1 and d.created_at < $2 order by d.created_at limit 300) x
      $s$),
      ('documentos_revisados', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.profile_id), 'tipo', x.tipo, 'estado', x.estado, 'motivo', x.motivo_rechazo,
                 'revisor', diario_nombre(x.revisado_por)) order by x.t), '[]'::jsonb)
        from (select d.profile_id, d.tipo, d.estado, d.motivo_rechazo, d.revisado_por, d.revisado_en as t from documentos_cuenta d
              where d.revisado_en >= $1 and d.revisado_en < $2 order by d.revisado_en limit 300) x
      $s$),
      ('obras', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'titulo', x.titulo, 'referencia', x.referencia, 'origen', x.origen, 'estado', x.estado::text,
                 'quien', diario_nombre(x.creado_por)) order by x.t), '[]'::jsonb)
        from (select o.titulo, o.referencia, o.origen, o.estado, o.creado_por, o.created_at as t from obras o
              where o.created_at >= $1 and o.created_at < $2 order by o.created_at limit 300) x
      $s$),
      ('obras_revision', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'titulo', x.titulo, 'de', x.estado_anterior, 'a', x.estado_nuevo, 'motivo', x.motivo,
                 'hecho_por', diario_nombre(x.hecho_por)) order by x.t), '[]'::jsonb)
        from (select o.titulo, h.estado_anterior, h.estado_nuevo, h.motivo, h.hecho_por, h.created_at as t
              from obra_revision_historial h left join obras o on o.id = h.obra_id
              where h.created_at >= $1 and h.created_at < $2 order by h.created_at limit 300) x
      $s$),
      ('pedidos', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.usuario_id), 'tipo', x.tipo, 'modalidad', x.modalidad, 'estado', x.estado,
                 'total_bajo', x.total_bajo, 'total_alto', x.total_alto) order by x.t), '[]'::jsonb)
        from (select s.usuario_id, s.tipo, s.modalidad, s.estado, s.total_bajo, s.total_alto, s.created_at as t
              from catalogo_solicitudes s where s.created_at >= $1 and s.created_at < $2 order by s.created_at limit 300) x
      $s$),
      ('pedidos_revisados', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.usuario_id), 'estado', x.estado, 'revisor', diario_nombre(x.revisada_por)) order by x.t), '[]'::jsonb)
        from (select s.usuario_id, s.estado, s.revisada_por, s.revisada_en as t
              from catalogo_solicitudes s where s.revisada_en >= $1 and s.revisada_en < $2 order by s.revisada_en limit 300) x
      $s$),
      ('postulaciones', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'titulo', x.titulo, 'estado', x.estado::text, 'oferta', x.oferta_economica) order by x.t), '[]'::jsonb)
        from (select o.titulo, p.estado, p.oferta_economica, p.created_at as t
              from postulaciones p left join obras o on o.id = p.obra_id
              where p.created_at >= $1 and p.created_at < $2 order by p.created_at limit 300) x
      $s$),
      ('ofertas_ajustadas', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'titulo', x.titulo, 'antes', x.oferta_antes, 'despues', x.oferta_despues, 'motivo', x.motivo,
                 'quien', diario_nombre(x.quien)) order by x.t), '[]'::jsonb)
        from (select o.titulo, h.oferta_antes, h.oferta_despues, h.motivo, h.quien, h.cuando as t
              from postulaciones_ofertas_historial h
              left join postulaciones p on p.id = h.postulacion_id left join obras o on o.id = p.obra_id
              where h.cuando >= $1 and h.cuando < $2 order by h.cuando limit 300) x
      $s$),
      ('pagos_catalogo', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'quien', diario_nombre(x.usuario_id), 'estado', x.estado, 'total_eur', round(x.total_cents / 100.0, 2),
                 'cobrado', x.cobrado_en is not null) order by x.t), '[]'::jsonb)
        from (select c.usuario_id, c.estado, c.total_cents, c.cobrado_en, c.created_at as t
              from catalogo_pagos c where (c.created_at >= $1 and c.created_at < $2) or (c.cobrado_en >= $1 and c.cobrado_en < $2)
              order by c.created_at limit 300) x
      $s$),
      ('pagos_obra', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'titulo', x.titulo, 'estado', x.estado, 'importe_eur', round(x.importe_cents / 100.0, 2)) order by x.t), '[]'::jsonb)
        from (select o.titulo, p.estado, p.importe_cents, p.created_at as t
              from pagos p left join obras o on o.id = p.obra_id
              where (p.created_at >= $1 and p.created_at < $2) or (p.pagado_at >= $1 and p.pagado_at < $2)
                 or (p.liberado_at >= $1 and p.liberado_at < $2)
              order by p.created_at limit 300) x
      $s$),
      ('contratos_firmados', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'titulo', x.titulo, 'tipo', x.tipo) order by x.t), '[]'::jsonb)
        from (select c.titulo, c.tipo, c.firmado_at as t from contratos c
              where c.firmado_at >= $1 and c.firmado_at < $2 order by c.firmado_at limit 300) x
      $s$),
      ('mensajes', $s$
        select jsonb_build_object('total', count(*), 'conversaciones', count(distinct m.conversacion_id),
                 'automaticos', count(*) filter (where m.emisor_id is null))
        from chat_mensajes m where m.created_at >= $1 and m.created_at < $2
      $s$),
      ('cambios_precios', $s$
        select coalesce(jsonb_agg(jsonb_build_object('hora', to_char(x.t at time zone 'Europe/Madrid', 'HH24:MI'),
                 'tabla', x.tabla, 'accion', x.accion, 'quien', diario_nombre(x.quien)) order by x.t), '[]'::jsonb)
        from (select h.tabla, h.accion, h.quien, h.cuando as t from config_precios_historial h
              where h.cuando >= $1 and h.cuando < $2 order by h.cuando limit 500) x
      $s$),
      ('actividad', $s$
        select coalesce(jsonb_agg(jsonb_build_object('accion', y.accion, 'veces', y.n) order by y.n desc, y.accion), '[]'::jsonb)
        from (select a.accion, count(*) as n from registro_actividad a
              where a.created_at >= $1 and a.created_at < $2 group by a.accion) y
      $s$),
      ('auditoria', $s$
        select coalesce(jsonb_agg(jsonb_build_object('accion', y.accion, 'veces', y.n) order by y.n desc, y.accion), '[]'::jsonb)
        from (select a.accion, count(*) as n from logs_auditoria a
              where a.created_at >= $1 and a.created_at < $2 group by a.accion) y
      $s$),
      ('notas', $s$
        select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'texto', n.texto, 'autor', diario_nombre(n.autor),
                 'hora', to_char(n.created_at at time zone 'Europe/Madrid', 'HH24:MI')) order by n.created_at), '[]'::jsonb)
        from diario_notas n where n.dia = ($1 at time zone 'Europe/Madrid')::date
      $s$)
    ) as t(clave, consulta)
  loop
    begin
      execute q.consulta using d0, d1 into res;
      r := r || jsonb_build_object(q.clave, coalesce(res, '[]'::jsonb));
    exception when others then
      r := r || jsonb_build_object(q.clave, jsonb_build_object('no_disponible', true));
    end;
  end loop;

  return jsonb_build_object('dia', v_dia, 'generado', now(), 'por', diario_nombre(auth.uid()), 'secciones', r);
end;
$$;
revoke all on function panel_diario(date) from public, anon;
grant execute on function panel_diario(date) to authenticated;

commit;
