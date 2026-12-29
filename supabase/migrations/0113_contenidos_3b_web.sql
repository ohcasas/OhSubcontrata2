-- 0113 · Novedades de 3B Conecta visibles en la web pública (3bconecta.com)
-- Función de SOLO LECTURA que devuelve lo que ya está «publicado» en la app (obras, consejos y novedades).
-- Decisión de Ainhoa: la web muestra todo lo publicado en la app (no depende de «publicar_en_web»).
-- Qué NO sale nunca: borradores, quién lo creó, permisos de imagen, teléfonos, correos ni datos de usuarios.
-- Las imágenes solo existen si el equipo confirmó el permiso al guardarlas (regla ya vigente desde 0112).
-- Para DESACTIVAR la web en cualquier momento, ejecuta la línea «revoke» del final (comentada).
-- No toca datos existentes. Se puede ejecutar más de una vez.
begin;

create or replace function contenidos_3b_web(p_tipo text default null, p_limite integer default 12)
returns table (id uuid, tipo text, titulo text, texto text, categoria text, imagenes text[], fecha date)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.tipo, c.titulo, c.texto, c.categoria, c.imagenes, c.fecha
    from contenidos_3b c
   where c.publicado
     and (p_tipo is null or (p_tipo in ('obra', 'consejo', 'novedad') and c.tipo = p_tipo))
   order by c.fecha desc, c.created_at desc
   limit greatest(1, least(coalesce(p_limite, 12), 30));
$$;

revoke all on function contenidos_3b_web(text, integer) from public;
grant execute on function contenidos_3b_web(text, integer) to anon, authenticated;

commit;

-- Para quitar la web (corta el acceso público al instante; la app sigue igual):
-- revoke execute on function contenidos_3b_web(text, integer) from anon;