-- 0118 · Agenda y recordatorios de obra (BORRADOR: no aplicar sin autorización)
-- Ejecutar DESPUÉS de 0117 (usa avisar_usuario de 0114 y resena_tiene_datos_personales de 0115). Se puede ejecutar más de una vez.
-- Qué hace
--   · Agenda para TODOS los roles: junta en una sola lista las fechas que ya existen en la base de datos
--     (visitas técnicas, inicio y fin de obra, cierre de ofertas, caducidad de documentos) y los recordatorios propios.
--   · Recordatorios propios: título, día, hora, obra opcional y cuánto antes avisar. Solo los ve su dueño.
--   · Cada persona elige qué recordatorios quiere y a qué hora le llegan los avisos del día.
--   · Los avisos salen como notificaciones de la app (tabla notificaciones vía avisar_usuario). Sin correos, sin importes
--     y sin datos personales: son frases fijas. Más adelante n8n podrá leer SOLO agregados, nunca esta tabla.
-- Qué NO hace
--   · NO activa ningún envío automático: «agenda_config.activo» está en false y no se programa ningún job.
--     Mientras tanto la Agenda se ve en la app, pero no se manda ningún aviso.
--   · No manda avisos de pagos (en el modelo actual los pagos no tienen fecha) ni de documentos
--     (ya los avisa avisar_caducidades de 0040: aquí solo se ven en la Agenda).
--   · No borra nada solo: los recordatorios los borra la persona, uno a uno.
begin;

create table if not exists agenda_recordatorios (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  fecha date not null,
  hora time,
  obra_id uuid references obras (id) on delete set null,
  antelacion_min integer not null default 0 check (antelacion_min in (0, 60, 1440, 4320)),
  avisado_en timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_agenda_recordatorios_user on agenda_recordatorios (user_id, fecha);
alter table agenda_recordatorios enable row level security;
revoke all on agenda_recordatorios from anon, authenticated;

create table if not exists agenda_preferencias (
  user_id uuid primary key references profiles (id) on delete cascade,
  visitas boolean not null default true,
  obras boolean not null default true,
  plazos boolean not null default true,
  documentos boolean not null default false,
  mios boolean not null default true,
  hora_avisos smallint not null default 9 check (hora_avisos between 6 and 21),
  updated_at timestamptz not null default now()
);
alter table agenda_preferencias enable row level security;
revoke all on agenda_preferencias from anon, authenticated;

-- Interruptor general: APAGADO hasta que lo decida Administración
create table if not exists agenda_config (
  id boolean primary key default true check (id),
  activo boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into agenda_config (id) values (true) on conflict (id) do nothing;
alter table agenda_config enable row level security;
revoke all on agenda_config from anon, authenticated;

-- Para no repetir un aviso
create table if not exists agenda_avisos_enviados (
  user_id uuid not null references profiles (id) on delete cascade,
  clave text not null,
  enviado_en timestamptz not null default now(),
  primary key (user_id, clave)
);
alter table agenda_avisos_enviados enable row level security;
revoke all on agenda_avisos_enviados from anon, authenticated;

-- ── Preferencias ──
create or replace function agenda_mis_preferencias()
returns table (visitas boolean, obras boolean, plazos boolean, documentos boolean, mios boolean, hora_avisos integer, avisos_activos boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  return query
    select coalesce(p.visitas, true), coalesce(p.obras, true), coalesce(p.plazos, true),
           coalesce(p.documentos, false), coalesce(p.mios, true), coalesce(p.hora_avisos, 9)::integer,
           coalesce((select c.activo from agenda_config c where c.id), false)
      from (select 1) x left join agenda_preferencias p on p.user_id = auth.uid();
end;
$$;
revoke all on function agenda_mis_preferencias() from public, anon;
grant execute on function agenda_mis_preferencias() to authenticated;

create or replace function agenda_guardar_preferencias(
  p_visitas boolean, p_obras boolean, p_plazos boolean, p_documentos boolean, p_mios boolean, p_hora integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if p_hora is null or p_hora not between 6 and 21 then raise exception 'Elige una hora entre las 06:00 y las 21:00.'; end if;
  insert into agenda_preferencias (user_id, visitas, obras, plazos, documentos, mios, hora_avisos, updated_at)
  values (auth.uid(), coalesce(p_visitas, true), coalesce(p_obras, true), coalesce(p_plazos, true),
          coalesce(p_documentos, false), coalesce(p_mios, true), p_hora, now())
  on conflict (user_id) do update
    set visitas = excluded.visitas, obras = excluded.obras, plazos = excluded.plazos,
        documentos = excluded.documentos, mios = excluded.mios, hora_avisos = excluded.hora_avisos, updated_at = now();
end;
$$;
revoke all on function agenda_guardar_preferencias(boolean, boolean, boolean, boolean, boolean, integer) from public, anon;
grant execute on function agenda_guardar_preferencias(boolean, boolean, boolean, boolean, boolean, integer) to authenticated;

-- ── La agenda de la persona: lista de fechas entre dos días (máx. 120 días) ──
-- tipo: visita | obra | plazo | documento | mio. Los textos de «titulo» son frases fijas; «detalle» es el título de la obra.
create or replace function agenda_mia(p_desde date default current_date, p_hasta date default current_date + 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_emp uuid;
  v_pref agenda_preferencias%rowtype;
  v_out jsonb;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if p_desde is null then p_desde := current_date; end if;
  if p_hasta is null or p_hasta < p_desde then p_hasta := p_desde + 30; end if;
  if p_hasta - p_desde > 120 then p_hasta := p_desde + 120; end if;
  select empresa_id into v_emp from profiles where id = v_uid;
  select * into v_pref from agenda_preferencias where user_id = v_uid;

  select coalesce(jsonb_agg(e order by e ->> 'fecha', coalesce(e ->> 'hora', '00:00')), '[]'::jsonb) into v_out from (
    -- Mis recordatorios
    select jsonb_build_object('id', r.id, 'tipo', 'mio', 'titulo', r.titulo, 'detalle', o.titulo,
             'fecha', r.fecha, 'hora', to_char(r.hora, 'HH24:MI'), 'obra_id', r.obra_id) as e
      from agenda_recordatorios r left join obras o on o.id = r.obra_id
     where r.user_id = v_uid and r.fecha between p_desde and p_hasta and coalesce(v_pref.mios, true)
    union all
    -- Visitas técnicas (la persona que visita o quien publicó la obra)
    select jsonb_build_object('id', v.id, 'tipo', 'visita', 'titulo', 'Visita técnica', 'detalle', o.titulo,
             'fecha', (v.fecha_visita at time zone 'Europe/Madrid')::date,
             'hora', to_char(v.fecha_visita at time zone 'Europe/Madrid', 'HH24:MI'), 'obra_id', o.id)
      from visitas_tecnicas v join obras o on o.id = v.obra_id
     where v.estado in ('asignada', 'agendada') and v.fecha_visita is not null
       and (v.fecha_visita at time zone 'Europe/Madrid')::date between p_desde and p_hasta
       and (v.tecnico_id = v_uid or o.creado_por = v_uid) and coalesce(v_pref.visitas, true)
    union all
    -- Inicio y fin de obra (quien la publicó o la empresa a la que se adjudicó)
    select jsonb_build_object('id', o.id, 'tipo', 'obra', 'titulo', 'Empieza la obra', 'detalle', o.titulo,
             'fecha', o.fecha_inicio, 'hora', null, 'obra_id', o.id)
      from obras o
     where o.fecha_inicio between p_desde and p_hasta and o.estado::text <> 'cancelada' and coalesce(v_pref.obras, true)
       and (o.creado_por = v_uid or exists (select 1 from postulaciones p where p.obra_id = o.id and p.empresa_id = v_emp and p.estado::text = 'aceptada'))
    union all
    select jsonb_build_object('id', o.id, 'tipo', 'obra', 'titulo', 'Fin previsto de la obra', 'detalle', o.titulo,
             'fecha', o.fecha_fin, 'hora', null, 'obra_id', o.id)
      from obras o
     where o.fecha_fin between p_desde and p_hasta and o.estado::text <> 'cancelada' and coalesce(v_pref.obras, true)
       and (o.creado_por = v_uid or exists (select 1 from postulaciones p where p.obra_id = o.id and p.empresa_id = v_emp and p.estado::text = 'aceptada'))
    union all
    -- Cierre de ofertas: a quien ha enviado oferta y a quien publicó la obra
    select jsonb_build_object('id', o.id, 'tipo', 'plazo',
             'titulo', case when o.creado_por = v_uid then 'Se cierra la recepción de ofertas' else 'Cierra tu oferta' end,
             'detalle', o.titulo, 'fecha', (o.plazo_cierre at time zone 'Europe/Madrid')::date,
             'hora', to_char(o.plazo_cierre at time zone 'Europe/Madrid', 'HH24:MI'), 'obra_id', o.id)
      from obras o
     where o.estado::text = 'abierta' and o.plazo_cierre is not null
       and (o.plazo_cierre at time zone 'Europe/Madrid')::date between p_desde and p_hasta and coalesce(v_pref.plazos, true)
       and (o.creado_por = v_uid or exists (select 1 from postulaciones p where p.obra_id = o.id and p.empresa_id = v_emp and p.estado::text in ('enviada', 'en_revision')))
    union all
    -- Documentos propios que caducan (solo se ve; el aviso ya lo manda avisar_caducidades)
    select jsonb_build_object('id', d.id, 'tipo', 'documento', 'titulo', 'Caduca un documento', 'detalle', d.tipo,
             'fecha', d.caduca_en, 'hora', null, 'obra_id', null)
      from documentos_cuenta d
     where d.profile_id = v_uid and d.estado = 'aprobado' and d.caduca_en between p_desde and p_hasta and coalesce(v_pref.documentos, false)
  ) q;
  return v_out;
end;
$$;
revoke all on function agenda_mia(date, date) from public, anon;
grant execute on function agenda_mia(date, date) to authenticated;

-- ── Fechas de una obra (para quien la publicó, administración, la empresa adjudicada y quien la visita) ──
create or replace function agenda_obra(p_obra uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_emp uuid;
  o obras%rowtype;
  v_admin boolean := coalesce(auth_role()::text, '') in ('admin', 'superadmin');
  v_visita timestamptz;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select empresa_id into v_emp from profiles where id = v_uid;
  select * into o from obras where id = p_obra;
  if not found then raise exception 'No autorizado'; end if;
  select max(fecha_visita) into v_visita from visitas_tecnicas where obra_id = p_obra and estado in ('agendada', 'realizada');
  if not (v_admin or o.creado_por = v_uid
          or exists (select 1 from postulaciones p where p.obra_id = p_obra and p.empresa_id = v_emp and p.estado::text = 'aceptada')
          or exists (select 1 from visitas_tecnicas v where v.obra_id = p_obra and v.tecnico_id = v_uid)) then
    raise exception 'No autorizado';
  end if;
  return jsonb_build_object(
    'obra_id', o.id, 'titulo', o.titulo, 'estado', o.estado::text,
    'visita', (v_visita at time zone 'Europe/Madrid'),
    'cierre_ofertas', (o.plazo_cierre at time zone 'Europe/Madrid'),
    'inicio', o.fecha_inicio, 'fin', o.fecha_fin,
    'inicio_real', o.fecha_inicio_real, 'fin_real', o.fecha_fin_real);
end;
$$;
revoke all on function agenda_obra(uuid) from public, anon;
grant execute on function agenda_obra(uuid) to authenticated;

-- ── Recordatorios propios ──
create or replace function agenda_crear(p_titulo text, p_fecha date, p_hora time, p_obra uuid, p_antelacion_min integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t text := btrim(coalesce(p_titulo, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if char_length(v_t) not between 1 and 80 then raise exception 'Escribe qué quieres recordar (máximo 80 letras).'; end if;
  if p_fecha is null or p_fecha < current_date - 1 or p_fecha > current_date + 730 then
    raise exception 'Elige un día entre hoy y los próximos dos años.';
  end if;
  if coalesce(p_antelacion_min, 0) not in (0, 60, 1440, 4320) then raise exception 'Antelación no válida.'; end if;
  if resena_tiene_datos_personales(v_t) then
    raise exception 'No escribas teléfonos, correos, DNI ni enlaces en el recordatorio.';
  end if;
  if (select count(*) from agenda_recordatorios where user_id = v_uid and fecha >= current_date) >= 100 then
    raise exception 'Ya tienes 100 recordatorios pendientes. Borra alguno antes de crear otro.';
  end if;
  -- La obra, si se indica, tiene que ser una que la persona puede ver en su agenda
  if p_obra is not null and not exists (
    select 1 from obras o
     where o.id = p_obra and (o.creado_por = v_uid
        or exists (select 1 from postulaciones p join profiles pr on pr.empresa_id = p.empresa_id
                    where p.obra_id = o.id and pr.id = v_uid)
        or exists (select 1 from visitas_tecnicas v where v.obra_id = o.id and v.tecnico_id = v_uid)
        or coalesce(auth_role()::text, '') in ('admin', 'superadmin'))) then
    raise exception 'No autorizado';
  end if;
  insert into agenda_recordatorios (user_id, titulo, fecha, hora, obra_id, antelacion_min)
  values (v_uid, v_t, p_fecha, p_hora, p_obra, coalesce(p_antelacion_min, 0))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function agenda_crear(text, date, time, uuid, integer) from public, anon;
grant execute on function agenda_crear(text, date, time, uuid, integer) to authenticated;

create or replace function agenda_borrar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  delete from agenda_recordatorios where id = p_id and user_id = auth.uid();
  if not found then raise exception 'No autorizado'; end if;
end;
$$;
revoke all on function agenda_borrar(uuid) from public, anon;
grant execute on function agenda_borrar(uuid) to authenticated;

-- ── Generador de avisos (SIN PROGRAMAR) ──
-- Solo lo puede ejecutar la base de datos (un job o tú a mano). Si agenda_config.activo = false no hace nada.
create or replace function agenda_generar_avisos()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer := 0;
  r record;
  v_ahora timestamptz := now();
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
  v_hora integer := extract(hour from (now() at time zone 'Europe/Madrid'))::integer;
  v_cuando timestamptz;
  v_clave text;
  v_dias integer;
begin
  if not coalesce((select activo from agenda_config where id), false) then return 0; end if;

  -- 1) Recordatorios propios: cuando llega su hora menos la antelación (y no más de 24 h tarde)
  for r in
    select rc.*, coalesce(p.mios, true) as quiere
      from agenda_recordatorios rc left join agenda_preferencias p on p.user_id = rc.user_id
     where rc.avisado_en is null and rc.fecha between v_hoy - 1 and v_hoy + 4
  loop
    continue when not r.quiere;
    v_cuando := ((r.fecha + coalesce(r.hora, time '09:00')) at time zone 'Europe/Madrid') - make_interval(mins => r.antelacion_min);
    if v_ahora >= v_cuando and v_ahora < v_cuando + interval '24 hours' then
      perform avisar_usuario(r.user_id, 'agenda_mio', 'Recordatorio: ' || r.titulo,
        'Abre la Agenda para verlo.', jsonb_build_object('recordatorio_id', r.id, 'obra_id', r.obra_id));
      update agenda_recordatorios set avisado_en = v_ahora where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;

  -- 2) Visitas técnicas: el día antes (a la hora elegida) y una hora antes
  for r in
    select v.id, v.obra_id, v.fecha_visita, u.uid, coalesce(p.visitas, true) as quiere, coalesce(p.hora_avisos, 9) as h
      from visitas_tecnicas v join obras o on o.id = v.obra_id
      cross join lateral (values (v.tecnico_id), (o.creado_por)) u(uid)
      left join agenda_preferencias p on p.user_id = u.uid
     where u.uid is not null and v.estado in ('asignada', 'agendada') and v.fecha_visita is not null
       and v.fecha_visita between v_ahora and v_ahora + interval '2 days'
  loop
    continue when not r.quiere;
    v_dias := (r.fecha_visita at time zone 'Europe/Madrid')::date - v_hoy;
    if v_dias = 1 and v_hora >= r.h then
      v_clave := 'visita-dia-' || r.id;
      if not exists (select 1 from agenda_avisos_enviados where user_id = r.uid and clave = v_clave) then
        insert into agenda_avisos_enviados (user_id, clave) values (r.uid, v_clave);
        perform avisar_usuario(r.uid, 'agenda_visita', 'Mañana tienes una visita técnica', 'Abre la Agenda para ver la hora.',
          jsonb_build_object('obra_id', r.obra_id));
        v_n := v_n + 1;
      end if;
    end if;
    if r.fecha_visita between v_ahora and v_ahora + interval '1 hour' then
      v_clave := 'visita-hora-' || r.id;
      if not exists (select 1 from agenda_avisos_enviados where user_id = r.uid and clave = v_clave) then
        insert into agenda_avisos_enviados (user_id, clave) values (r.uid, v_clave);
        perform avisar_usuario(r.uid, 'agenda_visita', 'Tu visita técnica es dentro de una hora', 'Abre la Agenda para verla.',
          jsonb_build_object('obra_id', r.obra_id));
        v_n := v_n + 1;
      end if;
    end if;
  end loop;

  -- 3) Inicio y fin de obra: tres días antes y el mismo día
  for r in
    select o.id as obra_id, f.tipo, f.fecha, u.uid, coalesce(p.obras, true) as quiere, coalesce(p.hora_avisos, 9) as h
      from obras o
      cross join lateral (values ('inicio', o.fecha_inicio), ('fin', o.fecha_fin)) f(tipo, fecha)
      cross join lateral (
        select o.creado_por as uid
        union
        select pr.id from postulaciones po join profiles pr on pr.empresa_id = po.empresa_id
         where po.obra_id = o.id and po.estado::text = 'aceptada') u
      left join agenda_preferencias p on p.user_id = u.uid
     where u.uid is not null and f.fecha between v_hoy and v_hoy + 3 and o.estado::text <> 'cancelada'
  loop
    continue when not r.quiere or v_hora < r.h;
    v_dias := r.fecha - v_hoy;
    continue when v_dias not in (0, 3);
    v_clave := 'obra-' || r.tipo || '-' || r.obra_id || '-' || v_dias;
    if not exists (select 1 from agenda_avisos_enviados where user_id = r.uid and clave = v_clave) then
      insert into agenda_avisos_enviados (user_id, clave) values (r.uid, v_clave);
      perform avisar_usuario(r.uid, 'agenda_obra',
        case when r.tipo = 'inicio' then (case when v_dias = 0 then 'Hoy empieza la obra' else 'La obra empieza en 3 días' end)
             else (case when v_dias = 0 then 'Hoy es el fin previsto de la obra' else 'El fin previsto de la obra es en 3 días' end) end,
        'Abre la Agenda para ver las fechas.', jsonb_build_object('obra_id', r.obra_id));
      v_n := v_n + 1;
    end if;
  end loop;

  -- 4) Cierre de ofertas: a quien tiene una oferta enviada, el día antes
  for r in
    select o.id as obra_id, pr.id as uid, coalesce(p.plazos, true) as quiere, coalesce(p.hora_avisos, 9) as h
      from obras o
      join postulaciones po on po.obra_id = o.id and po.estado::text in ('enviada', 'en_revision')
      join profiles pr on pr.empresa_id = po.empresa_id
      left join agenda_preferencias p on p.user_id = pr.id
     where o.estado::text = 'abierta' and o.plazo_cierre between v_ahora and v_ahora + interval '24 hours'
  loop
    continue when not r.quiere or v_hora < r.h;
    v_clave := 'plazo-' || r.obra_id;
    if not exists (select 1 from agenda_avisos_enviados where user_id = r.uid and clave = v_clave) then
      insert into agenda_avisos_enviados (user_id, clave) values (r.uid, v_clave);
      perform avisar_usuario(r.uid, 'agenda_plazo', 'Mañana se cierra una obra a la que has enviado oferta',
        'Abre la Agenda para ver la hora de cierre.', jsonb_build_object('obra_id', r.obra_id));
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;
revoke all on function agenda_generar_avisos() from public, anon, authenticated;

-- Para ENCENDER los recordatorios automáticos (lo haces tú, cuando lo hayas decidido):
--   update agenda_config set activo = true where id;
-- Para programarlos (requiere pg_cron; NO se ejecuta aquí). Cada hora en punto:
--   select cron.schedule('agenda-avisos', '0 * * * *', $$select agenda_generar_avisos()$$);
-- Para APAGARLOS:  update agenda_config set activo = false where id;
--                  select cron.unschedule('agenda-avisos');

commit;