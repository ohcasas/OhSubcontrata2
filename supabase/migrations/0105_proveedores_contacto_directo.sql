-- 0105 · Contacto directo cliente <-> proveedor (llamar, correo y mensaje dentro de la app).
-- Ejecutar DESPUÉS de 0104. No enciende nada: el catálogo sigue apagado (ajustes_catalogo.activo).
-- Qué hace:
--   * Administración puede VINCULAR a un proveedor con su cuenta en la app (por el correo de su cuenta, que debe estar
--     verificada). Es opcional: sin cuenta vinculada el cliente solo puede llamar o escribir un correo (si se muestran
--     sus datos de contacto).
--   * Con cuenta vinculada, el cliente escribe al proveedor por el chat privado que ya existe (chat_abrir / chat_enviar:
--     cuentas verificadas y bloqueos). El mensaje ya no pasa por Administración; la función catalogo_proveedor_escribir
--     de la 0104 se queda sin usar por la app.
--   * Solo se puede escribir a proveedores publicados y con consentimiento. El cliente acepta en la app que el proveedor
--     vea su nombre y su mensaje. Nunca se envían precios al proveedor. No se envía ningún correo automático.
begin;

alter table catalogo_proveedores add column if not exists usuario_id uuid references auth.users (id) on delete set null;

-- Panel: lista completa (ahora con la cuenta vinculada)
create or replace function panel_prov_listar()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede ver los proveedores.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'nombre', p.nombre, 'categoria', p.categoria_codigo, 'categoria_nombre', c.nombre, 'zona', p.zona,
      'descripcion', p.descripcion, 'telefono', p.telefono, 'email', p.email, 'web', p.web,
      'consentimiento', p.consentimiento, 'consentimiento_en', p.consentimiento_en, 'mostrar_contacto', p.mostrar_contacto,
      'publicado', p.publicado, 'orden', p.orden,
      'usuario_id', p.usuario_id, 'cuenta_nombre', pf.nombre_completo, 'cuenta_email', u.email,
      'cuenta_verificada', (pf.estado_cuenta = 'verificada'),
      'mensajes_nuevos', (select count(*) from catalogo_proveedor_mensajes m where m.proveedor_id = p.id and m.estado = 'nuevo'))
    order by p.orden, p.nombre), '[]'::jsonb) into v_out
  from catalogo_proveedores p
  left join catalogo_categorias c on c.codigo = p.categoria_codigo
  left join profiles pf on pf.id = p.usuario_id
  left join auth.users u on u.id = p.usuario_id;
  return v_out;
end;
$$;
revoke all on function panel_prov_listar() from public, anon;
grant execute on function panel_prov_listar() to authenticated;

-- Panel: vincular (o quitar) la cuenta de la app de un proveedor, por el correo de su cuenta
create or replace function panel_prov_vincular_cuenta(p_id uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid; v_nombre text; v_estado text; v_mail text := lower(btrim(coalesce(p_email, '')));
begin
  if not catalogo_es_admin() then raise exception 'Solo el personal de administración puede vincular cuentas.'; end if;
  if not exists (select 1 from catalogo_proveedores where id = p_id) then raise exception 'El proveedor no existe.'; end if;
  if v_mail = '' then
    update catalogo_proveedores set usuario_id = null, updated_at = now() where id = p_id;
    return null;
  end if;
  select u.id into v_uid from auth.users u where lower(u.email) = v_mail;
  if v_uid is null then raise exception 'No hay ninguna cuenta con ese correo.'; end if;
  select nombre_completo, estado_cuenta into v_nombre, v_estado from profiles where id = v_uid;
  if not found then raise exception 'Esa cuenta no tiene perfil en la app.'; end if;
  if v_estado <> 'verificada' then raise exception 'La cuenta todavía no está verificada: no podría recibir mensajes.'; end if;
  update catalogo_proveedores set usuario_id = v_uid, updated_at = now() where id = p_id;
  return v_nombre;
end;
$$;
revoke all on function panel_prov_vincular_cuenta(uuid, text) from public, anon;
grant execute on function panel_prov_vincular_cuenta(uuid, text) to authenticated;

-- App: lista pública. «chat» = el proveedor tiene cuenta verificada vinculada (no se enseña la cuenta)
create or replace function catalogo_proveedores_listar(p_categoria text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_out jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if not catalogo_activo() then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'nombre', p.nombre, 'categoria', p.categoria_codigo, 'categoria_nombre', c.nombre,
      'zona', p.zona, 'descripcion', p.descripcion,
      'telefono', case when p.mostrar_contacto then p.telefono end,
      'email', case when p.mostrar_contacto then p.email end,
      'web', case when p.mostrar_contacto then p.web end,
      'chat', (p.usuario_id is not null and p.usuario_id <> auth.uid()
               and exists (select 1 from profiles pf where pf.id = p.usuario_id and pf.estado_cuenta = 'verificada')))
    order by p.orden, p.nombre), '[]'::jsonb) into v_out
  from catalogo_proveedores p left join catalogo_categorias c on c.codigo = p.categoria_codigo
  where p.publicado and p.consentimiento and (p_categoria is null or p.categoria_codigo = p_categoria);
  return v_out;
end;
$$;
revoke all on function catalogo_proveedores_listar(text) from public, anon;
grant execute on function catalogo_proveedores_listar(text) to authenticated;

-- App: cuenta del proveedor para abrir el chat (solo publicado, con consentimiento y con cuenta verificada vinculada)
create or replace function catalogo_proveedor_chat(p_proveedor uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid(); v_cuenta uuid;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  perform exigir_cuenta_activa();
  if not catalogo_activo() then raise exception 'El catálogo todavía no está disponible.'; end if;
  select p.usuario_id into v_cuenta
    from catalogo_proveedores p join profiles pf on pf.id = p.usuario_id and pf.estado_cuenta = 'verificada'
   where p.id = p_proveedor and p.publicado and p.consentimiento and p.usuario_id <> v_uid;
  if v_cuenta is null then raise exception 'Este proveedor no recibe mensajes dentro de la app.'; end if;
  return v_cuenta;
end;
$$;
revoke all on function catalogo_proveedor_chat(uuid) from public, anon;
grant execute on function catalogo_proveedor_chat(uuid) to authenticated;

commit;