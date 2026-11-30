-- 0110 · Asistente de ayuda dentro de la app (interruptor APAGADO + límite de uso).
-- Ejecutar DESPUÉS de 0109. No enciende nada: el asistente no responde hasta que Administración lo active.
-- Qué es: un chat que solo explica cómo funciona la app. No ve datos de la persona, no decide nada, no da presupuestos.
-- Protección de datos:
--   * NO se guarda ninguna conversación en la base de datos. Solo se cuenta cuántas preguntas hace cada persona al día.
--   * La pregunta viaja al proveedor de IA desde una función de Supabase (la clave de la IA nunca está en la app).
--   * ANTES DE ACTIVARLO: validar el aviso de privacidad (mención al proveedor de IA y a la transferencia internacional)
--     y revisar el contrato con el proveedor de IA. Mientras tanto, déjalo apagado.
-- Para ENCENDERLO (lo haces tú, cuando lo hayas validado):  update ajustes_asistente set activo = true where id;
-- Para APAGARLO:                                             update ajustes_asistente set activo = false where id;
begin;

create table if not exists ajustes_asistente (
  id boolean primary key default true check (id),
  activo boolean not null default false,
  max_preguntas_dia integer not null default 30 check (max_preguntas_dia between 1 and 500),
  updated_at timestamptz not null default now()
);
insert into ajustes_asistente (id) values (true) on conflict (id) do nothing;
alter table ajustes_asistente enable row level security;
revoke all on ajustes_asistente from anon, authenticated;

create table if not exists asistente_uso (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  dia date not null default current_date,
  preguntas integer not null default 0,
  primary key (usuario_id, dia)
);
alter table asistente_uso enable row level security;
revoke all on asistente_uso from anon, authenticated;

-- La app pregunta si debe enseñar el botón del asistente
create or replace function asistente_activo()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return false; end if;
  return coalesce((select activo from ajustes_asistente where id), false);
end;
$$;
revoke all on function asistente_activo() from public, anon;
grant execute on function asistente_activo() to authenticated;

-- La función de Supabase la llama (con la sesión de la persona) antes de preguntar a la IA: comprueba y cuenta
create or replace function asistente_permitir()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid(); v_max integer; v_n integer;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select max_preguntas_dia into v_max from ajustes_asistente where id and activo;
  if v_max is null then raise exception 'El asistente todavía no está disponible.'; end if;
  insert into asistente_uso (usuario_id, dia, preguntas) values (v_uid, current_date, 1)
  on conflict (usuario_id, dia) do update set preguntas = asistente_uso.preguntas + 1
  returning preguntas into v_n;
  if v_n > v_max then raise exception 'Has hecho muchas preguntas hoy. Vuelve mañana o escribe a Administración desde Mensajes.'; end if;
end;
$$;
revoke all on function asistente_permitir() from public, anon;
grant execute on function asistente_permitir() to authenticated;

commit;