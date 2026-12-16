-- 0121 · Catálogo: categorías del PDF «3B Conecta – Categorías de servicios» y foto opcional por partida.
-- Ejecutar DESPUÉS de 0102. Se puede ejecutar más de una vez. No borra nada y no cambia ningún precio.
-- Qué hace
--   1. Categorías: se renombran las que ya existen y se crean las que faltan, con los 17 nombres y el orden del PDF.
--        suelos → Pavimentos y revestimientos · pintura → Pintura y decoración · electricidad → Electricidad y telecomunicaciones
--        fontaneria → Fontanería y saneamiento · carpinteria → Carpintería de madera · ventanas → Carpintería metálica y vidrio
--      Los códigos NO cambian (las partidas y los proveedores siguen donde estaban).
--      Las nuevas nacen DESACTIVADAS (activación progresiva según haya profesionales homologados). «Pavimentos y
--      revestimientos» es la primera a activar y se deja activa.
--      Reforma integral, Baño, Cocina y Fachada no están en el PDF: se dejan como están, al final de la lista, hasta que
--      decidas qué hacer con sus partidas (se pueden mover a otra categoría desde el panel).
--   2. Foto de partida (opcional): almacén PÚBLICO «catalogo-imagenes» (solo se pueden subir imágenes de catálogo, nunca
--      fotos de clientes; esas siguen en el almacén privado «catalogo-fotos»). Solo Administración sube y quita.
--      Sin foto, la app enseña el marcador de 3B Conecta (como en las obras), no un icono.
--   3. Panel: panel_cat_imagenes() y panel_cat_partida_imagen().
-- Para activar una categoría nueva cuando haya profesionales:
--   update catalogo_categorias set activa = true where codigo = 'albanileria';
-- Para volver atrás: los nombres antiguos están en los comentarios de abajo; las fotos se quitan desde el panel.
begin;

-- 1) Categorías --------------------------------------------------------------------------------------------------
update catalogo_categorias set nombre = 'Pavimentos y revestimientos',        orden = 3  where codigo = 'suelos';        -- antes «Suelos»
update catalogo_categorias set nombre = 'Pintura y decoración',               orden = 7  where codigo = 'pintura';       -- antes «Pintura»
update catalogo_categorias set nombre = 'Carpintería de madera',              orden = 8  where codigo = 'carpinteria';   -- antes «Carpintería»
update catalogo_categorias set nombre = 'Carpintería metálica y vidrio',      orden = 9  where codigo = 'ventanas';      -- antes «Ventanas»
update catalogo_categorias set nombre = 'Electricidad y telecomunicaciones',  orden = 10 where codigo = 'electricidad';  -- antes «Electricidad»
update catalogo_categorias set nombre = 'Fontanería y saneamiento',           orden = 11 where codigo = 'fontaneria';    -- antes «Fontanería»

insert into catalogo_categorias (codigo, nombre, icono, es_formulario, orden, activa) values
  ('demoliciones_tierras',          'Demoliciones y movimiento de tierras', 'albanileria',  false, 1,  false),
  ('albanileria',                   'Albañilería',                          'albanileria',  false, 2,  false),
  ('cimentaciones_estructuras',     'Cimentaciones y estructuras',          'albanileria',  false, 4,  false),
  ('cubiertas_impermeabilizacion',  'Cubiertas e impermeabilizaciones',     'casa',         false, 5,  false),
  ('pladur_falsos_techos',          'Pladur y falsos techos',               'pladur',       false, 6,  false),
  ('climatizacion_ventilacion',     'Climatización y ventilación',          'climatizacion',false, 12, false),
  ('aislamientos',                  'Aislamientos',                         'climatizacion',false, 13, false),
  ('energias_renovables',           'Energías renovables',                  'electricidad', false, 14, false),
  ('urbanizacion_exteriores',       'Urbanización y exteriores',            'fachada',      false, 15, false),
  ('maquinaria_medios_auxiliares',  'Maquinaria y medios auxiliares',       'albanileria',  false, 16, false),
  ('limpieza_mantenimiento',        'Limpieza y mantenimiento',             'casa',         false, 17, false)
on conflict (codigo) do update set nombre = excluded.nombre, orden = excluded.orden;

-- Pavimentos y revestimientos: la primera categoría a activar
update catalogo_categorias set activa = true where codigo = 'suelos';

-- Las que no están en el PDF quedan al final (sin cambiar si están activas o no)
update catalogo_categorias set orden = 20 where codigo = 'reforma_integral';
update catalogo_categorias set orden = 21 where codigo = 'bano';
update catalogo_categorias set orden = 22 where codigo = 'cocina';
update catalogo_categorias set orden = 23 where codigo = 'fachada';
update catalogo_categorias set orden = 99 where codigo = 'otro';

-- 2) Foto de partida ---------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo-imagenes', 'catalogo-imagenes', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "catalogo_imagenes_insert" on storage.objects;
create policy "catalogo_imagenes_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'catalogo-imagenes' and public.catalogo_es_admin());
drop policy if exists "catalogo_imagenes_update" on storage.objects;
create policy "catalogo_imagenes_update" on storage.objects
  for update to authenticated using (bucket_id = 'catalogo-imagenes' and public.catalogo_es_admin());
drop policy if exists "catalogo_imagenes_delete" on storage.objects;
create policy "catalogo_imagenes_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'catalogo-imagenes' and public.catalogo_es_admin());

-- Qué partidas tienen foto (el listado del panel no la incluía)
create or replace function panel_cat_imagenes()
returns table (id uuid, imagen_path text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not catalogo_es_admin() then
    raise exception 'Solo el personal de administración puede ver el catálogo completo.';
  end if;
  return query select p.id, p.imagen_path from catalogo_partidas p where p.imagen_path is not null;
end;
$$;
revoke all on function panel_cat_imagenes() from public, anon;
grant execute on function panel_cat_imagenes() to authenticated;

-- Pone o quita (null) la foto de una partida. La ruta debe ser un archivo ya subido al almacén de catálogo.
create or replace function panel_cat_partida_imagen(p_id uuid, p_ruta text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not catalogo_es_admin() then
    raise exception 'Solo el personal de administración puede editar el catálogo.';
  end if;
  if p_ruta is not null then
    if p_ruta !~ '^partidas/[0-9a-f-]{36}-[a-z0-9]{6,20}\.(jpg|png|webp)$' then
      raise exception 'La ruta de la foto no es válida.';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'catalogo-imagenes' and o.name = p_ruta) then
      raise exception 'La foto no se ha subido bien. Vuelve a intentarlo.';
    end if;
  end if;
  update catalogo_partidas set imagen_path = p_ruta where id = p_id;
  if not found then raise exception 'La partida no existe.'; end if;
  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'catalogo.partida_foto', 'panel', 'catalogo', jsonb_build_object('partida_id', p_id, 'con_foto', p_ruta is not null));
  exception when others then null;
  end;
end;
$$;
revoke all on function panel_cat_partida_imagen(uuid, text) from public, anon;
grant execute on function panel_cat_partida_imagen(uuid, text) to authenticated;

commit;