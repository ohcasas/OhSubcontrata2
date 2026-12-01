-- 0112 · Novedades e inspiración de 3B Conecta
-- Tres tipos de contenido que publica el equipo desde el panel y ven todas las cuentas activas en la app:
--   obra     Obras realizadas (con fotos)
--   consejo  Consejos y guías
--   novedad  Novedades de la app
-- Las imágenes van a un almacén PÚBLICO (solo el equipo puede subir o borrar). Solo se guardan si el equipo confirma
-- que tiene permiso y que no salen personas, documentos ni datos que identifiquen a nadie.
-- «publicar_en_web» queda guardado pero NO publica nada fuera de la app: la web se conectará aparte, con tu aprobación.
-- No toca datos existentes. Se puede ejecutar más de una vez.
begin;

create table if not exists contenidos_3b (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('obra', 'consejo', 'novedad')),
  titulo text not null check (char_length(btrim(titulo)) between 3 and 120),
  texto text check (texto is null or char_length(texto) <= 4000),
  categoria text check (categoria is null or char_length(categoria) <= 60),
  imagenes text[] not null default '{}' check (cardinality(imagenes) <= 6),
  consentimiento_imagenes boolean not null default false,
  publicado boolean not null default false,
  publicar_en_web boolean not null default false,
  fecha date not null default current_date,
  creado_por uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(imagenes) = 0 or consentimiento_imagenes)
);
create index if not exists idx_contenidos_3b_pub on contenidos_3b (publicado, fecha desc);
alter table contenidos_3b enable row level security;
revoke all on contenidos_3b from anon, authenticated;

-- Almacén de imágenes (público: se muestran en la app y, más adelante, en la web). Solo el equipo escribe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contenidos-3b', 'contenidos-3b', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "contenidos_3b_insert" on storage.objects;
create policy "contenidos_3b_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'contenidos-3b' and public.auth_role()::text in ('admin', 'superadmin'));
drop policy if exists "contenidos_3b_update" on storage.objects;
create policy "contenidos_3b_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'contenidos-3b' and public.auth_role()::text in ('admin', 'superadmin'));
drop policy if exists "contenidos_3b_delete" on storage.objects;
create policy "contenidos_3b_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'contenidos-3b' and public.auth_role()::text in ('admin', 'superadmin'));

-- ── App: lo publicado, para cualquier cuenta activa ──
create or replace function contenidos_3b_listar(p_tipo text default null, p_limite integer default 30)
returns table (id uuid, tipo text, titulo text, texto text, categoria text, imagenes text[], fecha date)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  return query
    select c.id, c.tipo, c.titulo, c.texto, c.categoria, c.imagenes, c.fecha
      from contenidos_3b c
     where c.publicado and (p_tipo is null or c.tipo = p_tipo)
     order by c.fecha desc, c.created_at desc
     limit greatest(1, least(coalesce(p_limite, 30), 60));
end;
$$;
revoke all on function contenidos_3b_listar(text, integer) from public, anon;
grant execute on function contenidos_3b_listar(text, integer) to authenticated;

-- ── Panel: gestión (solo admin y superadmin) ──
create or replace function panel_contenidos_listar()
returns table (id uuid, tipo text, titulo text, texto text, categoria text, imagenes text[], consentimiento_imagenes boolean,
               publicado boolean, publicar_en_web boolean, fecha date, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  return query
    select c.id, c.tipo, c.titulo, c.texto, c.categoria, c.imagenes, c.consentimiento_imagenes,
           c.publicado, c.publicar_en_web, c.fecha, c.created_at
      from contenidos_3b c
     order by c.fecha desc, c.created_at desc;
end;
$$;
revoke all on function panel_contenidos_listar() from public, anon;
grant execute on function panel_contenidos_listar() to authenticated;

create or replace function panel_contenido_guardar(
  p_id uuid, p_tipo text, p_titulo text, p_texto text, p_categoria text,
  p_imagenes text[], p_consentimiento boolean, p_publicado boolean, p_web boolean, p_fecha date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_img text[] := coalesce(p_imagenes, '{}');
  f text;
begin
  perform panel_exigir_admin();
  if p_tipo is null or p_tipo not in ('obra', 'consejo', 'novedad') then
    raise exception 'Elige el tipo de contenido.';
  end if;
  if char_length(btrim(coalesce(p_titulo, ''))) < 3 then
    raise exception 'Escribe un título de al menos 3 letras.';
  end if;
  if cardinality(v_img) > 6 then
    raise exception 'Como máximo 6 imágenes.';
  end if;
  foreach f in array v_img loop
    if f !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,80}$' then
      raise exception 'Ruta de imagen no válida.';
    end if;
  end loop;
  if cardinality(v_img) > 0 and p_consentimiento is not true then
    raise exception 'Confirma que tienes permiso para publicar las imágenes y que no se ve a nadie reconocible.';
  end if;

  if p_id is null then
    insert into contenidos_3b (tipo, titulo, texto, categoria, imagenes, consentimiento_imagenes, publicado, publicar_en_web, fecha, creado_por)
    values (p_tipo, btrim(p_titulo), nullif(btrim(coalesce(p_texto, '')), ''), nullif(btrim(coalesce(p_categoria, '')), ''),
            v_img, coalesce(p_consentimiento, false), coalesce(p_publicado, false), coalesce(p_web, false),
            coalesce(p_fecha, current_date), auth.uid())
    returning id into v_id;
  else
    update contenidos_3b
       set tipo = p_tipo, titulo = btrim(p_titulo), texto = nullif(btrim(coalesce(p_texto, '')), ''),
           categoria = nullif(btrim(coalesce(p_categoria, '')), ''), imagenes = v_img,
           consentimiento_imagenes = coalesce(p_consentimiento, false),
           publicado = coalesce(p_publicado, false), publicar_en_web = coalesce(p_web, false),
           fecha = coalesce(p_fecha, fecha), updated_at = now()
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'Contenido no encontrado.'; end if;
  end if;

  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'contenido.guardar', 'panel', p_tipo,
            jsonb_build_object('id', v_id, 'publicado', coalesce(p_publicado, false), 'web', coalesce(p_web, false)));
  exception when others then
    null;  -- el registro es un extra: si falla, el contenido se guarda igual
  end;
  return v_id;
end;
$$;
revoke all on function panel_contenido_guardar(uuid, text, text, text, text, text[], boolean, boolean, boolean, date) from public, anon;
grant execute on function panel_contenido_guardar(uuid, text, text, text, text, text[], boolean, boolean, boolean, date) to authenticated;

-- Borra el contenido y devuelve sus imágenes para que el panel las quite del almacén
create or replace function panel_contenido_eliminar(p_id uuid)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare v_img text[];
begin
  perform panel_exigir_admin();
  delete from contenidos_3b where id = p_id returning imagenes into v_img;
  if not found then raise exception 'Contenido no encontrado.'; end if;
  return coalesce(v_img, '{}');
end;
$$;
revoke all on function panel_contenido_eliminar(uuid) from public, anon;
grant execute on function panel_contenido_eliminar(uuid) to authenticated;

commit;