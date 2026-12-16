-- 0114 · Avisos: preferencias por tipo, «No molestar» y avisos nuevos (peticiones del catálogo y novedades)
-- Ejecutar DESPUÉS de 0112 (y de 0106 si quieres los avisos del catálogo). Se puede ejecutar más de una vez.
-- Lo que YA existe y se reutiliza: la tabla «notificaciones» (la campana de la app), «avisar_usuario()» (0043) y el envío push (0020).
-- Qué añade:
--   1. Cada persona elige qué avisos quiere: estado de sus peticiones, respuestas de Administración y novedades.
--      Por defecto: peticiones SÍ, respuestas SÍ, novedades NO (hasta que la persona lo active).
--   2. «No molestar»: entre las 22:00 y las 08:00 (hora de España) el aviso aparece en la app pero NO se manda push.
--   3. «avisar_usuario()» respeta esas preferencias. Los demás avisos (verificación, documentos, pagos, etc.) no cambian.
--   4. Aviso a la persona cuando Administración cambia el estado de una petición del catálogo o le responde.
--   5. Aviso de novedad nueva SOLO a quien activó las novedades.
-- Los avisos nunca llevan importes ni datos personales: son frases fijas. No envía correos ni borra nada.
begin;

create table if not exists avisos_preferencias (
  user_id uuid primary key references profiles (id) on delete cascade,
  peticiones boolean not null default true,
  mensajes boolean not null default true,
  novedades boolean not null default false,
  silencio boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table avisos_preferencias enable row level security;
revoke all on avisos_preferencias from anon, authenticated;

create or replace function avisos_mis_preferencias()
returns table (peticiones boolean, mensajes boolean, novedades boolean, silencio boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  return query
    select coalesce(p.peticiones, true), coalesce(p.mensajes, true), coalesce(p.novedades, false), coalesce(p.silencio, true)
      from (select 1) x left join avisos_preferencias p on p.user_id = auth.uid();
end;
$$;
revoke all on function avisos_mis_preferencias() from public, anon;
grant execute on function avisos_mis_preferencias() to authenticated;

create or replace function avisos_guardar_preferencias(p_peticiones boolean, p_mensajes boolean, p_novedades boolean, p_silencio boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  insert into avisos_preferencias (user_id, peticiones, mensajes, novedades, silencio, updated_at)
  values (auth.uid(), coalesce(p_peticiones, true), coalesce(p_mensajes, true), coalesce(p_novedades, false), coalesce(p_silencio, true), now())
  on conflict (user_id) do update
    set peticiones = excluded.peticiones, mensajes = excluded.mensajes, novedades = excluded.novedades,
        silencio = excluded.silencio, updated_at = now();
end;
$$;
revoke all on function avisos_guardar_preferencias(boolean, boolean, boolean, boolean) from public, anon;
grant execute on function avisos_guardar_preferencias(boolean, boolean, boolean, boolean) to authenticated;

-- «avisar_usuario» (0043) con las preferencias. Misma firma: los avisos que ya existen siguen funcionando igual.
-- Solo se filtran los tres tipos que la persona puede elegir; el resto (cuenta, documentos, pagos…) se manda siempre.
create or replace function avisar_usuario(p_user uuid, p_tipo text, p_titulo text, p_cuerpo text, p_datos jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cat text;
  v_pref avisos_preferencias%rowtype;
  v_quiere boolean := true;
  v_silencio boolean := false;
  v_hora time;
begin
  if p_user is null then return; end if;
  begin
    v_cat := case
      when p_tipo like 'peticion%' or p_tipo like 'visita%' then 'peticiones'
      when p_tipo like 'mensaje%' or p_tipo like 'resena%' then 'mensajes'
      when p_tipo like 'novedad%' then 'novedades'
      else null end;

    if v_cat is not null then
      select * into v_pref from avisos_preferencias where user_id = p_user;
      v_quiere := case v_cat
        when 'peticiones' then coalesce(v_pref.peticiones, true)
        when 'mensajes' then coalesce(v_pref.mensajes, true)
        else coalesce(v_pref.novedades, false) end;
      if not v_quiere then return; end if;
      v_hora := (now() at time zone 'Europe/Madrid')::time;
      v_silencio := coalesce(v_pref.silencio, true) and (v_hora >= time '22:00' or v_hora < time '08:00');
    end if;

    insert into notificaciones (user_id, tipo, titulo, cuerpo, datos)
    values (p_user, p_tipo, p_titulo, p_cuerpo, coalesce(p_datos, '{}'::jsonb));

    if not v_silencio then
      begin
        perform enviar_push(p_user, p_titulo, p_cuerpo, jsonb_build_object('tipo', p_tipo));
      exception when others then
        null;
      end;
    end if;
  exception when others then
    null;   -- un fallo al avisar nunca debe romper la operación real
  end;
end;
$$;
revoke all on function avisar_usuario(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- ── Petición del catálogo: aviso cuando Administración cambia el estado o responde ──
do $$
begin
  if to_regclass('public.catalogo_solicitudes') is not null then
    create or replace function aviso_solicitud_catalogo()
    returns trigger
    language plpgsql
    security definer
    set search_path = public
    as $f$
    begin
      if new.usuario_id is null or new.respondida_en is null or new.respondida_en is not distinct from old.respondida_en then
        return new;
      end if;
      if new.estado is distinct from old.estado and new.estado in ('en_revision', 'publicada_como_obra', 'descartada') then
        perform avisar_usuario(
          new.usuario_id, 'peticion_catalogo',
          case new.estado when 'en_revision' then 'Tu petición ha pasado a «En revisión»'
                          when 'publicada_como_obra' then 'Tu petición está publicada'
                          else 'Tu petición no se ha publicado' end,
          case new.estado when 'en_revision' then 'Una persona de nuestro equipo la está revisando.'
                          when 'publicada_como_obra' then 'Ya la pueden ver los profesionales.'
                          else 'Abre Mis peticiones para ver el motivo.' end,
          jsonb_build_object('solicitud_id', new.id));
      else
        perform avisar_usuario(new.usuario_id, 'mensaje_peticion', 'Administración te ha respondido',
          'Abre Mis peticiones para leer la respuesta.', jsonb_build_object('solicitud_id', new.id));
      end if;
      return new;
    end;
    $f$;
    drop trigger if exists trg_aviso_solicitud_catalogo on catalogo_solicitudes;
    create trigger trg_aviso_solicitud_catalogo after update on catalogo_solicitudes
      for each row execute function aviso_solicitud_catalogo();
  end if;
end $$;

-- ── Novedades: aviso SOLO a quien activó «Novedades de 3B Conecta» ──
do $$
begin
  if to_regclass('public.contenidos_3b') is not null then
    create or replace function aviso_novedad_publicada()
    returns trigger
    language plpgsql
    security definer
    set search_path = public
    as $f$
    declare r record;
    begin
      if new.publicado and (tg_op = 'INSERT' or not old.publicado) then
        for r in select user_id from avisos_preferencias where novedades loop
          perform avisar_usuario(r.user_id, 'novedad_contenido',
            case new.tipo when 'obra' then 'Obra realizada nueva' when 'consejo' then 'Consejo nuevo' else 'Novedad de 3B Conecta' end,
            left(new.titulo, 120), jsonb_build_object('contenido_id', new.id));
        end loop;
      end if;
      return new;
    end;
    $f$;
    drop trigger if exists trg_aviso_novedad on contenidos_3b;
    create trigger trg_aviso_novedad after insert or update on contenidos_3b
      for each row execute function aviso_novedad_publicada();
  end if;
end $$;

commit;