-- 0117 · Ofertas comparables: detalles de la oferta y comparativa lado a lado (BORRADOR: no aplicar sin autorización)
-- Ejecutar DESPUÉS de 0116 (usa resena_tiene_datos_personales de 0115). Se puede ejecutar más de una vez.
-- Qué hace
--   · La subcontrata puede añadir a su oferta: plazo, fecha de inicio, qué incluye, qué no incluye, forma de pago y garantía.
--     Todo es opcional y SOLO informativo. El importe sigue siendo oferta_economica (sin IVA), como hasta ahora.
--   · Quien publicó la obra (y Administración) puede ver hasta 3 ofertas lado a lado.
-- Qué NO hace
--   · No ordena, puntúa ni recomienda: la app solo resalta el importe y el plazo más bajos, sin más.
--   · No adjudica ni rechaza nada: adjudicar y rechazar siguen siendo acciones manuales con confirmación, como hasta ahora
--     (aceptar_postulacion_propietario / rechazar_postulacion_propietario no se tocan).
--   · Las reseñas que aparecen son solo las aprobadas (0115) e informativas; no influyen en ninguna regla.
--   · No se envían avisos con importes. Sin borrados automáticos.
begin;

alter table postulaciones add column if not exists plazo_dias integer;
alter table postulaciones add column if not exists inicio_previsto date;
alter table postulaciones add column if not exists incluye text[] not null default '{}';
alter table postulaciones add column if not exists no_incluye text;
alter table postulaciones add column if not exists forma_pago text;
alter table postulaciones add column if not exists garantia_meses integer;
alter table postulaciones drop constraint if exists postulaciones_detalles_validos;
alter table postulaciones add constraint postulaciones_detalles_validos check (
  (plazo_dias is null or plazo_dias between 1 and 1500)
  and (garantia_meses is null or garantia_meses between 0 and 240)
  and cardinality(incluye) <= 10
  and (no_incluye is null or char_length(no_incluye) <= 200)
  and (forma_pago is null or char_length(forma_pago) <= 200));

-- La subcontrata guarda los detalles de SU oferta (mientras esté enviada o en revisión)
create or replace function oferta_detalles_guardar(
  p_postulacion uuid, p_plazo_dias integer, p_inicio date, p_incluye text[],
  p_no_incluye text, p_forma_pago text, p_garantia_meses integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  po postulaciones%rowtype;
  v_inc text[] := coalesce((select array_agg(btrim(x)) from unnest(coalesce(p_incluye, '{}')) x where btrim(x) <> ''), '{}');
  v_no text := nullif(btrim(coalesce(p_no_incluye, '')), '');
  v_pago text := nullif(btrim(coalesce(p_forma_pago, '')), '');
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  select * into po from postulaciones where id = p_postulacion for update;
  if not found or po.empresa_id is distinct from (select empresa_id from profiles where id = auth.uid()) then
    raise exception 'No autorizado';
  end if;
  if po.estado not in ('enviada', 'en_revision') then raise exception 'Esta oferta ya no se puede modificar.'; end if;
  if p_plazo_dias is not null and p_plazo_dias not between 1 and 1500 then raise exception 'El plazo debe estar entre 1 y 1500 días.'; end if;
  if p_garantia_meses is not null and p_garantia_meses not between 0 and 240 then raise exception 'La garantía debe estar entre 0 y 240 meses.'; end if;
  if cardinality(v_inc) > 10 or exists (select 1 from unnest(v_inc) x where char_length(x) > 60) then
    raise exception 'Máximo 10 conceptos de hasta 60 letras en «Qué incluye».';
  end if;
  if char_length(coalesce(v_no, '')) > 200 or char_length(coalesce(v_pago, '')) > 200 then
    raise exception 'Los textos admiten como máximo 200 letras.';
  end if;
  if resena_tiene_datos_personales(array_to_string(v_inc, ' ') || ' ' || coalesce(v_no, '') || ' ' || coalesce(v_pago, '')) then
    raise exception 'No escribas teléfonos, correos, DNI ni enlaces en la oferta.';
  end if;
  update postulaciones
     set plazo_dias = p_plazo_dias, inicio_previsto = p_inicio, incluye = v_inc, no_incluye = v_no,
         forma_pago = v_pago, garantia_meses = p_garantia_meses, updated_at = now()
   where id = p_postulacion;
end;
$$;
revoke all on function oferta_detalles_guardar(uuid, integer, date, text[], text, text, integer) from public, anon;
grant execute on function oferta_detalles_guardar(uuid, integer, date, text[], text, text, integer) to authenticated;

-- Comparar ofertas de una obra. p_ids = null → todas (máx. 20); con ids → entre 2 y 3.
-- La puede llamar quien publicó la obra y el personal de administración.
create or replace function ofertas_comparar(p_obra uuid, p_ids uuid[] default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_admin boolean := coalesce(auth_role()::text, '') in ('admin', 'superadmin');
  v_out jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if not v_admin and not exists (select 1 from obras o where o.id = p_obra and o.creado_por = auth.uid()) then
    raise exception 'No autorizado';
  end if;
  if p_ids is not null and (cardinality(p_ids) < 2 or cardinality(p_ids) > 3) then
    raise exception 'Elige entre 2 y 3 ofertas para compararlas.';
  end if;
  select coalesce(jsonb_agg(x order by (x ->> 'oferta')::numeric asc), '[]'::jsonb) into v_out
    from (
      select jsonb_build_object(
        'id', p.id, 'empresa_id', e.id, 'empresa', e.nombre, 'oficio', e.especialidad, 'estado', p.estado,
        'oferta', p.oferta_economica, 'plazo_dias', p.plazo_dias, 'inicio_previsto', p.inicio_previsto,
        'incluye', to_jsonb(p.incluye), 'no_incluye', p.no_incluye, 'forma_pago', p.forma_pago,
        'garantia_meses', p.garantia_meses, 'plan_pagos', p.plan_pagos,
        'homologada', e.homologado, 'obras_en_3b', e.obras_completadas,
        'resenas_total', (select count(*) from resenas r where r.empresa_id = e.id and r.estado = 'aprobada'),
        'resenas_media', (select round(avg(r.estrellas)::numeric, 1) from resenas r where r.empresa_id = e.id and r.estado = 'aprobada')
      ) as x
      from postulaciones p join empresas_subcontratistas e on e.id = p.empresa_id
      where p.obra_id = p_obra
        and p.filtro_3b in ('no_aplica', 'trasladada')
        and (p_ids is null or p.id = any (p_ids))
      limit 20
    ) q;
  return v_out;
end;
$$;
revoke all on function ofertas_comparar(uuid, uuid[]) from public, anon;
grant execute on function ofertas_comparar(uuid, uuid[]) to authenticated;

commit;