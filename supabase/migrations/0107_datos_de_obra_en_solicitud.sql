-- 0107 · Datos de la obra en la solicitud: código postal, localidad y una nota (todo opcional).
-- Ejecutar DESPUÉS de 0106. No enciende nada.
-- Protección de datos: se pide solo código postal y localidad, NUNCA la dirección exacta. La nota no admite teléfonos ni
-- números largos. Solo la ven la propia persona y Administración (RLS ya existente + funciones de panel).
-- Se sustituye la función catalogo_enviar_solicitud por una con 3 parámetros más (la antigua se elimina para no dejar dos versiones).
begin;

alter table catalogo_solicitudes add column if not exists cp text check (cp is null or cp ~ '^[0-9]{5}$');
alter table catalogo_solicitudes add column if not exists localidad text check (localidad is null or length(localidad) between 2 and 80);
alter table catalogo_solicitudes add column if not exists nota_obra text check (nota_obra is null or length(nota_obra) <= 300);

drop function if exists catalogo_enviar_solicitud(text, text, jsonb, text, text, numeric, text, jsonb);

create or replace function catalogo_enviar_solicitud(
  p_tipo text,
  p_modalidad text default null,
  p_lineas jsonb default '[]'::jsonb,
  p_descripcion text default null,
  p_tipo_trabajo text default null,
  p_superficie numeric default null,
  p_plazo text default null,
  p_fotos jsonb default '[]'::jsonb,
  p_cp text default null,
  p_localidad text default null,
  p_nota_obra text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cp text := nullif(btrim(coalesce(p_cp, '')), ''); v_loc text := nullif(btrim(coalesce(p_localidad, '')), ''); v_nota text := nullif(btrim(coalesce(p_nota_obra, '')), '');
  v_max integer; v_est jsonb; v_id uuid; f jsonb;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if not catalogo_activo() then raise exception 'El catálogo todavía no está disponible.'; end if;
  if p_tipo not in ('catalogo', 'personalizado') then raise exception 'Tipo de solicitud no válido.'; end if;
  if v_cp is not null and v_cp !~ '^[0-9]{5}$' then raise exception 'El código postal debe tener 5 números.'; end if;
  if v_loc is not null and length(v_loc) not between 2 and 80 then raise exception 'La localidad debe tener entre 2 y 80 caracteres.'; end if;
  if v_nota is not null and (length(v_nota) > 300 or v_nota ~ '[0-9]{9,}') then raise exception 'La nota admite hasta 300 caracteres y no debe llevar teléfonos ni números largos.'; end if;

  select max_solicitudes_dia into v_max from ajustes_catalogo where id;
  if (select count(*) from catalogo_solicitudes where usuario_id = v_uid and created_at > now() - interval '24 hours') >= v_max then
    raise exception 'Has enviado muchas solicitudes hoy. Inténtalo mañana o espera a que las revisemos.';
  end if;

  if p_fotos is null or jsonb_typeof(p_fotos) <> 'array' or jsonb_array_length(p_fotos) > 8 then
    raise exception 'Máximo 8 fotos.';
  end if;
  for f in select * from jsonb_array_elements(p_fotos) loop
    if jsonb_typeof(f) <> 'string' or length(f #>> '{}') > 200 or (f #>> '{}') like '%..%'
       or left(f #>> '{}', length(v_uid::text) + 1) <> v_uid::text || '/' then
      raise exception 'Una de las fotos no es válida.';
    end if;
  end loop;

  if p_tipo = 'catalogo' then
    v_est := catalogo_estimar_interno(p_lineas, p_modalidad);
    insert into catalogo_solicitudes (usuario_id, tipo, modalidad, total_bajo, total_alto, parcial, fotos, cp, localidad, nota_obra)
    values (v_uid, 'catalogo', nullif(v_est ->> 'modalidad', ''), (v_est ->> 'total_bajo')::numeric, (v_est ->> 'total_alto')::numeric,
            (v_est ->> 'parcial')::boolean, p_fotos, v_cp, v_loc, v_nota)
    returning id into v_id;
    insert into catalogo_solicitud_lineas (solicitud_id, partida_id, nombre, unidad, acabado, modalidad, cantidad, precio_bajo, precio_alto, subtotal_bajo, subtotal_alto, sin_precio)
    select v_id, (x ->> 'partida_id')::uuid, x ->> 'nombre', x ->> 'unidad', x ->> 'acabado', x ->> 'modalidad', (x ->> 'cantidad')::numeric,
           (x ->> 'precio_bajo')::numeric, (x ->> 'precio_alto')::numeric,
           (x ->> 'subtotal_bajo')::numeric, (x ->> 'subtotal_alto')::numeric, (x ->> 'sin_precio')::boolean
      from jsonb_array_elements(v_est -> 'lineas') x;
  else
    if length(btrim(coalesce(p_descripcion, ''))) < 10 or length(p_descripcion) > 2000 then
      raise exception 'Describe el proyecto con al menos 10 caracteres.';
    end if;
    insert into catalogo_solicitudes (usuario_id, tipo, descripcion, tipo_trabajo, superficie_m2, plazo, fotos, cp, localidad, nota_obra)
    values (v_uid, 'personalizado', btrim(p_descripcion), p_tipo_trabajo, p_superficie, p_plazo, p_fotos, v_cp, v_loc, v_nota)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;
revoke all on function catalogo_enviar_solicitud(text, text, jsonb, text, text, numeric, text, jsonb, text, text, text) from public, anon;
grant execute on function catalogo_enviar_solicitud(text, text, jsonb, text, text, numeric, text, jsonb, text, text, text) to authenticated;

create or replace function catalogo_mis_solicitudes()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'tipo', s.tipo, 'estado', s.estado, 'modalidad', s.modalidad,
      'total_bajo', s.total_bajo, 'total_alto', s.total_alto, 'parcial', s.parcial,
      'descripcion', s.descripcion, 'cp', s.cp, 'localidad', s.localidad, 'nota_obra', s.nota_obra, 'creada', s.created_at,
      'precio_final', s.precio_final, 'mensaje', s.mensaje_cliente, 'respondida', s.respondida_en,
      'nueva_respuesta', (s.respondida_en is not null and (s.vista_en is null or s.vista_en < s.respondida_en)),
      'lineas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', l.nombre, 'cantidad', l.cantidad, 'unidad', l.unidad) order by l.nombre), '[]'::jsonb)
                   from catalogo_solicitud_lineas l where l.solicitud_id = s.id))
    order by s.created_at desc), '[]'::jsonb) into v_out
  from catalogo_solicitudes s where s.usuario_id = auth.uid();
  return v_out;
end;
$$;
create or replace function panel_sol_listar()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede ver las solicitudes.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'tipo', s.tipo, 'estado', s.estado, 'modalidad', s.modalidad, 'total_bajo', s.total_bajo, 'total_alto', s.total_alto,
      'parcial', s.parcial, 'descripcion', s.descripcion, 'cp', s.cp, 'localidad', s.localidad, 'nota_obra', s.nota_obra, 'tipo_trabajo', s.tipo_trabajo, 'superficie', s.superficie_m2, 'plazo', s.plazo,
      'creada', s.created_at, 'precio_final', s.precio_final, 'mensaje', s.mensaje_cliente, 'notas_admin', s.notas_admin,
      'persona', pf.nombre_completo, 'telefono', pf.telefono, 'fotos', jsonb_array_length(s.fotos),
      'lineas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', l.nombre, 'cantidad', l.cantidad, 'unidad', l.unidad, 'acabado', l.acabado,
                   'modalidad', l.modalidad, 'subtotal_bajo', l.subtotal_bajo, 'subtotal_alto', l.subtotal_alto, 'sin_precio', l.sin_precio) order by l.nombre), '[]'::jsonb)
                   from catalogo_solicitud_lineas l where l.solicitud_id = s.id))
    order by (s.estado in ('enviada', 'en_revision')) desc, s.created_at desc), '[]'::jsonb) into v_out
  from catalogo_solicitudes s left join profiles pf on pf.id = s.usuario_id;
  return v_out;
end;
$$;
commit;