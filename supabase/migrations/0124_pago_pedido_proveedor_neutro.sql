-- ============================================================================
-- 0124 · Pago del pedido independiente del proveedor (preparación para el TPV del Banco Santander / Redsys)
-- ============================================================================
-- REQUISITO: haber ejecutado antes la 0122.
--
-- Por qué
--   Se retira Stripe de la app. El pago del pedido del catálogo pasa a poder hacerse con otro proveedor
--   (TPV virtual del Banco Santander, que funciona con Redsys), sin cambiar lo que ya hace la 0122:
--   el importe lo calcula el servidor, el dinero se RETIENE y una persona de Administración lo cobra o lo libera.
--
-- Qué hace (todo suma; NO borra ni cambia datos existentes)
--   1) ajustes_pagos.proveedor_pedidos: 'ninguno' (por defecto) o 'redsys'. Mientras sea 'ninguno', la app NO ofrece
--      pagar, aunque el interruptor pedidos_pago_activo estuviera encendido. Así, con Stripe ya retirado, nadie puede
--      iniciar un pago que no se puede completar. (La app y el panel lo respetan, y también catalogo_pago_iniciar.)
--   2) catalogo_pagos: columnas proveedor, referencia_externa (número de pedido de Redsys, único) y autorizacion.
--      Los pagos hechos con Stripe se quedan tal cual, con proveedor 'stripe', como historial.
--   3) catalogo_pago_marcar_ref(): cambia el estado de un pago a partir de la referencia del proveedor, comprobando
--      importe y moneda. Solo la pueden ejecutar las funciones de servidor (service_role).
--   4) redsys_eventos: registro de avisos recibidos (para no procesar dos veces el mismo).
--   5) panel_cat_pago_para_decidir() y panel_cat_pagos() devuelven además proveedor (y referencia e importe).
--   6) El panel no puede encender el pago si no hay proveedor configurado.
--
-- Qué NO hace
--   · No borra tablas ni columnas de Stripe (stripe_cuentas, stripe_eventos, stripe_payment_intent_id, pagos de prueba
--     y el cobro real ya hecho): quedan como historial.
--   · No activa ningún pago: pedidos_pago_activo no se toca y proveedor_pedidos nace en 'ninguno'.
--   · No guarda datos de tarjeta, no envía correos y no crea tareas programadas.
--
-- Se puede ejecutar más de una vez sin problema.
-- ============================================================================
begin;

-- 1) Proveedor elegido para los pedidos ----------------------------------------------------------
alter table ajustes_pagos add column if not exists proveedor_pedidos text not null default 'ninguno';
alter table ajustes_pagos drop constraint if exists ajustes_pagos_proveedor_pedidos_check;
alter table ajustes_pagos add constraint ajustes_pagos_proveedor_pedidos_check check (proveedor_pedidos in ('ninguno', 'redsys'));

-- 2) Datos del proveedor en cada pago ------------------------------------------------------------
alter table catalogo_pagos add column if not exists proveedor text not null default 'stripe';
alter table catalogo_pagos drop constraint if exists catalogo_pagos_proveedor_check;
alter table catalogo_pagos add constraint catalogo_pagos_proveedor_check check (proveedor in ('stripe', 'redsys'));
alter table catalogo_pagos add column if not exists referencia_externa text;
alter table catalogo_pagos add column if not exists autorizacion text;
create unique index if not exists catalogo_pagos_referencia_externa on catalogo_pagos (referencia_externa) where referencia_externa is not null;

-- Nueva alerta: el banco retiene o cobra un importe distinto del que calculó el servidor (se revisa a mano)
alter table catalogo_pagos drop constraint if exists catalogo_pagos_alerta_check;
alter table catalogo_pagos add constraint catalogo_pagos_alerta_check
  check (alerta is null or alerta in ('contracargo', 'reembolso_externo', 'importe_distinto'));

-- 3) Registro de avisos del TPV ------------------------------------------------------------------
create table if not exists redsys_eventos (
  id text primary key,
  referencia text,
  recibido_en timestamptz not null default now()
);
alter table redsys_eventos enable row level security;
revoke all on redsys_eventos from anon, authenticated;

-- 4) ¿Se ofrece el pago? Solo con proveedor configurado, IVA fijado e interruptor encendido ---------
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
    'disponible', a.proveedor_pedidos = 'redsys' and a.iva_pedidos_pct is not null and (coalesce(a.pedidos_pago_activo, false) or catalogo_es_admin()),
    'iva_pct', a.iva_pedidos_pct,
    'plazo_min_dias', coalesce(a.plazo_min_obra_dias, 7));
end;
$$;
revoke all on function catalogo_pago_info() from public, anon;
grant execute on function catalogo_pago_info() to authenticated;

-- 5) Empezar a pagar: igual que en la 0122, más la comprobación del proveedor ------------------------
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
  if a.proveedor_pedidos <> 'redsys' or a.iva_pedidos_pct is null or not (coalesce(a.pedidos_pago_activo, false) or catalogo_es_admin()) then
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
           estado = 'iniciado', proveedor = 'redsys', updated_at = now() where id = v_p.id;
    v_id := v_p.id;
  else
    insert into catalogo_pagos (solicitud_id, usuario_id, base_cents, iva_pct, iva_cents, total_cents, proveedor)
    values (s.id, v_uid, v_base, a.iva_pedidos_pct, v_iva, v_total, 'redsys') returning id into v_id;
  end if;
  return jsonb_build_object('pago_id', v_id, 'solicitud_id', s.id, 'base_cents', v_base, 'iva_pct', a.iva_pedidos_pct,
                            'iva_cents', v_iva, 'total_cents', v_total, 'moneda', 'eur');
end;
$$;
revoke all on function catalogo_pago_iniciar(uuid) from public, anon;
grant execute on function catalogo_pago_iniciar(uuid) to authenticated;

-- 6) Cambiar el estado de un pago a partir de la referencia del proveedor (solo funciones de servidor) ---
--    Comprueba que el importe y la moneda coinciden con lo que calculó el servidor. Si no coinciden, no cambia nada.
create or replace function catalogo_pago_marcar_ref(
  p_referencia text, p_estado text, p_importe_cents bigint, p_autorizacion text default null, p_admin uuid default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v catalogo_pagos%rowtype;
begin
  if p_estado not in ('retenido', 'cobrado', 'liberado', 'fallido') then raise exception 'Estado no válido.'; end if;
  select * into v from catalogo_pagos where referencia_externa = p_referencia and proveedor = 'redsys' for update;
  if not found then return false; end if;
  if v.estado = p_estado then return true; end if;
  if p_estado in ('retenido', 'cobrado') and p_importe_cents is distinct from v.total_cents then
    -- No se da por retenido ni cobrado, pero se deja constancia para que Administración lo revise a mano
    update catalogo_pagos set alerta = 'importe_distinto', alerta_en = now(), updated_at = now() where id = v.id;
    return false;
  end if;
  -- Mismas transiciones que catalogo_pago_marcar (un cobro o una liberación ya hechos no se deshacen)
  if p_estado = 'retenido' and v.estado not in ('iniciado', 'fallido') then return false; end if;
  if p_estado = 'cobrado' and v.estado not in ('iniciado', 'fallido', 'retenido') then return false; end if;
  if p_estado = 'liberado' and v.estado not in ('iniciado', 'fallido', 'retenido') then return false; end if;
  if p_estado = 'fallido' and v.estado <> 'iniciado' then return false; end if;
  update catalogo_pagos set estado = p_estado,
         autorizacion = coalesce(p_autorizacion, autorizacion),
         retenido_en = case when p_estado = 'retenido' then now() else retenido_en end,
         cobrado_en = case when p_estado = 'cobrado' then now() else cobrado_en end,
         liberado_en = case when p_estado = 'liberado' then now() else liberado_en end,
         decidido_por = coalesce(p_admin, decidido_por),
         updated_at = now()
   where id = v.id;
  if p_estado in ('retenido', 'cobrado', 'liberado') then
    begin
      insert into registro_actividad (quien, accion, origen, tipo, detalle)
      values (p_admin, 'catalogo_pago.' || p_estado, case when p_admin is null then 'redsys' else 'panel' end, 'catalogo_pago',
              jsonb_build_object('pago_id', v.id, 'solicitud_id', v.solicitud_id, 'total_cents', v.total_cents));
    exception when others then null;
    end;
  end if;
  return true;
end;
$$;
revoke all on function catalogo_pago_marcar_ref(text, text, bigint, text, uuid) from public, anon, authenticated;
grant execute on function catalogo_pago_marcar_ref(text, text, bigint, text, uuid) to service_role;

-- 7) Guardar la referencia del pedido en el TPV (solo funciones de servidor) -----------------------------
create or replace function catalogo_pago_poner_referencia(p_pago_id uuid, p_referencia text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_referencia is null or p_referencia !~ '^[0-9]{4}[0-9A-Za-z]{0,8}$' then raise exception 'Referencia no válida.'; end if;
  update catalogo_pagos set referencia_externa = p_referencia, proveedor = 'redsys', updated_at = now()
   where id = p_pago_id and estado in ('iniciado', 'fallido');
  if not found then raise exception 'El pago no admite una referencia nueva.'; end if;
end;
$$;
revoke all on function catalogo_pago_poner_referencia(uuid, text) from public, anon, authenticated;
grant execute on function catalogo_pago_poner_referencia(uuid, text) to service_role;

-- 8) Panel: datos para decidir un pago (ahora con proveedor, referencia e importe) -----------------------------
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
  return jsonb_build_object('payment_intent', v.stripe_payment_intent_id, 'estado', v.estado, 'proveedor', v.proveedor,
                            'referencia', v.referencia_externa, 'total_cents', v.total_cents);
end;
$$;
revoke all on function panel_cat_pago_para_decidir(uuid) from public, anon;
grant execute on function panel_cat_pago_para_decidir(uuid) to authenticated;

-- 8b) Panel: lista de pagos (ahora con el proveedor, para distinguir los antiguos de Stripe) -----------------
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
         'liberado_en', p.liberado_en, 'alerta', p.alerta, 'proveedor', p.proveedor, 'creado', p.created_at) order by p.created_at desc), '[]'::jsonb)
    into v_out from catalogo_pagos p;
  return v_out;
end;
$$;
revoke all on function panel_cat_pagos() from public, anon;
grant execute on function panel_cat_pagos() to authenticated;

-- 9) Panel: ajustes (con proveedor) ------------------------------------------------------------------------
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
  return jsonb_build_object('activo', coalesce(a.pedidos_pago_activo, false), 'iva_pct', a.iva_pedidos_pct,
                            'plazo_min_dias', coalesce(a.plazo_min_obra_dias, 7), 'proveedor', a.proveedor_pedidos);
end;
$$;
revoke all on function panel_pago_pedidos_ajustes() from public, anon;
grant execute on function panel_pago_pedidos_ajustes() to authenticated;

-- Misma firma que la 0122 (el panel no cambia de llamada) y el proveedor se elige con otra función.
create or replace function panel_pago_pedidos_guardar(p_activo boolean, p_iva_pct numeric, p_plazo_min_dias integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_prov text;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede cambiar estos ajustes.'; end if;
  if p_iva_pct is not null and (p_iva_pct < 0 or p_iva_pct > 30) then raise exception 'El IVA debe estar entre 0 y 30.'; end if;
  if p_plazo_min_dias is null or p_plazo_min_dias < 1 or p_plazo_min_dias > 90 then raise exception 'El plazo mínimo debe estar entre 1 y 90 días.'; end if;
  if coalesce(p_activo, false) and p_iva_pct is null then raise exception 'Para activar el pago hay que fijar antes el porcentaje de IVA.'; end if;
  select proveedor_pedidos into v_prov from ajustes_pagos where id;
  if coalesce(p_activo, false) and v_prov <> 'redsys' then
    raise exception 'Para activar el pago hay que configurar antes el TPV del banco (proveedor).';
  end if;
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

-- Elegir el proveedor del TPV: solo se puede dejar en 'redsys' desde aquí, y lo hace una persona de Administración.
-- Quien lo cambie debe tener ya en Supabase los secretos del banco (ver docs/pagos/PREPARACION_TPV_SANTANDER.md).
create or replace function panel_pago_pedidos_proveedor(p_proveedor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede cambiar el proveedor.'; end if;
  if p_proveedor not in ('ninguno', 'redsys') then raise exception 'Proveedor no válido.'; end if;
  update ajustes_pagos set proveedor_pedidos = p_proveedor,
         pedidos_pago_activo = case when p_proveedor = 'ninguno' then false else pedidos_pago_activo end,
         updated_at = now() where id;
  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'catalogo_pago.proveedor', 'panel', 'catalogo_pago', jsonb_build_object('proveedor', p_proveedor));
  exception when others then null;
  end;
end;
$$;
revoke all on function panel_pago_pedidos_proveedor(text) from public, anon;
grant execute on function panel_pago_pedidos_proveedor(text) to authenticated;

commit;

-- ============================================================================
-- Comprobación (solo lectura). Esperado: proveedor 'ninguno', pago apagado o sin efecto.
-- select proveedor_pedidos, pedidos_pago_activo, iva_pedidos_pct from ajustes_pagos;
-- select proveedor, estado, count(*) from catalogo_pagos group by 1, 2;   -- los de Stripe, como historial
--
-- ROLLBACK (solo si no hay pagos con Redsys):
-- drop function if exists catalogo_pago_marcar_ref(text, text, bigint, text, uuid), catalogo_pago_poner_referencia(uuid, text), panel_pago_pedidos_proveedor(text);
-- drop table if exists redsys_eventos;
-- alter table catalogo_pagos drop column if exists proveedor, drop column if exists referencia_externa, drop column if exists autorizacion;
-- alter table ajustes_pagos drop column if exists proveedor_pedidos;
-- (y volver a ejecutar las funciones catalogo_pago_info, catalogo_pago_iniciar, panel_cat_pago_para_decidir, panel_cat_pagos, panel_pago_pedidos_ajustes y
--  panel_pago_pedidos_guardar de la 0122.)
-- ============================================================================