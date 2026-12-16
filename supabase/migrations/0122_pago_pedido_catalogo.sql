-- ============================================================================
-- 0122 · Pago del pedido del catálogo con retención (BORRADOR, no aplicar sin autorización)
-- ============================================================================
-- REQUISITO: haber ejecutado antes 0056 (ajustes_pagos) y 0094-0109 (catálogo y solicitudes).
--
-- Qué hace
--   · El cliente paga su pedido con tarjeta, pero el dinero queda SOLO RETENIDO (autorización de Stripe, sin cobrar).
--   · Administración confirma que la obra es viable y entonces se cobra; si no lo es, se libera y no se cobra nada.
--   · Nada se decide por un cálculo: confirmar o liberar lo hace siempre una persona, desde el panel.
--   · El importe lo calcula el SERVIDOR con las líneas guardadas del pedido; la app nunca manda importes.
--   · Solo se puede pagar un pedido de catálogo con precio único (sin partidas sin precio y sin rangos).
--   · IVA: un porcentaje que fija Administración en el panel. Sin porcentaje configurado, el pago NO se ofrece.
--   · Interruptor propio (pedidos_pago_activo, APAGADO por defecto), independiente del de pagos de obras.
--     Los administradores ven el pago aunque esté apagado, solo para probarlo (con Stripe en modo prueba).
--
-- Qué NO hace
--   · No guarda datos de tarjeta (los gestiona Stripe), no envía correos, no crea tareas programadas, no borra nada.
--   · No toca la tabla «pagos» ni el flujo de pagos de obras.
--   · No cobra ni libera por sí misma: eso lo hacen las funciones de Stripe (stripe-pagar-pedido y stripe-decidir-pedido).
--
-- Se puede ejecutar más de una vez sin problema.
-- ============================================================================
begin;

alter table ajustes_pagos add column if not exists pedidos_pago_activo boolean not null default false;
alter table ajustes_pagos add column if not exists iva_pedidos_pct numeric(5,2) check (iva_pedidos_pct is null or (iva_pedidos_pct >= 0 and iva_pedidos_pct <= 30));
alter table ajustes_pagos add column if not exists plazo_min_obra_dias integer not null default 7 check (plazo_min_obra_dias between 1 and 90);

-- 1) Pagos de pedidos ---------------------------------------------------------
create table if not exists catalogo_pagos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references catalogo_solicitudes (id) on delete restrict,
  usuario_id uuid not null,
  base_cents bigint not null check (base_cents > 0),
  iva_pct numeric(5,2) not null check (iva_pct >= 0 and iva_pct <= 30),
  iva_cents bigint not null check (iva_cents >= 0),
  total_cents bigint not null check (total_cents >= 50),
  moneda text not null default 'eur' check (moneda = 'eur'),
  estado text not null default 'iniciado' check (estado in ('iniciado', 'retenido', 'cobrado', 'liberado', 'fallido')),
  stripe_payment_intent_id text unique,
  retenido_en timestamptz,
  cobrado_en timestamptz,
  liberado_en timestamptz,
  decidido_por uuid,
  alerta text check (alerta is null or alerta in ('contracargo', 'reembolso_externo')),
  alerta_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Un pedido solo puede tener un pago vivo a la vez
create unique index if not exists catalogo_pagos_uno_vivo on catalogo_pagos (solicitud_id) where estado in ('iniciado', 'retenido', 'cobrado');
create index if not exists catalogo_pagos_usuario on catalogo_pagos (usuario_id);

alter table catalogo_pagos enable row level security;
drop policy if exists catalogo_pagos_propios on catalogo_pagos;
create policy catalogo_pagos_propios on catalogo_pagos for select to authenticated using (usuario_id = auth.uid());
revoke all on catalogo_pagos from anon, authenticated;
grant select on catalogo_pagos to authenticated;

-- 2) Información para la app: ¿se ofrece el pago?, IVA y plazo mínimo ------------
create or replace function catalogo_pago_info()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare a ajustes_pagos%rowtype;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into a from ajustes_pagos where id;
  return jsonb_build_object(
    'disponible', a.iva_pedidos_pct is not null and (coalesce(a.pedidos_pago_activo, false) or catalogo_es_admin()),
    'iva_pct', a.iva_pedidos_pct,
    'plazo_min_dias', coalesce(a.plazo_min_obra_dias, 7));
end;
$$;
revoke all on function catalogo_pago_info() from public, anon;
grant execute on function catalogo_pago_info() to authenticated;

-- 3) Empezar a pagar un pedido: el servidor calcula el importe -------------------
create or replace function catalogo_pago_iniciar(p_solicitud_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  s catalogo_solicitudes%rowtype;
  a ajustes_pagos%rowtype;
  v_bajo numeric; v_alto numeric; v_n integer; v_sin integer;
  v_base bigint; v_iva bigint; v_total bigint;
  v_p catalogo_pagos%rowtype; v_id uuid;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select * into s from catalogo_solicitudes where id = p_solicitud_id and usuario_id = v_uid for update;
  if not found then raise exception 'No encontramos ese pedido.'; end if;
  if s.tipo <> 'catalogo' then raise exception 'Solo se pueden pagar pedidos del catálogo.'; end if;
  if s.estado <> 'enviada' then raise exception 'Este pedido ya no admite pago.'; end if;

  select * into a from ajustes_pagos where id;
  if a.iva_pedidos_pct is null or not (coalesce(a.pedidos_pago_activo, false) or catalogo_es_admin()) then
    raise exception 'El pago de pedidos todavía no está disponible.';
  end if;

  select coalesce(sum(subtotal_bajo), 0), coalesce(sum(subtotal_alto), 0), count(*), count(*) filter (where sin_precio)
    into v_bajo, v_alto, v_n, v_sin
    from catalogo_solicitud_lineas where solicitud_id = s.id;
  if v_n = 0 or v_sin > 0 or s.parcial then
    raise exception 'Este pedido tiene partidas sin precio: lo revisa Administración y todavía no se puede pagar.';
  end if;
  if v_bajo <> v_alto then
    raise exception 'El precio de este pedido es un rango, no un importe único: lo confirma Administración.';
  end if;

  v_base := round(v_bajo * 100)::bigint;
  v_iva := round(v_base * a.iva_pedidos_pct / 100)::bigint;
  v_total := v_base + v_iva;
  if v_total < 50 then raise exception 'El importe es demasiado bajo para pagar con tarjeta.'; end if;

  select * into v_p from catalogo_pagos
   where solicitud_id = s.id and estado in ('iniciado', 'fallido', 'retenido', 'cobrado')
   order by created_at desc limit 1 for update;
  if found then
    if v_p.estado in ('retenido', 'cobrado') then raise exception 'Este pedido ya está pagado.'; end if;
    update catalogo_pagos set base_cents = v_base, iva_pct = a.iva_pedidos_pct, iva_cents = v_iva, total_cents = v_total,
           estado = 'iniciado', updated_at = now() where id = v_p.id;
    v_id := v_p.id;
  else
    insert into catalogo_pagos (solicitud_id, usuario_id, base_cents, iva_pct, iva_cents, total_cents)
    values (s.id, v_uid, v_base, a.iva_pedidos_pct, v_iva, v_total) returning id into v_id;
  end if;
  return jsonb_build_object('pago_id', v_id, 'solicitud_id', s.id, 'base_cents', v_base, 'iva_pct', a.iva_pedidos_pct,
                            'iva_cents', v_iva, 'total_cents', v_total, 'moneda', 'eur');
end;
$$;
revoke all on function catalogo_pago_iniciar(uuid) from public, anon;
grant execute on function catalogo_pago_iniciar(uuid) to authenticated;

-- 4) Cambios de estado: solo las funciones de Stripe (service_role) ---------------
create or replace function catalogo_pago_marcar(p_payment_intent text, p_estado text, p_admin uuid default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v catalogo_pagos%rowtype;
begin
  if p_estado not in ('retenido', 'cobrado', 'liberado', 'fallido') then raise exception 'Estado no válido.'; end if;
  select * into v from catalogo_pagos where stripe_payment_intent_id = p_payment_intent for update;
  if not found then return false; end if;
  if v.estado = p_estado then return true; end if;
  -- Transiciones permitidas (un cobro o una liberación ya hechos no se deshacen)
  if p_estado = 'retenido' and v.estado not in ('iniciado', 'fallido') then return false; end if;
  if p_estado = 'cobrado' and v.estado not in ('iniciado', 'fallido', 'retenido') then return false; end if;
  if p_estado = 'liberado' and v.estado not in ('iniciado', 'fallido', 'retenido') then return false; end if;
  if p_estado = 'fallido' and v.estado <> 'iniciado' then return false; end if;
  update catalogo_pagos set estado = p_estado,
         retenido_en = case when p_estado = 'retenido' then now() else retenido_en end,
         cobrado_en = case when p_estado = 'cobrado' then now() else cobrado_en end,
         liberado_en = case when p_estado = 'liberado' then now() else liberado_en end,
         decidido_por = coalesce(p_admin, decidido_por),
         updated_at = now()
   where id = v.id;
  if p_estado in ('retenido', 'cobrado', 'liberado') then
    begin
      insert into registro_actividad (quien, accion, origen, tipo, detalle)
      values (p_admin, 'catalogo_pago.' || p_estado, case when p_admin is null then 'stripe' else 'panel' end, 'catalogo_pago',
              jsonb_build_object('pago_id', v.id, 'solicitud_id', v.solicitud_id, 'total_cents', v.total_cents));
    exception when others then null;
    end;
  end if;
  return true;
end;
$$;
revoke all on function catalogo_pago_marcar(text, text, uuid) from public, anon, authenticated;
grant execute on function catalogo_pago_marcar(text, text, uuid) to service_role;

create or replace function catalogo_pago_alerta(p_payment_intent text, p_tipo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_payment_intent is null or p_tipo not in ('contracargo', 'reembolso_externo') then return; end if;
  update catalogo_pagos set alerta = p_tipo, alerta_en = now(), updated_at = now() where stripe_payment_intent_id = p_payment_intent;
end;
$$;
revoke all on function catalogo_pago_alerta(text, text) from public, anon, authenticated;
grant execute on function catalogo_pago_alerta(text, text) to service_role;

-- 5) Lo que ve el cliente de sus pagos -------------------------------------------
create or replace function catalogo_mis_pagos()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('solicitud_id', p.solicitud_id, 'estado', p.estado, 'total_cents', p.total_cents,
         'base_cents', p.base_cents, 'iva_cents', p.iva_cents, 'iva_pct', p.iva_pct, 'creado', p.created_at) order by p.created_at desc), '[]'::jsonb)
    into v_out from catalogo_pagos p where p.usuario_id = auth.uid();
  return v_out;
end;
$$;
revoke all on function catalogo_mis_pagos() from public, anon;
grant execute on function catalogo_mis_pagos() to authenticated;

-- 6) El cliente no puede cancelar un pedido con el dinero retenido o cobrado ----------
create or replace function catalogo_cancelar_solicitud(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if exists (select 1 from catalogo_pagos where solicitud_id = p_id and usuario_id = auth.uid() and estado in ('retenido', 'cobrado')) then
    raise exception 'Este pedido tiene un pago retenido. Escribe a Administración para cancelarlo.';
  end if;
  update catalogo_solicitudes set estado = 'cancelada', updated_at = now()
   where id = p_id and usuario_id = auth.uid() and estado = 'enviada';
  if not found then raise exception 'No se puede cancelar esta solicitud.'; end if;
end;
$$;
revoke all on function catalogo_cancelar_solicitud(uuid) from public, anon;
grant execute on function catalogo_cancelar_solicitud(uuid) to authenticated;

-- 7) Panel (solo administración) ---------------------------------------------------
create or replace function panel_cat_pagos()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede ver los pagos.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'solicitud_id', p.solicitud_id, 'estado', p.estado, 'base_cents', p.base_cents,
         'iva_pct', p.iva_pct, 'iva_cents', p.iva_cents, 'total_cents', p.total_cents, 'retenido_en', p.retenido_en, 'cobrado_en', p.cobrado_en,
         'liberado_en', p.liberado_en, 'alerta', p.alerta, 'creado', p.created_at) order by p.created_at desc), '[]'::jsonb)
    into v_out from catalogo_pagos p;
  return v_out;
end;
$$;
revoke all on function panel_cat_pagos() from public, anon;
grant execute on function panel_cat_pagos() to authenticated;

-- La usa la función de Stripe para saber qué cobrar o liberar (no cambia nada)
create or replace function panel_cat_pago_para_decidir(p_pago_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v catalogo_pagos%rowtype;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede decidir un pago.'; end if;
  select * into v from catalogo_pagos where id = p_pago_id;
  if not found then raise exception 'El pago no existe.'; end if;
  return jsonb_build_object('payment_intent', v.stripe_payment_intent_id, 'estado', v.estado);
end;
$$;
revoke all on function panel_cat_pago_para_decidir(uuid) from public, anon;
grant execute on function panel_cat_pago_para_decidir(uuid) to authenticated;

create or replace function panel_pago_pedidos_ajustes()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare a ajustes_pagos%rowtype;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede ver estos ajustes.'; end if;
  select * into a from ajustes_pagos where id;
  return jsonb_build_object('activo', coalesce(a.pedidos_pago_activo, false), 'iva_pct', a.iva_pedidos_pct, 'plazo_min_dias', coalesce(a.plazo_min_obra_dias, 7));
end;
$$;
revoke all on function panel_pago_pedidos_ajustes() from public, anon;
grant execute on function panel_pago_pedidos_ajustes() to authenticated;

create or replace function panel_pago_pedidos_guardar(p_activo boolean, p_iva_pct numeric, p_plazo_min_dias integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede cambiar estos ajustes.'; end if;
  if p_iva_pct is not null and (p_iva_pct < 0 or p_iva_pct > 30) then raise exception 'El IVA debe estar entre 0 y 30.'; end if;
  if p_plazo_min_dias is null or p_plazo_min_dias < 1 or p_plazo_min_dias > 90 then raise exception 'El plazo mínimo debe estar entre 1 y 90 días.'; end if;
  if coalesce(p_activo, false) and p_iva_pct is null then raise exception 'Para activar el pago hay que fijar antes el porcentaje de IVA.'; end if;
  update ajustes_pagos set pedidos_pago_activo = coalesce(p_activo, false), iva_pedidos_pct = p_iva_pct,
         plazo_min_obra_dias = p_plazo_min_dias, updated_at = now() where id;
  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'catalogo_pago.ajustes', 'panel', 'catalogo_pago',
            jsonb_build_object('activo', coalesce(p_activo, false), 'iva_pct', p_iva_pct, 'plazo_min_dias', p_plazo_min_dias));
  exception when others then null;
  end;
end;
$$;
revoke all on function panel_pago_pedidos_guardar(boolean, numeric, integer) from public, anon;
grant execute on function panel_pago_pedidos_guardar(boolean, numeric, integer) to authenticated;

commit;

-- ============================================================================
-- Comprobación (solo lectura). Esperado: pago apagado, sin IVA, plazo 7, 0 pagos.
-- select pedidos_pago_activo, iva_pedidos_pct, plazo_min_obra_dias, (select count(*) from catalogo_pagos) as pagos from ajustes_pagos;
--
-- ROLLBACK (solo si no hay pagos reales):
-- drop table if exists catalogo_pagos cascade;
-- drop function if exists catalogo_pago_info(), catalogo_pago_iniciar(uuid), catalogo_pago_marcar(text, text, uuid), catalogo_pago_alerta(text, text),
--   catalogo_mis_pagos(), panel_cat_pagos(), panel_cat_pago_para_decidir(uuid), panel_pago_pedidos_ajustes(), panel_pago_pedidos_guardar(boolean, numeric, integer);
-- alter table ajustes_pagos drop column if exists pedidos_pago_activo, drop column if exists iva_pedidos_pct, drop column if exists plazo_min_obra_dias;
-- (catalogo_cancelar_solicitud: volver a la versión de la migración 0094.)
-- ============================================================================
