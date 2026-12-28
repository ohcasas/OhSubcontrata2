-- 0130 · Diario del día: foto del estado actual de la app (para el apartado «Qué dicen los datos» y los pendientes)
-- Qué hace: crea panel_diario_estado(), que cuenta cómo está la app AHORA (usuarios, cuentas por verificar, peticiones por estado,
-- pedidos del catálogo, documentos, categorías y partidas del catálogo). Solo cuenta: no devuelve nombres ni datos personales.
-- Solo admin y superadmin (si no, error 42501). Solo lectura. Cada bloque va aislado: si una tabla o columna no existe, ese bloque
-- sale «no disponible» y el resto funciona.
-- Para volver atrás: drop function panel_diario_estado();
begin;

create or replace function panel_diario_estado()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r jsonb := '{}'::jsonb;
  q record;
  res jsonb;
begin
  if coalesce(auth_role()::text, '') not in ('admin', 'superadmin') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  for q in
    select * from (values
      ('usuarios', $s$
        select jsonb_build_object('total', count(*), 'pendientes', count(*) filter (where estado_cuenta = 'pendiente'),
                 'suspendidas', count(*) filter (where estado_cuenta = 'suspendida'),
                 'empresas', count(*) filter (where role::text = 'subcontratista'))
        from profiles
      $s$),
      ('obras', $s$
        select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb) from (select estado::text as estado, count(*) as n from obras group by estado) x
      $s$),
      ('obras_particulares', $s$
        select jsonb_build_object('total', count(*)) from obras where origen = 'particular'
      $s$),
      ('pedidos', $s$
        select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb) from (select estado, count(*) as n from catalogo_solicitudes group by estado) x
      $s$),
      ('documentos', $s$
        select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb) from (select estado, count(*) as n from documentos_cuenta group by estado) x
      $s$),
      ('catalogo', $s$
        select jsonb_build_object(
          'categorias', (select count(*) from catalogo_categorias where not es_formulario),
          'categorias_activas', (select count(*) from catalogo_categorias where activa and not es_formulario),
          'categorias_activas_sin_partidas', (select count(*) from catalogo_categorias c where c.activa and not c.es_formulario
              and not exists (select 1 from catalogo_partidas p where p.categoria_codigo = c.codigo and p.activa)),
          'partidas_activas', (select count(*) from catalogo_partidas where activa),
          'partidas_total', (select count(*) from catalogo_partidas))
      $s$),
      ('proveedores', $s$
        select jsonb_build_object('total', count(*), 'publicados', count(*) filter (where publicado)) from catalogo_proveedores
      $s$)
    ) as t(clave, consulta)
  loop
    begin
      execute q.consulta into res;
      r := r || jsonb_build_object(q.clave, coalesce(res, '{}'::jsonb));
    exception when others then
      r := r || jsonb_build_object(q.clave, jsonb_build_object('no_disponible', true));
    end;
  end loop;
  return r;
end;
$$;
revoke all on function panel_diario_estado() from public, anon;
grant execute on function panel_diario_estado() to authenticated;

commit;
