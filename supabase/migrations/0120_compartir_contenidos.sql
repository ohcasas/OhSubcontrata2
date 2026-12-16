-- 0120 · Compartir novedades, consejos y obras realizadas (BORRADOR: no aplicar sin autorización)
-- Ejecutar DESPUÉS de 0113. Se puede ejecutar más de una vez.
-- Qué hace
--   · Cada contenido publicado (0112) se puede compartir con un enlace público: 3bconecta.com/novedad.html?id=…
--   · Administración puede apagar el «compartir» de un contenido concreto (columna «compartible»). Al apagarlo, su enlace
--     deja de abrir la página al instante.
--   · Cuenta, por contenido y por día, cuántas veces se ha compartido y cuántas visitas ha tenido la página.
--     NO guarda IP, cookies, cuenta, dispositivo ni a quién se envía: solo dos contadores por día.
-- Qué NO hace
--   · No enseña borradores, quién creó el contenido ni imágenes sin consentimiento (regla de 0112: sin consentimiento no hay imágenes).
--   · No envía nada a ningún servicio externo. Sin borrados automáticos.
-- Para QUITAR la página pública al instante: revoke execute on function contenido_3b_publico(uuid) from anon;
begin;

alter table contenidos_3b add column if not exists compartible boolean not null default true;

create table if not exists contenidos_compartidos_dia (
  contenido_id uuid not null references contenidos_3b (id) on delete cascade,
  dia date not null default current_date,
  compartidas integer not null default 0,
  visitas integer not null default 0,
  primary key (contenido_id, dia)
);
alter table contenidos_compartidos_dia enable row level security;
revoke all on contenidos_compartidos_dia from anon, authenticated;

-- Para la página pública: un contenido concreto, solo si está publicado y se puede compartir
create or replace function contenido_3b_publico(p_id uuid)
returns table (id uuid, tipo text, titulo text, texto text, categoria text, imagenes text[], fecha date)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.tipo, c.titulo, c.texto, c.categoria, c.imagenes, c.fecha
    from contenidos_3b c
   where c.id = p_id and c.publicado and c.compartible;
$$;
revoke all on function contenido_3b_publico(uuid) from public;
grant execute on function contenido_3b_publico(uuid) to anon, authenticated;

-- La app pregunta si debe enseñar el botón «Compartir»
create or replace function contenido_es_compartible(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select c.publicado and c.compartible from contenidos_3b c where c.id = p_id), false);
$$;
revoke all on function contenido_es_compartible(uuid) from public, anon;
grant execute on function contenido_es_compartible(uuid) to authenticated;

-- Contar: «compartir» solo desde la app (con sesión); «visita» desde la página pública. Solo cuenta si se puede compartir.
create or replace function contenido_compartido_registrar(p_id uuid, p_evento text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_evento not in ('compartir', 'visita') then return; end if;
  if p_evento = 'compartir' and auth.uid() is null then return; end if;
  if not exists (select 1 from contenidos_3b c where c.id = p_id and c.publicado and c.compartible) then return; end if;
  insert into contenidos_compartidos_dia (contenido_id, dia, compartidas, visitas)
  values (p_id, current_date, case when p_evento = 'compartir' then 1 else 0 end, case when p_evento = 'visita' then 1 else 0 end)
  on conflict (contenido_id, dia) do update
    set compartidas = contenidos_compartidos_dia.compartidas + excluded.compartidas,
        visitas = contenidos_compartidos_dia.visitas + excluded.visitas;
end;
$$;
revoke all on function contenido_compartido_registrar(uuid, text) from public;
grant execute on function contenido_compartido_registrar(uuid, text) to anon, authenticated;

-- ── Panel ──
create or replace function panel_compartidos(p_dias integer default 30)
returns table (id uuid, tipo text, titulo text, publicado boolean, compartible boolean, compartidas bigint, visitas bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  if p_dias is null or p_dias not between 1 and 3650 then p_dias := 30; end if;
  return query
    select c.id, c.tipo, c.titulo, c.publicado, c.compartible,
           coalesce(sum(d.compartidas), 0)::bigint, coalesce(sum(d.visitas), 0)::bigint
      from contenidos_3b c
      left join contenidos_compartidos_dia d on d.contenido_id = c.id and d.dia > current_date - p_dias
     group by c.id
     order by coalesce(sum(d.visitas), 0) desc, c.fecha desc, c.created_at desc
     limit 200;
end;
$$;
revoke all on function panel_compartidos(integer) from public, anon;
grant execute on function panel_compartidos(integer) to authenticated;

create or replace function panel_contenido_compartible(p_id uuid, p_valor boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform panel_exigir_admin();
  update contenidos_3b set compartible = coalesce(p_valor, true) where id = p_id;
  if not found then raise exception 'El contenido no existe.'; end if;
  begin
    insert into registro_actividad (quien, accion, origen, tipo, detalle)
    values (auth.uid(), 'contenido.compartible', 'panel', 'contenidos', jsonb_build_object('contenido_id', p_id, 'compartible', coalesce(p_valor, true)));
  exception when others then null;
  end;
end;
$$;
revoke all on function panel_contenido_compartible(uuid, boolean) from public, anon;
grant execute on function panel_contenido_compartible(uuid, boolean) to authenticated;

commit;