-- 0127 · Pasa las partidas de las categorías antiguas a las nuevas (la más parecida) y activa las que se quedan con partidas publicadas.
-- ORDEN: ejecútala DESPUÉS de la 0125 y ANTES de la 0126. Así el contenido antiguo (p. ej. «suelos», con precios publicados)
-- no se pierde cuando la 0126 retire las categorías viejas. Se puede ejecutar más de una vez.
-- No cambia precios, estados ni nombres: solo la categoría de cada partida. Los favoritos y las líneas de solicitudes siguen apuntando a la misma partida.
-- Correspondencia (antigua → nueva):
--   reforma_integral → reformas_integrales · bano → sanitarios · cocina → cocinas · suelos → suelos_pavimentos
--   pintura → revestimientos_acabados · electricidad, fontaneria, climatizacion_ventilacion → instalaciones
--   carpinteria, ventanas → carpinterias · fachada → fachadas · demoliciones_tierras → demoliciones
--   albanileria → tabiques_trasdosados · cimentaciones_estructuras → estructuras · cubiertas_impermeabilizacion → cubiertas
--   pladur_falsos_techos → falsos_techos · energias_renovables → energia_suministros · urbanizacion_exteriores → urbanizacion
--   maquinaria_medios_auxiliares → maquinaria_alquiler · limpieza_mantenimiento → limpieza_obra
-- Si prefieres otra correspondencia para alguna, cámbiala en la lista de abajo antes de ejecutar, o mueve esa partida a mano desde el panel.
-- Para deshacerlo: vuelve a poner categoria_codigo con el código antiguo en las partidas afectadas (las antiguas siguen existiendo hasta la 0126).
begin;

do $$
begin
  if (select count(*) from catalogo_categorias where grupo is not null) < 52 then
    raise exception 'Ejecuta primero la 0125: faltan las 52 categorías nuevas.';
  end if;
end $$;

create temporary table _mapa27 (viejo text primary key, nuevo text not null) on commit drop;
insert into _mapa27 values
  ('reforma_integral', 'reformas_integrales'), ('bano', 'sanitarios'), ('cocina', 'cocinas'),
  ('suelos', 'suelos_pavimentos'), ('pintura', 'revestimientos_acabados'), ('electricidad', 'instalaciones'),
  ('fontaneria', 'instalaciones'), ('carpinteria', 'carpinterias'), ('ventanas', 'carpinterias'),
  ('fachada', 'fachadas'), ('demoliciones_tierras', 'demoliciones'), ('albanileria', 'tabiques_trasdosados'),
  ('cimentaciones_estructuras', 'estructuras'), ('cubiertas_impermeabilizacion', 'cubiertas'),
  ('pladur_falsos_techos', 'falsos_techos'), ('climatizacion_ventilacion', 'instalaciones'),
  ('energias_renovables', 'energia_suministros'), ('urbanizacion_exteriores', 'urbanizacion'),
  ('maquinaria_medios_auxiliares', 'maquinaria_alquiler'), ('limpieza_mantenimiento', 'limpieza_obra');

-- 1) Mover las partidas
update catalogo_partidas p
   set categoria_codigo = m.nuevo
  from _mapa27 m
 where p.categoria_codigo = m.viejo
   and exists (select 1 from catalogo_categorias c where c.codigo = m.nuevo and c.grupo is not null);

-- 2) Activar las categorías nuevas que tengan al menos una partida publicada
update catalogo_categorias c
   set activa = true
 where c.grupo is not null and not c.activa
   and exists (select 1 from catalogo_partidas p where p.categoria_codigo = c.codigo and p.activa);

commit;

-- Comprobación sugerida:
--   select categoria_codigo, count(*) filter (where activa) as publicadas, count(*) as total from catalogo_partidas group by 1 order by 1;
--   select codigo, activa from catalogo_categorias where grupo is not null and activa;