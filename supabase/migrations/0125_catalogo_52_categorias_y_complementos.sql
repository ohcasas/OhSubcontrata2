-- 0125 · Catálogo de particulares: las 52 categorías por fases de obra + complementos del pedido.
-- Ejecutar DESPUÉS de 0121. Se puede ejecutar más de una vez. NO borra nada y NO cambia ningún precio.
-- Qué hace
--   1. Categorías: añade grupo (fase de obra) y su orden a catalogo_categorias, y crea las 52 categorías de la imagen
--      «3B Conecta · 52 categorías y servicios», ordenadas como se construye una casa. Nacen DESACTIVADAS (activa = false):
--      la app antigua sigue viendo solo las categorías activas de siempre, y la app nueva enseña las 52 y deja pedir
--      presupuesto a medida en las que aún no tienen partidas. Para dejar una categoría lista para pedir:
--        update catalogo_categorias set activa = true where codigo = 'sanitarios';   (cuando tenga partidas publicadas)
--      Si algún código ya existía (aislamientos), se actualiza su nombre, grupo y orden, pero conserva si estaba activa.
--   2. Función catalogo_categorias_inicio(): lo que usa la pantalla principal de la app (las 52, con nº de partidas).
--   3. Complementos del pedido: tabla catalogo_complementos («si el pedido lleva la categoría X, sugerir la Y»), reglas
--      iniciales de ejemplo (Administración las cambia desde el panel) y la función catalogo_complementos_sugeridos().
--   4. Funciones del panel: panel_cat_complementos(), panel_cat_complemento_guardar(), panel_cat_complemento_borrar().
-- Los acabados básico/medio/alto dejan de usarse en la app: no se toca ninguna tabla; las partidas nuevas se dan de alta con
-- acabado «unico». Las 17 categorías antiguas se retiran con 0126 (aparte, a propósito: léela antes de ejecutarla).
-- Para volver atrás: drop table catalogo_complementos; drop function catalogo_categorias_inicio();
--   alter table catalogo_categorias drop column grupo, drop column grupo_orden, drop column grupo_numerado;
--   delete from catalogo_categorias where grupo is null... (solo si no hay partidas en las nuevas).
begin;

-- 1) Fases de obra ------------------------------------------------------------------------------------------------
alter table catalogo_categorias add column if not exists grupo text check (grupo is null or length(btrim(grupo)) between 2 and 40);
alter table catalogo_categorias add column if not exists grupo_orden integer not null default 0;
alter table catalogo_categorias add column if not exists grupo_numerado boolean not null default true;

-- (codigo, nombre, grupo, grupo_orden, grupo_numerado, orden). El código es también el nombre del icono de la app.
with n (codigo, nombre, grupo, grupo_orden, grupo_numerado, orden) as (values
  ('obra_nueva',                  'Obra nueva y ampliaciones',          'Empieza aquí',              1, false,  1),
  ('reformas_integrales',         'Reformas integrales y parciales',    'Empieza aquí',              1, false,  2),
  ('urgencias_24h',               'Urgencias 24 horas',                 'Empieza aquí',              1, false,  3),
  ('proyectos_licencias',         'Proyectos y licencias',              'Antes de empezar',          2, true,   4),
  ('topografia_geotecnia',        'Topografía y geotecnia',             'Antes de empezar',          2, true,   5),
  ('gestoria_tramites',           'Gestoría y trámites',                'Antes de empezar',          2, true,   6),
  ('financiacion_hipotecas',      'Financiación e hipotecas',           'Antes de empezar',          2, true,   7),
  ('peritaciones_tasaciones',     'Peritaciones y tasaciones',          'Antes de empezar',          2, true,   8),
  ('seguridad_prevencion_obra',   'Seguridad y prevención en obra',     'Antes de empezar',          2, true,   9),
  ('demoliciones',                'Demoliciones',                       'Preparar el terreno',       3, true,  10),
  ('movimiento_tierras',          'Movimiento de tierras',              'Preparar el terreno',       3, true,  11),
  ('maquinaria_alquiler',         'Maquinaria de alquiler',             'Preparar el terreno',       3, true,  12),
  ('residuos',                    'Residuos',                           'Preparar el terreno',       3, true,  13),
  ('materiales_construccion',     'Materiales de construcción',         'Preparar el terreno',       3, true,  14),
  ('mudanzas_transportes',        'Mudanzas y transportes',             'Preparar el terreno',       3, true,  15),
  ('cimentaciones',               'Cimentaciones',                      'Estructura',                4, true,  16),
  ('estructuras',                 'Estructuras',                        'Estructura',                4, true,  17),
  ('control_calidad_ensayos',     'Control de calidad y ensayos',       'Estructura',                4, true,  18),
  ('fachadas',                    'Fachadas',                           'Cerramientos y envolvente', 5, true,  19),
  ('cubiertas',                   'Cubiertas',                          'Cerramientos y envolvente', 5, true,  20),
  ('impermeabilizaciones',        'Impermeabilizaciones',               'Cerramientos y envolvente', 5, true,  21),
  ('aislamientos',                'Aislamientos',                       'Cerramientos y envolvente', 5, true,  22),
  ('carpinterias',                'Carpinterías',                       'Cerramientos y envolvente', 5, true,  23),
  ('tabiques_trasdosados',        'Tabiques y trasdosados',             'Cerramientos y envolvente', 5, true,  24),
  ('instalaciones',               'Instalaciones',                      'Instalaciones',             6, true,  25),
  ('energia_suministros',         'Energía y suministros',              'Instalaciones',             6, true,  26),
  ('seguridad_alarmas',           'Seguridad y alarmas',                'Instalaciones',             6, true,  27),
  ('revestimientos_acabados',     'Revestimientos y acabados',          'Acabados',                  7, true,  28),
  ('suelos_pavimentos',           'Suelos y pavimentos',                'Acabados',                  7, true,  29),
  ('falsos_techos',               'Falsos techos',                      'Acabados',                  7, true,  30),
  ('cocinas',                     'Cocinas',                            'Acabados',                  7, true,  31),
  ('sanitarios',                  'Sanitarios',                         'Acabados',                  7, true,  32),
  ('remates_ayudas',              'Remates y ayudas',                   'Acabados',                  7, true,  33),
  ('urbanizacion',                'Urbanización',                       'Exterior y entrega',        8, true,  34),
  ('jardineria_exterior',         'Jardinería y mantenimiento exterior','Exterior y entrega',        8, true,  35),
  ('piscinas',                    'Piscinas y mantenimiento',           'Exterior y entrega',        8, true,  36),
  ('limpieza_obra',               'Limpieza de obra',                   'Exterior y entrega',        8, true,  37),
  ('oct_oca',                     'OCT y OCA',                          'Exterior y entrega',        8, true,  38),
  ('accesibilidad_movilidad',     'Accesibilidad y movilidad',          'Exterior y entrega',        8, true,  39),
  ('interiorismo_decoracion',     'Interiorismo y decoración',          'Equipar tu casa',           9, true,  40),
  ('mobiliario_electrodomesticos','Mobiliario y electrodomésticos',     'Equipar tu casa',           9, true,  41),
  ('manitas_reparaciones',        'Manitas y reparaciones',             'Equipar tu casa',           9, true,  42),
  ('mi_inmueble',                 'Mi inmueble',                        'Vivir en tu casa',         10, true,  43),
  ('planes_mantenimiento',        'Planes de mantenimiento',            'Vivir en tu casa',         10, true,  44),
  ('mantenimiento_instalaciones', 'Mantenimiento de instalaciones',     'Vivir en tu casa',         10, true,  45),
  ('reparacion_electrodomesticos','Reparación de electrodomésticos',    'Vivir en tu casa',         10, true,  46),
  ('limpieza_hogar',              'Limpieza del hogar',                 'Vivir en tu casa',         10, true,  47),
  ('control_plagas',              'Control de plagas',                  'Vivir en tu casa',         10, true,  48),
  ('seguros_hogar',               'Seguros del hogar',                  'Gestión y papeles',        11, false, 49),
  ('administracion_fincas',       'Administración de fincas',           'Gestión y papeles',        11, false, 50),
  ('abogados_conflictos',         'Abogados y conflictos',              'Gestión y papeles',        11, false, 51),
  ('venta_alquiler_inmuebles',    'Venta y alquiler de inmuebles',      'Gestión y papeles',        11, false, 52)
)
insert into catalogo_categorias (codigo, nombre, icono, es_formulario, orden, activa, grupo, grupo_orden, grupo_numerado)
select codigo, nombre, codigo, false, orden, false, grupo, grupo_orden, grupo_numerado from n
on conflict (codigo) do update
  set nombre = excluded.nombre, icono = excluded.icono, es_formulario = false, orden = excluded.orden,
      grupo = excluded.grupo, grupo_orden = excluded.grupo_orden, grupo_numerado = excluded.grupo_numerado;
-- (activa NO se toca en las que ya existían.)

-- Las categorías antiguas se quedan detrás de las nuevas mientras no se ejecute 0126.
update catalogo_categorias set orden = orden + 1000 where grupo is null and orden < 1000 and codigo <> 'otro';

-- 2) Lo que usa la pantalla principal ------------------------------------------------------------------------------
-- Devuelve las 52 (activas o no) con su fase y cuántas partidas activas tienen. Solo lectura, para cualquier usuario con sesión.
create or replace function catalogo_categorias_inicio()
returns table (codigo text, nombre text, icono text, grupo text, grupo_orden integer, grupo_numerado boolean,
               orden integer, activa boolean, n_partidas integer)
language sql
stable
security definer
set search_path = public
as $$
  select c.codigo, c.nombre, c.icono, c.grupo, c.grupo_orden, c.grupo_numerado, c.orden, c.activa,
         (select count(*)::integer from catalogo_partidas p where p.categoria_codigo = c.codigo and p.activa and c.activa)
  from catalogo_categorias c
  where c.grupo is not null and not c.es_formulario
  order by c.grupo_orden, c.orden;
$$;
revoke all on function catalogo_categorias_inicio() from public, anon;
grant execute on function catalogo_categorias_inicio() to authenticated;

-- 3) Complementos --------------------------------------------------------------------------------------------------
-- Una regla dice: «si el pedido lleva partidas de categoria_origen, sugerir categoria_complemento».
-- Si partida_id está puesto, la app añade esa partida directamente; si no, abre la categoría para elegir.
create table if not exists catalogo_complementos (
  id uuid primary key default gen_random_uuid(),
  categoria_origen text not null references catalogo_categorias (codigo) on update cascade on delete cascade,
  categoria_complemento text not null references catalogo_categorias (codigo) on update cascade on delete cascade,
  partida_id uuid references catalogo_partidas (id) on delete cascade,
  motivo text not null check (length(btrim(motivo)) between 3 and 90),
  orden integer not null default 0,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  constraint catalogo_complementos_distintas check (categoria_origen <> categoria_complemento)
);
create unique index if not exists uq_catalogo_complementos
  on catalogo_complementos (categoria_origen, categoria_complemento, coalesce(partida_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists idx_catalogo_complementos_origen on catalogo_complementos (categoria_origen) where activa;

alter table catalogo_complementos enable row level security;
drop policy if exists catalogo_complementos_admin on catalogo_complementos;
create policy catalogo_complementos_admin on catalogo_complementos for all to authenticated
  using (catalogo_es_admin()) with check (catalogo_es_admin());
revoke all on table catalogo_complementos from anon, authenticated;
grant select, insert, update, delete on table catalogo_complementos to authenticated;

drop trigger if exists trg_hist_catalogo_complementos on catalogo_complementos;
create trigger trg_hist_catalogo_complementos after insert or update or delete on catalogo_complementos
  for each row execute function trg_config_precios_historial();

-- Reglas iniciales (ejemplo, editables desde el panel). Solo se cargan si la tabla está vacía.
insert into catalogo_complementos (categoria_origen, categoria_complemento, motivo, orden)
select * from (values
  ('sanitarios',              'residuos',                  'Para retirar los sanitarios antiguos',              1),
  ('sanitarios',              'mudanzas_transportes',      'Para llevar los sanitarios a la obra',              2),
  ('sanitarios',              'instalaciones',             'Para conectar los sanitarios',                      3),
  ('sanitarios',              'limpieza_obra',             'Para dejar el baño limpio al terminar',             4),
  ('cocinas',                 'instalaciones',             'Para conectar fregadero y electrodomésticos',       1),
  ('cocinas',                 'residuos',                  'Para retirar la cocina antigua',                    2),
  ('cocinas',                 'revestimientos_acabados',   'Para repasar las paredes tras el montaje',          3),
  ('cocinas',                 'limpieza_obra',             'Para dejar la cocina limpia al terminar',           4),
  ('suelos_pavimentos',       'residuos',                  'Para retirar el suelo antiguo',                     1),
  ('suelos_pavimentos',       'remates_ayudas',            'Para rematar rodapiés y encuentros',                2),
  ('suelos_pavimentos',       'limpieza_obra',             'Para dejar el suelo limpio al terminar',            3),
  ('revestimientos_acabados', 'remates_ayudas',            'Para los remates y encuentros',                     1),
  ('revestimientos_acabados', 'residuos',                  'Para retirar el material sobrante',                 2),
  ('revestimientos_acabados', 'limpieza_obra',             'Para dejarlo limpio al terminar',                   3),
  ('falsos_techos',           'instalaciones',             'Para luces y conexiones en el techo',               1),
  ('falsos_techos',           'remates_ayudas',            'Para los remates con las paredes',                  2),
  ('tabiques_trasdosados',    'aislamientos',              'Para aislar del ruido y del frío',                  1),
  ('tabiques_trasdosados',    'remates_ayudas',            'Para los remates y encuentros',                     2),
  ('demoliciones',            'residuos',                  'Para retirar los escombros',                        1),
  ('demoliciones',            'maquinaria_alquiler',       'Para la maquinaria que haga falta',                 2),
  ('demoliciones',            'seguridad_prevencion_obra', 'Para proteger la obra y a las personas',            3),
  ('movimiento_tierras',      'maquinaria_alquiler',       'Para la maquinaria de excavación',                  1),
  ('movimiento_tierras',      'residuos',                  'Para retirar las tierras sobrantes',                2),
  ('movimiento_tierras',      'topografia_geotecnia',      'Para el replanteo y el estudio del terreno',        3),
  ('cimentaciones',           'control_calidad_ensayos',   'Para ensayar el hormigón y el acero',               1),
  ('cimentaciones',           'movimiento_tierras',        'Para excavar antes de cimentar',                    2),
  ('estructuras',             'control_calidad_ensayos',   'Para ensayar los materiales de la estructura',      1),
  ('estructuras',             'seguridad_prevencion_obra', 'Para andamios y protecciones',                      2),
  ('fachadas',                'seguridad_prevencion_obra', 'Para andamios y protecciones',                      1),
  ('fachadas',                'aislamientos',              'Para mejorar el aislamiento de la fachada',         2),
  ('fachadas',                'residuos',                  'Para retirar los restos de obra',                   3),
  ('cubiertas',               'impermeabilizaciones',      'Para que no entre el agua',                         1),
  ('cubiertas',               'aislamientos',              'Para aislar del frío y del calor',                  2),
  ('cubiertas',               'seguridad_prevencion_obra', 'Para trabajar en altura con seguridad',             3),
  ('carpinterias',            'aislamientos',              'Para sellar y aislar los huecos',                   1),
  ('carpinterias',            'remates_ayudas',            'Para los remates alrededor de puertas y ventanas',  2),
  ('carpinterias',            'limpieza_obra',             'Para dejarlo limpio al terminar',                   3),
  ('instalaciones',           'remates_ayudas',            'Para las ayudas de albañilería y cerrar rozas',     1),
  ('instalaciones',           'energia_suministros',       'Para contratar o revisar los suministros',          2),
  ('instalaciones',           'seguridad_alarmas',         'Para añadir alarma o cámaras',                      3),
  ('reformas_integrales',     'proyectos_licencias',       'Para el proyecto y las licencias',                  1),
  ('reformas_integrales',     'residuos',                  'Para retirar los escombros',                        2),
  ('reformas_integrales',     'seguridad_prevencion_obra', 'Para la seguridad en la obra',                      3),
  ('reformas_integrales',     'limpieza_obra',             'Para entregar la casa limpia',                      4),
  ('obra_nueva',              'proyectos_licencias',       'Para el proyecto y las licencias',                  1),
  ('obra_nueva',              'topografia_geotecnia',      'Para el estudio del terreno',                       2),
  ('obra_nueva',              'control_calidad_ensayos',   'Para controlar la calidad de los materiales',       3),
  ('obra_nueva',              'oct_oca',                   'Para la inspección y el seguro decenal',            4),
  ('interiorismo_decoracion', 'mobiliario_electrodomesticos', 'Para amueblar lo que decores',                   1),
  ('interiorismo_decoracion', 'manitas_reparaciones',      'Para montar y colgar lo que compres',               2)
) as v(categoria_origen, categoria_complemento, motivo, orden)
where not exists (select 1 from catalogo_complementos)
  and exists (select 1 from catalogo_categorias c where c.codigo = v.categoria_origen)
  and exists (select 1 from catalogo_categorias c where c.codigo = v.categoria_complemento);

-- Lo que usa la pantalla del pedido: de las categorías que lleva el pedido, qué complementos sugerir.
-- No sugiere categorías que el pedido ya lleva ni partidas que ya están en él (la app las descarta al pintar).
create or replace function catalogo_complementos_sugeridos(p_categorias text[])
returns table (categoria text, categoria_nombre text, icono text, partida_id uuid, motivo text, origen text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (x.categoria_complemento, x.partida_id)
         x.categoria_complemento, c.nombre, c.icono, x.partida_id, x.motivo, x.categoria_origen
  from catalogo_complementos x
  join catalogo_categorias c on c.codigo = x.categoria_complemento
  where x.activa
    and x.categoria_origen = any (coalesce(p_categorias, '{}'::text[]))
    and not (x.categoria_complemento = any (coalesce(p_categorias, '{}'::text[])))
  order by x.categoria_complemento, x.partida_id, x.orden, x.categoria_origen;
$$;
revoke all on function catalogo_complementos_sugeridos(text[]) from public, anon;
grant execute on function catalogo_complementos_sugeridos(text[]) to authenticated;

-- 4) Panel -----------------------------------------------------------------------------------------------------------
create or replace function panel_cat_complementos()
returns table (id uuid, categoria_origen text, origen_nombre text, categoria_complemento text, complemento_nombre text,
               partida_id uuid, partida_nombre text, motivo text, orden integer, activa boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not catalogo_es_admin() then
    raise exception 'Solo el personal de administración puede ver las reglas de complementos.';
  end if;
  return query
    select x.id, x.categoria_origen, o.nombre, x.categoria_complemento, c.nombre, x.partida_id, p.nombre,
           x.motivo, x.orden, x.activa
    from catalogo_complementos x
    join catalogo_categorias o on o.codigo = x.categoria_origen
    join catalogo_categorias c on c.codigo = x.categoria_complemento
    left join catalogo_partidas p on p.id = x.partida_id
    order by o.orden, x.orden, c.orden;
end;
$$;
revoke all on function panel_cat_complementos() from public, anon;
grant execute on function panel_cat_complementos() to authenticated;

-- Crea (p_id null) o cambia una regla. Si se indica una partida, tiene que ser de la categoría del complemento.
create or replace function panel_cat_complemento_guardar(
  p_id uuid, p_origen text, p_complemento text, p_partida uuid, p_motivo text, p_orden integer default 0, p_activa boolean default true)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if not catalogo_es_admin() then
    raise exception 'Solo el personal de administración puede cambiar las reglas de complementos.';
  end if;
  if p_origen is null or p_complemento is null or p_origen = p_complemento then
    raise exception 'La categoría de origen y la del complemento tienen que ser distintas.';
  end if;
  if p_partida is not null and not exists (select 1 from catalogo_partidas where id = p_partida and categoria_codigo = p_complemento) then
    raise exception 'La partida elegida no es de la categoría del complemento.';
  end if;
  if p_id is null then
    insert into catalogo_complementos (categoria_origen, categoria_complemento, partida_id, motivo, orden, activa)
    values (p_origen, p_complemento, p_partida, btrim(p_motivo), coalesce(p_orden, 0), coalesce(p_activa, true))
    returning id into v_id;
  else
    update catalogo_complementos
       set categoria_origen = p_origen, categoria_complemento = p_complemento, partida_id = p_partida,
           motivo = btrim(p_motivo), orden = coalesce(p_orden, 0), activa = coalesce(p_activa, true)
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'La regla no existe.'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function panel_cat_complemento_guardar(uuid, text, text, uuid, text, integer, boolean) from public, anon;
grant execute on function panel_cat_complemento_guardar(uuid, text, text, uuid, text, integer, boolean) to authenticated;

create or replace function panel_cat_complemento_borrar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not catalogo_es_admin() then
    raise exception 'Solo el personal de administración puede borrar reglas de complementos.';
  end if;
  delete from catalogo_complementos where id = p_id;
end;
$$;
revoke all on function panel_cat_complemento_borrar(uuid) from public, anon;
grant execute on function panel_cat_complemento_borrar(uuid) to authenticated;

commit;