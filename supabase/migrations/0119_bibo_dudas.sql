-- 0119 · Bibo: saber qué dudas tiene la gente (BORRADOR: no aplicar sin autorización)
-- Ejecutar DESPUÉS de 0118 (usa resena_tiene_datos_personales de 0115). Se puede ejecutar más de una vez.
-- Qué hace
--   1. Contadores por tema: cuántas veces se consulta cada tema de Bibo y si «ayudó» o no. NO guardan texto,
--      ni quién consulta, ni a qué hora exacta (solo el día).
--   2. Preguntas compartidas: SOLO si la persona activa «Ayudar a mejorar Bibo» y pulsa enviar. Se guarda únicamente
--      el texto de la pregunta, sin cuenta, sin nombre, sin dispositivo y solo con el día. Si la misma pregunta se repite,
--      suma «veces» en vez de duplicarse.
--   3. El servidor revisa el texto otra vez (no se fía de la app): rechaza teléfonos, correos, DNI/NIE, tarjetas, IBAN y enlaces.
--   4. Panel: ver temas más consultados y peor valorados, ver las preguntas compartidas, marcarlas como atendidas
--      (cuando ya hay respuesta en Bibo) o descartarlas UNA A UNA a mano.
-- Qué NO hace
--   · No guarda las conversaciones. Lo que se escribe en Bibo y no se comparte no sale del móvil.
--   · No hay ningún borrado automático: el plazo de conservación de las preguntas compartidas está pendiente de validar
--     con un profesional (junto con el texto del consentimiento). Hasta entonces se descartan a mano.
--   · No envía nada a n8n ni a ningún servicio externo.
begin;

create table if not exists bibo_uso (
  tema text not null check (tema ~ '^[a-z0-9_]{2,40}$'),
  dia date not null default current_date,
  consultas integer not null default 0,
  ayudo integer not null default 0,
  no_ayudo integer not null default 0,
  primary key (tema, dia)
);
alter table bibo_uso enable row level security;
revoke all on bibo_uso from anon, authenticated;

create table if not exists bibo_preguntas (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(texto) between 5 and 200),
  texto_norm text not null unique,
  veces integer not null default 1,
  primer_dia date not null default current_date,
  ultimo_dia date not null default current_date,
  estado text not null default 'nueva' check (estado in ('nueva', 'atendida')),
  atendida_por uuid references profiles (id) on delete set null,
  atendida_en timestamptz
);
create index if not exists idx_bibo_preguntas_estado on bibo_preguntas (estado, veces desc);
alter table bibo_preguntas enable row level security;
revoke all on bibo_preguntas from anon, authenticated;

-- Contar una consulta de un tema (la app lo llama al responder y al pulsar «¿Te ha servido?»).
-- p_ayudo: null = solo se consultó; true/false = la persona valoró la respuesta.
create or replace function bibo_registrar(p_tema text, p_ayudo boolean default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_tema text := lower(btrim(coalesce(p_tema, '')));
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if v_tema !~ '^[a-z0-9_]{2,40}$' then return; end if;
  -- Freno contra basura: como mucho 300 temas distintos al día
  if not exists (select 1 from bibo_uso where tema = v_tema and dia = current_date)
     and (select count(*) from bibo_uso where dia = current_date) >= 300 then
    return;
  end if;
  insert into bibo_uso (tema, dia, consultas, ayudo, no_ayudo)
  values (v_tema, current_date, case when p_ayudo is null then 1 else 0 end,
          case when p_ayudo is true then 1 else 0 end, case when p_ayudo is false then 1 else 0 end)
  on conflict (tema, dia) do update
    set consultas = bibo_uso.consultas + excluded.consultas,
        ayudo = bibo_uso.ayudo + excluded.ayudo,
        no_ayudo = bibo_uso.no_ayudo + excluded.no_ayudo;
end;
$$;
revoke all on function bibo_registrar(text, boolean) from public, anon;
grant execute on function bibo_registrar(text, boolean) to authenticated;

-- Compartir una pregunta (solo cuando la persona lo ha activado). No se guarda quién la envía.
create or replace function bibo_compartir_pregunta(p_texto text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t text := regexp_replace(btrim(coalesce(p_texto, '')), '\s+', ' ', 'g');
  v_norm text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if char_length(v_t) < 5 or char_length(v_t) > 200 then
    raise exception 'La pregunta debe tener entre 5 y 200 letras.';
  end if;
  if resena_tiene_datos_personales(v_t)
     or v_t ~ '(?:\d[ -]?){13,19}'
     or v_t ~* '\m[a-z]{2}\d{2}(?:\s?[a-z0-9]{4}){3,7}\s?[a-z0-9]{0,3}\M' then
    raise exception 'La pregunta parece llevar un dato personal (teléfono, correo, DNI, tarjeta o cuenta). No se ha compartido.';
  end if;
  v_norm := lower(translate(v_t, 'ÁÉÍÓÚÜáéíóúüÀÈÌÒÙàèìòù', 'AEIOUUaeiouuAEIOUaeiou'));
  v_norm := btrim(regexp_replace(v_norm, '[^a-z0-9ñ ]+', ' ', 'g'));
  v_norm := regexp_replace(v_norm, '\s+', ' ', 'g');
  if char_length(v_norm) < 4 then raise exception 'La pregunta no es válida.'; end if;
  -- Freno contra basura: como mucho 300 preguntas nuevas al día
  if not exists (select 1 from bibo_preguntas where texto_norm = v_norm)
     and (select count(*) from bibo_preguntas where primer_dia = current_date) >= 300 then
    return false;
  end if;
  insert into bibo_preguntas (texto, texto_norm) values (v_t, v_norm)
  on conflict (texto_norm) do update
    set veces = bibo_preguntas.veces + 1, ultimo_dia = current_date,
        estado = case when bibo_preguntas.estado = 'atendida' then 'nueva' else bibo_preguntas.estado end;
  return true;
end;
$$;
revoke all on function bibo_compartir_pregunta(text) from public, anon;
grant execute on function bibo_compartir_pregunta(text) to authenticated;

-- ── Panel ──
create or replace function panel_bibo_temas(p_dias integer default 30)
returns table (tema text, consultas bigint, ayudo bigint, no_ayudo bigint, pct_ayudo numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  if p_dias is null or p_dias not between 1 and 365 then p_dias := 30; end if;
  return query
    select u.tema, sum(u.consultas)::bigint, sum(u.ayudo)::bigint, sum(u.no_ayudo)::bigint,
           case when sum(u.ayudo) + sum(u.no_ayudo) = 0 then null
                else round(100.0 * sum(u.ayudo) / (sum(u.ayudo) + sum(u.no_ayudo)), 0) end
      from bibo_uso u
     where u.dia > current_date - p_dias
     group by u.tema
     order by sum(u.consultas) desc, u.tema;
end;
$$;
revoke all on function panel_bibo_temas(integer) from public, anon;
grant execute on function panel_bibo_temas(integer) to authenticated;

create or replace function panel_bibo_preguntas(p_estado text default 'nueva')
returns table (id uuid, texto text, veces integer, primer_dia date, ultimo_dia date, estado text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  return query
    select q.id, q.texto, q.veces, q.primer_dia, q.ultimo_dia, q.estado
      from bibo_preguntas q
     where p_estado is null or p_estado = 'todas' or q.estado = p_estado
     order by q.veces desc, q.ultimo_dia desc
     limit 200;
end;
$$;
revoke all on function panel_bibo_preguntas(text) from public, anon;
grant execute on function panel_bibo_preguntas(text) to authenticated;

-- Marcar como atendida (ya hay respuesta en Bibo) o descartar (se borra esa pregunta, a mano y de una en una)
create or replace function panel_bibo_pregunta_accion(p_id uuid, p_accion text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  if p_accion not in ('atendida', 'descartar') then raise exception 'Acción no válida.'; end if;
  if p_accion = 'atendida' then
    update bibo_preguntas set estado = 'atendida', atendida_por = auth.uid(), atendida_en = now() where id = p_id;
  else
    delete from bibo_preguntas where id = p_id;
  end if;
  if not found then raise exception 'La pregunta no existe.'; end if;
  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'bibo.pregunta_' || p_accion, 'panel', 'bibo', jsonb_build_object('pregunta_id', p_id));
  exception when others then null;
  end;
end;
$$;
revoke all on function panel_bibo_pregunta_accion(uuid, text) from public, anon;
grant execute on function panel_bibo_pregunta_accion(uuid, text) to authenticated;

commit;