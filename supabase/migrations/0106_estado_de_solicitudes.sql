-- 0106 · Estado de las solicitudes del catálogo para el cliente + gestión en el panel.
-- Ejecutar DESPUÉS de 0105. No enciende nada ni envía correos: el aviso al cliente es lo que ve dentro de la app.
-- Qué hace:
--   * El cliente ve sus solicitudes (Recibida / En revisión / Publicada / No publicada / Cancelada), el precio final y el
--     mensaje de Administración, solo las suyas.
--   * Administración cambia el estado a mano, escribe un mensaje y fija el precio final. Nada se decide por puntuaciones.
--   * El precio final es un dato que escribe una persona: no se calcula. El cambio queda en el historial de la 0070.
begin;

alter table catalogo_solicitudes add column if not exists precio_final numeric(14,2) check (precio_final is null or (precio_final >= 0 and precio_final <= 100000000));
alter table catalogo_solicitudes add column if not exists mensaje_cliente text check (mensaje_cliente is null or length(mensaje_cliente) <= 600);
alter table catalogo_solicitudes add column if not exists respondida_en timestamptz;
alter table catalogo_solicitudes add column if not exists vista_en timestamptz;

-- Cliente: sus solicitudes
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
      'descripcion', s.descripcion, 'creada', s.created_at,
      'precio_final', s.precio_final, 'mensaje', s.mensaje_cliente, 'respondida', s.respondida_en,
      'nueva_respuesta', (s.respondida_en is not null and (s.vista_en is null or s.vista_en < s.respondida_en)),
      'lineas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', l.nombre, 'cantidad', l.cantidad, 'unidad', l.unidad) order by l.nombre), '[]'::jsonb)
                   from catalogo_solicitud_lineas l where l.solicitud_id = s.id))
    order by s.created_at desc), '[]'::jsonb) into v_out
  from catalogo_solicitudes s where s.usuario_id = auth.uid();
  return v_out;
end;
$$;
revoke all on function catalogo_mis_solicitudes() from public, anon;
grant execute on function catalogo_mis_solicitudes() to authenticated;

-- Cliente: marca la respuesta como leída
create or replace function catalogo_solicitud_vista(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  update catalogo_solicitudes set vista_en = now() where id = p_id and usuario_id = auth.uid();
end;
$$;
revoke all on function catalogo_solicitud_vista(uuid) from public, anon;
grant execute on function catalogo_solicitud_vista(uuid) to authenticated;

-- Panel: lista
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
      'parcial', s.parcial, 'descripcion', s.descripcion, 'tipo_trabajo', s.tipo_trabajo, 'superficie', s.superficie_m2, 'plazo', s.plazo,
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
revoke all on function panel_sol_listar() from public, anon;
grant execute on function panel_sol_listar() to authenticated;

-- Panel: gestionar (estado, precio final, mensaje al cliente, nota interna)
create or replace function panel_sol_gestionar(p_id uuid, p_estado text, p_precio_final numeric default null, p_mensaje text default null, p_notas text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_msg text := nullif(btrim(coalesce(p_mensaje, '')), ''); v_ant record;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede gestionar solicitudes.'; end if;
  if p_estado not in ('enviada', 'en_revision', 'publicada_como_obra', 'descartada') then raise exception 'Estado no válido.'; end if;
  select estado, precio_final, mensaje_cliente into v_ant from catalogo_solicitudes where id = p_id for update;
  if not found then raise exception 'La solicitud no existe.'; end if;
  if v_ant.estado = 'cancelada' then raise exception 'El cliente canceló esta solicitud.'; end if;
  if p_estado = 'descartada' and v_msg is null then raise exception 'Escribe un mensaje al cliente explicando por qué no se publica.'; end if;
  update catalogo_solicitudes set estado = p_estado, precio_final = p_precio_final, mensaje_cliente = v_msg,
         notas_admin = nullif(btrim(coalesce(p_notas, '')), ''), revisada_por = auth.uid(), revisada_en = now(),
         respondida_en = case when v_msg is distinct from v_ant.mensaje_cliente or p_estado <> v_ant.estado
                                or p_precio_final is distinct from v_ant.precio_final then now() else respondida_en end,
         updated_at = now()
   where id = p_id;
end;
$$;
revoke all on function panel_sol_gestionar(uuid, text, numeric, text, text) from public, anon;
grant execute on function panel_sol_gestionar(uuid, text, numeric, text, text) to authenticated;

commit;