-- 0126 · Retira las categorías antiguas del catálogo de particulares (decisión de Ainhoa: «la anterior bórrala»).
-- ⚠ LÉELA ANTES DE EJECUTARLA. Ejecutar solo DESPUÉS de 0125 y cuando quieras que la app nueva sustituya a la antigua.
-- Consecuencias
--   · Se borran las categorías antiguas (todas las que no son de las 52 nuevas, salvo «otro», que es el formulario a medida),
--     con sus partidas, precios, acabados y favoritos. HOY LA ÚNICA CON CONTENIDO ACTIVO ES «suelos» (con precios publicados):
--     el catálogo quedará SIN partidas hasta que se carguen en las categorías nuevas (suelos_pavimentos, etc.).
--     Mientras tanto la app nueva enseña las 52 categorías y ofrece «pedir presupuesto a medida» en cada una.
--   · Antes de borrar, TODO se copia a catalogo_archivo_0126 (en JSON), para poder recuperarlo si hace falta.
--   · Los proveedores del directorio NO se borran: se reasignan a la categoría nueva más parecida.
--   · Las líneas de solicitudes ya enviadas conservan nombre, cantidad e importes (la partida se queda en blanco).
--   · No toca solicitudes, pedidos, pagos ni usuarios.
-- Se puede ejecutar más de una vez (la segunda no encuentra nada que borrar).
-- Recuperar un dato archivado, por ejemplo: select datos from catalogo_archivo_0126 where tabla = 'catalogo_partidas';
begin;

do $$
begin
  if (select count(*) from catalogo_categorias where grupo is not null) < 52 then
    raise exception 'Ejecuta primero la 0125: faltan las 52 categorías nuevas.';
  end if;
end $$;

create table if not exists catalogo_archivo_0126 (
  id bigint generated always as identity primary key,
  tabla text not null,
  datos jsonb not null,
  archivado_en timestamptz not null default now()
);
alter table catalogo_archivo_0126 enable row level security;
drop policy if exists catalogo_archivo_0126_admin on catalogo_archivo_0126;
create policy catalogo_archivo_0126_admin on catalogo_archivo_0126 for select to authenticated using (catalogo_es_admin());
revoke all on table catalogo_archivo_0126 from anon, authenticated;
grant select on table catalogo_archivo_0126 to authenticated;

-- Categorías que se retiran
create temporary table _viejas on commit drop as
  select codigo from catalogo_categorias where grupo is null and codigo <> 'otro';

-- 1) Proveedores: pasan a la categoría nueva más parecida
create temporary table _mapa (viejo text primary key, nuevo text not null) on commit drop;
insert into _mapa values
  ('reforma_integral', 'reformas_integrales'), ('bano', 'sanitarios'), ('cocina', 'cocinas'),
  ('suelos', 'suelos_pavimentos'), ('pintura', 'revestimientos_acabados'), ('electricidad', 'instalaciones'),
  ('fontaneria', 'instalaciones'), ('carpinteria', 'carpinterias'), ('ventanas', 'carpinterias'),
  ('fachada', 'fachadas'), ('demoliciones_tierras', 'demoliciones'), ('albanileria', 'tabiques_trasdosados'),
  ('cimentaciones_estructuras', 'estructuras'), ('cubiertas_impermeabilizacion', 'cubiertas'),
  ('pladur_falsos_techos', 'falsos_techos'), ('climatizacion_ventilacion', 'instalaciones'),
  ('energias_renovables', 'energia_suministros'), ('urbanizacion_exteriores', 'urbanizacion'),
  ('maquinaria_medios_auxiliares', 'maquinaria_alquiler'), ('limpieza_mantenimiento', 'limpieza_obra');

insert into catalogo_archivo_0126 (tabla, datos)
  select 'catalogo_proveedores_categoria', jsonb_build_object('id', p.id, 'categoria_codigo', p.categoria_codigo)
  from catalogo_proveedores p where p.categoria_codigo in (select codigo from _viejas);

update catalogo_proveedores p set categoria_codigo = m.nuevo
  from _mapa m
 where p.categoria_codigo = m.viejo and p.categoria_codigo in (select codigo from _viejas)
   and exists (select 1 from catalogo_categorias c where c.codigo = m.nuevo);

-- 2) Archivo de lo que se va a borrar
insert into catalogo_archivo_0126 (tabla, datos)
  select 'catalogo_categorias', to_jsonb(c) from catalogo_categorias c where c.codigo in (select codigo from _viejas);
insert into catalogo_archivo_0126 (tabla, datos)
  select 'catalogo_partidas', to_jsonb(p) from catalogo_partidas p where p.categoria_codigo in (select codigo from _viejas);
insert into catalogo_archivo_0126 (tabla, datos)
  select 'catalogo_precios', to_jsonb(x) from catalogo_precios x
  where x.partida_id in (select id from catalogo_partidas where categoria_codigo in (select codigo from _viejas));
insert into catalogo_archivo_0126 (tabla, datos)
  select 'catalogo_partida_acabados', to_jsonb(x) from catalogo_partida_acabados x
  where x.partida_id in (select id from catalogo_partidas where categoria_codigo in (select codigo from _viejas));
insert into catalogo_archivo_0126 (tabla, datos)
  select 'catalogo_favoritos', to_jsonb(x) from catalogo_favoritos x
  where x.partida_id in (select id from catalogo_partidas where categoria_codigo in (select codigo from _viejas));

-- 3) Borrado (precios, acabados y favoritos caen en cascada; las líneas de solicitud quedan con partida_id en blanco)
delete from catalogo_partidas where categoria_codigo in (select codigo from _viejas);
delete from catalogo_categorias where codigo in (select codigo from _viejas);

commit;

-- Comprobación sugerida:
--   select count(*) from catalogo_categorias where grupo is not null;      -- 52
--   select codigo from catalogo_categorias where grupo is null;            -- solo «otro»
--   select tabla, count(*) from catalogo_archivo_0126 group by 1;          -- lo archivado