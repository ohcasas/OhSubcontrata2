-- 0115 · Reseñas de obras cerradas, moderadas por Administración
-- Ejecutar DESPUÉS de 0114. Se puede ejecutar más de una vez. No toca datos existentes ni envía correos.
-- Reglas:
--   · Solo valora una persona con perfil «particular» y solo una obra CERRADA suya (la creó ella o salió de su petición
--     del catálogo) que tenga una empresa adjudicada. Una reseña por obra.
--   · NADA se publica hasta que Administración la aprueba. Si el comentario lleva un teléfono, correo, DNI/NIE o enlace,
--     queda marcada y NO se puede aprobar tal cual: se pide un cambio a la persona o se rechaza.
--   · La valoración es SOLO INFORMATIVA: ninguna regla de la app (ofertas, adjudicaciones, contrataciones, puntos…) usa
--     estas notas ni la media. No se automatiza ninguna decisión con ellas.
--   · Quien lee las reseñas aprobadas de una empresa NO ve quién la escribió ni de qué obra es: solo estrellas, etiquetas,
--     comentario y mes.
--   · No hay borrados automáticos: nada se elimina solo. Plazo de conservación: pendiente de validar por un profesional.
begin;

create table if not exists resenas (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid not null references obras (id) on delete cascade,
  autor_id uuid not null references profiles (id) on delete cascade,
  empresa_id uuid not null references empresas_subcontratistas (id) on delete cascade,
  estrellas smallint not null check (estrellas between 1 and 5),
  etiquetas text[] not null default '{}' check (cardinality(etiquetas) <= 5),
  comentario text check (comentario is null or char_length(comentario) <= 500),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'cambios', 'rechazada')),
  aviso_datos boolean not null default false,
  motivo text check (motivo is null or char_length(motivo) <= 300),
  moderada_por uuid references profiles (id) on delete set null,
  moderada_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (obra_id, autor_id)
);
create index if not exists idx_resenas_empresa on resenas (empresa_id, estado, created_at desc);
create index if not exists idx_resenas_estado on resenas (estado, created_at desc);
alter table resenas enable row level security;
revoke all on resenas from anon, authenticated;

-- ¿El texto parece llevar datos personales? (teléfono, correo, DNI/NIE, enlace). Es solo un aviso para quien modera.
create or replace function resena_tiene_datos_personales(p_texto text)
returns boolean
language sql
immutable
as $$
  select coalesce(
       p_texto ~* '\d[\d\s.-]{7,}\d'
    or p_texto ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}'
    or p_texto ~* '\m\d{8}\s?-?[a-z]\M'
    or p_texto ~* '\m[xyz]\s?-?\d{7}\s?-?[a-z]\M'
    or p_texto ~* '(https?://|www\.)', false);
$$;

-- Empresa adjudicada de una obra cerrada que esta persona puede valorar (null si no puede)
create or replace function resena_empresa_valorable(p_obra uuid, p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select po.empresa_id
    from obras o
    join postulaciones po on po.obra_id = o.id and po.estado = 'aceptada'
   where o.id = p_obra
     and o.estado::text = 'cerrada'
     and exists (select 1 from profiles pf where pf.id = p_user and pf.role::text = 'particular')
     and (o.creado_por = p_user
          or exists (select 1 from catalogo_solicitudes s where s.obra_id = o.id and s.usuario_id = p_user))
   limit 1;
$$;
revoke all on function resena_empresa_valorable(uuid, uuid) from public, anon, authenticated;

-- App: mis obras cerradas que puedo valorar, con mi reseña si ya la envié
create or replace function resenas_mis_obras()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select coalesce(jsonb_agg(x.j order by x.f desc), '[]'::jsonb) into v_out
    from (
      select o.updated_at as f,
             jsonb_build_object(
               'obra_id', o.id, 'titulo', o.titulo,
               'empresa_id', e.id, 'empresa', e.nombre,
               'resena', case when r.id is null then null else jsonb_build_object(
                  'id', r.id, 'estrellas', r.estrellas, 'etiquetas', r.etiquetas, 'comentario', r.comentario,
                  'estado', r.estado, 'motivo', r.motivo) end) as j
        from obras o
        join postulaciones po on po.obra_id = o.id and po.estado = 'aceptada'
        join empresas_subcontratistas e on e.id = po.empresa_id
        left join resenas r on r.obra_id = o.id and r.autor_id = auth.uid()
       where o.estado::text = 'cerrada'
         and resena_empresa_valorable(o.id, auth.uid()) is not null
    ) x;
  return v_out;
end;
$$;
revoke all on function resenas_mis_obras() from public, anon;
grant execute on function resenas_mis_obras() to authenticated;

-- App: enviar (o corregir, si Administración pidió un cambio) la reseña de una obra
create or replace function resena_enviar(p_obra uuid, p_estrellas integer, p_etiquetas text[], p_comentario text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_emp uuid;
  v_com text := nullif(btrim(coalesce(p_comentario, '')), '');
  v_et text[] := coalesce(p_etiquetas, '{}');
  v_ant record;
  e text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  v_emp := resena_empresa_valorable(p_obra, auth.uid());
  if v_emp is null then raise exception 'Solo puedes valorar una obra cerrada tuya.'; end if;
  if p_estrellas is null or p_estrellas not between 1 and 5 then raise exception 'Elige de 1 a 5 estrellas.'; end if;
  if cardinality(v_et) > 5 then raise exception 'Elige como máximo 5 etiquetas.'; end if;
  foreach e in array v_et loop
    if e not in ('puntualidad', 'limpieza', 'comunicacion', 'calidad', 'plazo') then raise exception 'Etiqueta no válida.'; end if;
  end loop;
  if v_com is not null and char_length(v_com) > 500 then raise exception 'El comentario admite como máximo 500 letras.'; end if;

  select id, estado into v_ant from resenas where obra_id = p_obra and autor_id = auth.uid() for update;
  if found and v_ant.estado <> 'cambios' then
    raise exception 'Ya has valorado esta obra.';
  end if;

  if not found then
    insert into resenas (obra_id, autor_id, empresa_id, estrellas, etiquetas, comentario, aviso_datos)
    values (p_obra, auth.uid(), v_emp, p_estrellas, v_et, v_com, resena_tiene_datos_personales(v_com));
  else
    update resenas set estrellas = p_estrellas, etiquetas = v_et, comentario = v_com,
           aviso_datos = resena_tiene_datos_personales(v_com), estado = 'pendiente', motivo = null, updated_at = now()
     where id = v_ant.id;
  end if;
  return 'pendiente';
end;
$$;
revoke all on function resena_enviar(uuid, integer, text[], text) from public, anon;
grant execute on function resena_enviar(uuid, integer, text[], text) to authenticated;

-- App: reseñas APROBADAS de una empresa (sin autor ni obra). Es solo informativo.
create or replace function resenas_de_empresa(p_empresa uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select jsonb_build_object(
      'empresa', (select e.nombre from empresas_subcontratistas e where e.id = p_empresa),
      'total', count(*),
      'media', case when count(*) = 0 then null else round(avg(r.estrellas)::numeric, 1) end,
      'distribucion', jsonb_build_object(
          '5', count(*) filter (where r.estrellas = 5), '4', count(*) filter (where r.estrellas = 4),
          '3', count(*) filter (where r.estrellas = 3), '2', count(*) filter (where r.estrellas = 2),
          '1', count(*) filter (where r.estrellas = 1)),
      'resenas', coalesce((select jsonb_agg(jsonb_build_object('estrellas', q.estrellas, 'etiquetas', q.etiquetas,
                              'comentario', q.comentario, 'mes', to_char(q.moderada_en, 'YYYY-MM')) order by q.moderada_en desc)
                             from (select * from resenas where empresa_id = p_empresa and estado = 'aprobada'
                                   order by moderada_en desc limit 20) q), '[]'::jsonb))
    into v_out
    from resenas r where r.empresa_id = p_empresa and r.estado = 'aprobada';
  return v_out;
end;
$$;
revoke all on function resenas_de_empresa(uuid) from public, anon;
grant execute on function resenas_de_empresa(uuid) to authenticated;

-- Panel: todas las reseñas (solo admin y superadmin)
create or replace function panel_resenas_listar()
returns table (id uuid, creada timestamptz, estado text, estrellas smallint, etiquetas text[], comentario text, aviso_datos boolean,
               motivo text, obra text, obra_ref text, empresa text, autor text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  return query
    select r.id, r.created_at, r.estado, r.estrellas, r.etiquetas, r.comentario, r.aviso_datos, r.motivo,
           o.titulo, o.referencia, e.nombre, pf.nombre_completo
      from resenas r
      join obras o on o.id = r.obra_id
      join empresas_subcontratistas e on e.id = r.empresa_id
      left join profiles pf on pf.id = r.autor_id
     order by (r.estado = 'pendiente') desc, r.created_at desc;
end;
$$;
revoke all on function panel_resenas_listar() from public, anon;
grant execute on function panel_resenas_listar() to authenticated;

-- Panel: aprobar, pedir cambios o rechazar
create or replace function panel_resena_moderar(p_id uuid, p_accion text, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mot text := nullif(btrim(coalesce(p_motivo, '')), '');
  r record;
  v_nuevo text;
begin
  perform panel_exigir_admin();
  if p_accion not in ('aprobar', 'cambios', 'rechazar') then raise exception 'Acción no válida.'; end if;
  select * into r from resenas where id = p_id for update;
  if not found then raise exception 'La reseña no existe.'; end if;
  if v_mot is not null and char_length(v_mot) > 300 then raise exception 'El motivo admite como máximo 300 letras.'; end if;

  if p_accion = 'aprobar' then
    if r.estado <> 'pendiente' then raise exception 'Solo se puede aprobar una reseña pendiente.'; end if;
    if r.aviso_datos or resena_tiene_datos_personales(r.comentario) then
      raise exception 'El comentario parece llevar datos personales (teléfono, correo, DNI o enlace). Pide un cambio o recházala.';
    end if;
    v_nuevo := 'aprobada';
  elsif p_accion = 'cambios' then
    if r.estado <> 'pendiente' then raise exception 'Solo se puede pedir un cambio en una reseña pendiente.'; end if;
    if v_mot is null or char_length(v_mot) < 5 then raise exception 'Escribe qué debe cambiar la persona.'; end if;
    v_nuevo := 'cambios';
  else
    if r.estado = 'rechazada' then raise exception 'Ya está rechazada.'; end if;
    if v_mot is null or char_length(v_mot) < 5 then raise exception 'Escribe el motivo del rechazo.'; end if;
    v_nuevo := 'rechazada';
  end if;

  update resenas set estado = v_nuevo, motivo = case when v_nuevo = 'aprobada' then null else v_mot end,
         moderada_por = auth.uid(), moderada_en = now(), updated_at = now()
   where id = p_id;

  perform avisar_usuario(r.autor_id, 'resena_' || v_nuevo,
    case v_nuevo when 'aprobada' then 'Tu reseña está publicada'
                 when 'cambios' then 'Tu reseña necesita un cambio'
                 else 'No hemos podido publicar tu reseña' end,
    case v_nuevo when 'aprobada' then 'Gracias por ayudar a otras personas con tu opinión.'
                 else 'Abre Mis peticiones para verlo.' end,
    jsonb_build_object('obra_id', r.obra_id));

  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'resena.moderar', 'panel', 'resena', jsonb_build_object('id', p_id, 'resultado', v_nuevo));
  exception when others then
    null;
  end;
end;
$$;
revoke all on function panel_resena_moderar(uuid, text, text) from public, anon;
grant execute on function panel_resena_moderar(uuid, text, text) to authenticated;

commit;