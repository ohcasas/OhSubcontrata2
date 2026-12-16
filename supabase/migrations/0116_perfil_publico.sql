-- 0116 · Perfil público de profesional y empresa (BORRADOR: no aplicar sin autorización)
-- Ejecutar DESPUÉS de 0115 (usa resena_tiene_datos_personales y resenas_de_empresa). Se puede ejecutar más de una vez.
-- Reglas:
--   · Cada empresa decide qué muestra. El teléfono y el correo NUNCA se muestran: el contacto es por el chat de la app.
--   · Nada del texto (nombre público, presentación, zona) se hace público hasta que Administración lo aprueba. Si el texto
--     lleva un teléfono, correo, DNI/NIE o enlace, se rechaza al guardar y tampoco se puede aprobar.
--   · Solo se muestran perfiles de cuentas verificadas y no suspendidas. Si la cuenta deja de estarlo, el perfil deja de verse.
--   · Las reseñas que se enseñan son solo las aprobadas (0115) y son INFORMATIVAS: ninguna regla de la app las usa para
--     ordenar, filtrar ni decidir contrataciones.
--   · Web pública (3bconecta.com): APAGADA por defecto. Solo un superadmin puede encenderla y solo se ve el perfil de las
--     empresas que lo hayan activado ellas mismas. Con el interruptor apagado la web no devuelve nada.
--     Encenderla requiere antes la validación legal del texto público y de la política de privacidad.
--   · No hay borrados automáticos. Plazo de conservación: pendiente de validar por un profesional.
begin;

create table if not exists perfiles_publicos (
  empresa_id uuid primary key references empresas_subcontratistas (id) on delete cascade,
  -- Lo que ve el público (ya aprobado)
  nombre_publico text,
  presentacion text,
  zona text,
  -- Lo que la empresa ha propuesto y espera revisión
  prop_nombre text,
  prop_presentacion text,
  prop_zona text,
  estado text not null default 'borrador' check (estado in ('borrador', 'pendiente', 'publicado', 'cambios', 'rechazado')),
  mostrar_obras boolean not null default true,
  mostrar_resenas boolean not null default true,
  en_web boolean not null default false,
  aviso_datos boolean not null default false,
  motivo text check (motivo is null or char_length(motivo) <= 300),
  revisado_por uuid references profiles (id) on delete set null,
  revisado_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_perfiles_publicos_estado on perfiles_publicos (estado, updated_at desc);
alter table perfiles_publicos enable row level security;
revoke all on perfiles_publicos from anon, authenticated;

-- Interruptor global de la web pública (una sola fila). Apagado por defecto.
create table if not exists perfiles_publicos_config (
  id boolean primary key default true check (id),
  web_activa boolean not null default false,
  actualizado_por uuid references profiles (id) on delete set null,
  actualizado_en timestamptz
);
insert into perfiles_publicos_config (id) values (true) on conflict (id) do nothing;
alter table perfiles_publicos_config enable row level security;
revoke all on perfiles_publicos_config from anon, authenticated;

-- ¿La empresa tiene alguna cuenta verificada y activa?
create or replace function perfil_publico_empresa_verificada(p_empresa uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from profiles p where p.empresa_id = p_empresa and p.estado_cuenta = 'verificada');
$$;
revoke all on function perfil_publico_empresa_verificada(uuid) from public, anon, authenticated;

-- ¿Tiene un seguro de responsabilidad civil vigente y revisado por Administración?
create or replace function perfil_publico_seguro_vigente(p_empresa uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from documentos_homologacion d
                  where d.empresa_id = p_empresa and d.tipo = 'seguro_rc' and d.estado = 'vigente'
                    and (d.fecha_vencimiento is null or d.fecha_vencimiento >= current_date));
$$;
revoke all on function perfil_publico_seguro_vigente(uuid) from public, anon, authenticated;

create or replace function perfil_publico_obras_realizadas(p_empresa uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(distinct o.id)::integer
    from postulaciones po join obras o on o.id = po.obra_id
   where po.empresa_id = p_empresa and po.estado = 'aceptada' and o.estado = 'cerrada';
$$;
revoke all on function perfil_publico_obras_realizadas(uuid) from public, anon, authenticated;

-- Mi perfil público (el de mi empresa)
create or replace function perfil_publico_mio()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_emp uuid;
  r perfiles_publicos%rowtype;
  v_nombre text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select empresa_id into v_emp from profiles where id = auth.uid();
  if v_emp is null then raise exception 'Tu usuario no está vinculado a ninguna empresa.'; end if;
  select nombre into v_nombre from empresas_subcontratistas where id = v_emp;
  select * into r from perfiles_publicos where empresa_id = v_emp;
  return jsonb_build_object(
    'empresa_id', v_emp,
    'empresa', v_nombre,
    'estado', coalesce(r.estado, 'borrador'),
    'nombre', coalesce(r.prop_nombre, r.nombre_publico, v_nombre),
    'presentacion', coalesce(r.prop_presentacion, r.presentacion, ''),
    'zona', coalesce(r.prop_zona, r.zona, ''),
    'mostrar_obras', coalesce(r.mostrar_obras, true),
    'mostrar_resenas', coalesce(r.mostrar_resenas, true),
    'en_web', coalesce(r.en_web, false),
    'motivo', r.motivo,
    'web_activa', (select web_activa from perfiles_publicos_config where id),
    'verificada', perfil_publico_empresa_verificada(v_emp));
end;
$$;
revoke all on function perfil_publico_mio() from public, anon;
grant execute on function perfil_publico_mio() to authenticated;

-- Guardar mi perfil: los textos van a revisión; los interruptores se aplican al momento.
create or replace function perfil_publico_guardar(
  p_nombre text, p_presentacion text, p_zona text,
  p_mostrar_obras boolean, p_mostrar_resenas boolean, p_en_web boolean)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_emp uuid;
  r perfiles_publicos%rowtype;
  v_nom text := btrim(coalesce(p_nombre, ''));
  v_pre text := btrim(coalesce(p_presentacion, ''));
  v_zon text := btrim(coalesce(p_zona, ''));
  v_cambia boolean;
  v_estado text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select empresa_id into v_emp from profiles where id = auth.uid();
  if v_emp is null then raise exception 'Tu usuario no está vinculado a ninguna empresa.'; end if;
  if char_length(v_nom) < 2 or char_length(v_nom) > 80 then raise exception 'El nombre debe tener entre 2 y 80 letras.'; end if;
  if char_length(v_pre) > 300 then raise exception 'La presentación admite como máximo 300 letras.'; end if;
  if char_length(v_zon) > 80 then raise exception 'La zona admite como máximo 80 letras.'; end if;
  if resena_tiene_datos_personales(v_nom || ' ' || v_pre || ' ' || v_zon) then
    raise exception 'No escribas teléfonos, correos, DNI ni enlaces: el contacto es por el chat de la app.';
  end if;

  select * into r from perfiles_publicos where empresa_id = v_emp for update;
  if not found then
    insert into perfiles_publicos (empresa_id, prop_nombre, prop_presentacion, prop_zona, estado,
                                   mostrar_obras, mostrar_resenas, en_web)
    values (v_emp, v_nom, nullif(v_pre, ''), nullif(v_zon, ''), 'pendiente',
            coalesce(p_mostrar_obras, true), coalesce(p_mostrar_resenas, true), coalesce(p_en_web, false));
    v_estado := 'pendiente';
  else
    v_cambia := (v_nom is distinct from coalesce(r.prop_nombre, r.nombre_publico))
             or (nullif(v_pre, '') is distinct from coalesce(r.prop_presentacion, r.presentacion))
             or (nullif(v_zon, '') is distinct from coalesce(r.prop_zona, r.zona));
    v_cambia := v_cambia or r.estado in ('cambios', 'rechazado');   -- si se pidió un cambio, al guardar vuelve a revisión
    v_estado := case when v_cambia then 'pendiente' else r.estado end;
    update perfiles_publicos
       set prop_nombre = case when v_cambia then v_nom else prop_nombre end,
           prop_presentacion = case when v_cambia then nullif(v_pre, '') else prop_presentacion end,
           prop_zona = case when v_cambia then nullif(v_zon, '') else prop_zona end,
           estado = v_estado,
           motivo = case when v_cambia then null else motivo end,
           aviso_datos = false,
           mostrar_obras = coalesce(p_mostrar_obras, mostrar_obras),
           mostrar_resenas = coalesce(p_mostrar_resenas, mostrar_resenas),
           en_web = coalesce(p_en_web, en_web),
           updated_at = now()
     where empresa_id = v_emp;
  end if;

  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'perfil_publico.guardar', 'app', 'perfil_publico', jsonb_build_object('empresa_id', v_emp, 'estado', v_estado));
  exception when others then null;
  end;
  return v_estado;
end;
$$;
revoke all on function perfil_publico_guardar(text, text, text, boolean, boolean, boolean) from public, anon;
grant execute on function perfil_publico_guardar(text, text, text, boolean, boolean, boolean) to authenticated;

-- Ver el perfil público de una empresa (dentro de la app). Sin teléfono ni correo.
create or replace function perfil_publico_ver(p_empresa uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r perfiles_publicos%rowtype;
  v_esp text;
  v_res jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select * into r from perfiles_publicos where empresa_id = p_empresa;
  if not found or r.nombre_publico is null or not perfil_publico_empresa_verificada(p_empresa) then
    raise exception 'Este perfil no está disponible.';
  end if;
  select especialidad into v_esp from empresas_subcontratistas where id = p_empresa;
  if r.mostrar_resenas then
    v_res := resenas_de_empresa(p_empresa);
    v_res := jsonb_build_object('total', v_res -> 'total', 'media', v_res -> 'media',
                                'ultimas', coalesce((select jsonb_agg(x) from (select x from jsonb_array_elements(v_res -> 'resenas') x limit 3) q), '[]'::jsonb));
  end if;
  return jsonb_build_object(
    'empresa_id', p_empresa,
    'nombre', r.nombre_publico,
    'oficio', v_esp,
    'zona', r.zona,
    'presentacion', r.presentacion,
    'verificada', true,
    'seguro_vigente', perfil_publico_seguro_vigente(p_empresa),
    'obras_realizadas', case when r.mostrar_obras then perfil_publico_obras_realizadas(p_empresa) else null end,
    'resenas', v_res);
end;
$$;
revoke all on function perfil_publico_ver(uuid) from public, anon;
grant execute on function perfil_publico_ver(uuid) to authenticated;

-- Versión para la web pública. Devuelve null si la web está apagada o la empresa no ha dado su permiso.
create or replace function perfil_publico_web(p_empresa uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r perfiles_publicos%rowtype;
  v_esp text;
  v_total integer;
  v_media numeric;
begin
  if not coalesce((select web_activa from perfiles_publicos_config where id), false) then return null; end if;
  select * into r from perfiles_publicos where empresa_id = p_empresa;
  if not found or not r.en_web or r.nombre_publico is null or not perfil_publico_empresa_verificada(p_empresa) then
    return null;
  end if;
  select especialidad into v_esp from empresas_subcontratistas where id = p_empresa;
  if r.mostrar_resenas then
    select count(*), round(avg(estrellas)::numeric, 1) into v_total, v_media
      from resenas where empresa_id = p_empresa and estado = 'aprobada';
  end if;
  return jsonb_build_object(
    'nombre', r.nombre_publico, 'oficio', v_esp, 'zona', r.zona, 'presentacion', r.presentacion,
    'verificada', true,
    'obras_realizadas', case when r.mostrar_obras then perfil_publico_obras_realizadas(p_empresa) else null end,
    'resenas_total', v_total, 'resenas_media', v_media);
end;
$$;
revoke all on function perfil_publico_web(uuid) from public;
grant execute on function perfil_publico_web(uuid) to anon, authenticated;

-- Panel: cola de revisión
create or replace function panel_perfiles_listar()
returns table (empresa_id uuid, empresa text, estado text, actualizado timestamptz, nombre_actual text, nombre_propuesto text,
               presentacion_propuesta text, zona_propuesta text, aviso_datos boolean, motivo text,
               verificada boolean, seguro_vigente boolean, en_web boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  return query
    select pp.empresa_id, e.nombre, pp.estado, pp.updated_at, pp.nombre_publico, coalesce(pp.prop_nombre, pp.nombre_publico),
           coalesce(pp.prop_presentacion, pp.presentacion), coalesce(pp.prop_zona, pp.zona),
           resena_tiene_datos_personales(coalesce(pp.prop_nombre, '') || ' ' || coalesce(pp.prop_presentacion, '') || ' ' || coalesce(pp.prop_zona, '')),
           pp.motivo, perfil_publico_empresa_verificada(pp.empresa_id), perfil_publico_seguro_vigente(pp.empresa_id), pp.en_web
      from perfiles_publicos pp join empresas_subcontratistas e on e.id = pp.empresa_id
     order by (pp.estado = 'pendiente') desc, pp.updated_at desc;
end;
$$;
revoke all on function panel_perfiles_listar() from public, anon;
grant execute on function panel_perfiles_listar() to authenticated;

create or replace function panel_perfil_moderar(p_empresa uuid, p_accion text, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mot text := nullif(btrim(coalesce(p_motivo, '')), '');
  r perfiles_publicos%rowtype;
  v_nuevo text;
  u record;
begin
  perform panel_exigir_admin();
  if p_accion not in ('aprobar', 'cambios', 'rechazar') then raise exception 'Acción no válida.'; end if;
  select * into r from perfiles_publicos where empresa_id = p_empresa for update;
  if not found then raise exception 'El perfil no existe.'; end if;
  if r.estado <> 'pendiente' then raise exception 'Solo se puede revisar un perfil pendiente.'; end if;
  if v_mot is not null and char_length(v_mot) > 300 then raise exception 'El motivo admite como máximo 300 letras.'; end if;

  if p_accion = 'aprobar' then
    if resena_tiene_datos_personales(coalesce(r.prop_nombre, '') || ' ' || coalesce(r.prop_presentacion, '') || ' ' || coalesce(r.prop_zona, '')) then
      raise exception 'El texto parece llevar datos personales (teléfono, correo, DNI o enlace). Pide un cambio o recházalo.';
    end if;
    if not perfil_publico_empresa_verificada(p_empresa) then
      raise exception 'La cuenta de la empresa aún no está verificada.';
    end if;
    v_nuevo := 'publicado';
    update perfiles_publicos
       set nombre_publico = prop_nombre, presentacion = prop_presentacion, zona = prop_zona,
           prop_nombre = null, prop_presentacion = null, prop_zona = null,
           estado = v_nuevo, motivo = null, revisado_por = auth.uid(), revisado_en = now(), updated_at = now()
     where empresa_id = p_empresa;
  else
    if v_mot is null or char_length(v_mot) < 5 then raise exception 'Escribe el motivo (mínimo 5 letras).'; end if;
    v_nuevo := case p_accion when 'cambios' then 'cambios' else 'rechazado' end;
    update perfiles_publicos
       set estado = v_nuevo, motivo = v_mot, revisado_por = auth.uid(), revisado_en = now(), updated_at = now()
     where empresa_id = p_empresa;
  end if;

  for u in select id from profiles where empresa_id = p_empresa loop
    perform avisar_usuario(u.id, 'perfil_' || v_nuevo,
      case v_nuevo when 'publicado' then 'Tu perfil público está publicado'
                   when 'cambios' then 'Tu perfil público necesita un cambio'
                   else 'No hemos podido publicar tu perfil' end,
      case v_nuevo when 'publicado' then 'Ya pueden verlo otras personas en 3B Conecta.'
                   else 'Abre Mi perfil público para ver el motivo.' end,
      jsonb_build_object('empresa_id', p_empresa));
  end loop;

  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'perfil_publico.moderar', 'panel', 'perfil_publico', jsonb_build_object('empresa_id', p_empresa, 'resultado', v_nuevo));
  exception when others then null;
  end;
end;
$$;
revoke all on function panel_perfil_moderar(uuid, text, text) from public, anon;
grant execute on function panel_perfil_moderar(uuid, text, text) to authenticated;

-- Panel: interruptor de la web pública (solo superadmin). Sin parámetro: solo lee.
create or replace function panel_perfiles_web(p_activa boolean default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v boolean;
begin
  perform panel_exigir_admin();
  if p_activa is not null then
    if coalesce(auth_role()::text, '') <> 'superadmin' then raise exception 'Solo un superadmin puede cambiar la web pública.'; end if;
    update perfiles_publicos_config set web_activa = p_activa, actualizado_por = auth.uid(), actualizado_en = now() where id;
    begin
      insert into registro_actividad (quien, accion, origen, tipo, detalle)
      values (auth.uid(), 'perfil_publico.web', 'panel', 'perfil_publico', jsonb_build_object('activa', p_activa));
    exception when others then null;
    end;
  end if;
  select web_activa into v from perfiles_publicos_config where id;
  return v;
end;
$$;
revoke all on function panel_perfiles_web(boolean) from public, anon;
grant execute on function panel_perfiles_web(boolean) to authenticated;

commit;