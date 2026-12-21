-- 0123: los particulares entran sin esperar a que 3B verifique su cuenta
--
-- Qué cambia
--   1) Una cuenta nueva de particular nace 'verificada' (antes 'pendiente'). Siguen registrándose con correo y
--      contraseña y siguen confirmando el correo (eso es un ajuste de Supabase Auth y no se toca aquí).
--      Queda una línea en cuenta_historial con el motivo, para saber que fue automática y no una decisión de 3B.
--   2) Las cuentas de particulares que HOY están 'pendiente' pasan a 'verificada'. Las 'suspendida' no se tocan, y
--      tampoco ninguna cuenta de otros perfiles (empresas, técnicos...): esas siguen verificándose a mano.
--   3) Seguridad. Hasta ahora, la verificación manual era la única barrera de tres lecturas que solo miraban
--      "cuenta activa", sin mirar el rol: licitaciones de empresas, Tablón y Directorio (con teléfonos y correos de
--      empresas). Si cualquiera se puede verificar solo, esas lecturas quedarían abiertas a cualquiera con un correo.
--      Se cierran aquí, en la base de datos, y no solo en la pantalla:
--        - obras: un particular solo ve las SUYAS (las que creó). Para los demás roles no cambia nada.
--        - publicaciones_tablon y fichas_directorio: un particular no las lee. Para los demás roles no cambia nada.
--   Lo que NO cambia: las peticiones a medida de los particulares siguen entrando "en_revision" y las revisa 3B antes
--   de publicarlas; los pedidos del catálogo y sus pagos siguen igual.
--
-- Ejecutar DESPUÉS de la 0122. Se puede ejecutar más de una vez sin problema.

-- ---------------------------------------------------------------------------
-- 1) Alta de particulares: cuenta activa desde el primer momento
-- ---------------------------------------------------------------------------
create or replace function handle_new_particular()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nombre text;
  v_telefono text;
  v_id uuid;
begin
  if new.raw_user_meta_data ->> 'rol_solicitado' is distinct from 'particular' then
    return new;
  end if;

  v_nombre := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'nombre_completo', '')), '');
  v_telefono := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'telefono', '')), '');

  insert into profiles (id, role, nombre_completo, telefono, email, estado_cuenta, estado_cuenta_actualizado_en)
  values (new.id, 'particular', coalesce(v_nombre, new.email), v_telefono, new.email, 'verificada', now())
  on conflict (id) do nothing
  returning id into v_id;

  if v_id is not null then
    insert into cuenta_historial (profile_id, estado_anterior, estado_nuevo, motivo, hecho_por)
    values (v_id, null, 'verificada', 'Alta automática de particular (sin verificación manual)', null);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_handle_new_particular on auth.users;
create trigger trg_handle_new_particular
  after insert on auth.users
  for each row execute function handle_new_particular();

revoke all on function handle_new_particular() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2) Particulares que hoy esperan verificación: pasan a verificada (y queda constancia)
-- ---------------------------------------------------------------------------
with activados as (
  update profiles
     set estado_cuenta = 'verificada',
         estado_cuenta_motivo = null,
         estado_cuenta_actualizado_en = now()
   where role::text = 'particular'
     and estado_cuenta = 'pendiente'
  returning id
)
insert into cuenta_historial (profile_id, estado_anterior, estado_nuevo, motivo, hecho_por)
select id, 'pendiente', 'verificada', 'Activación automática de particulares (se quita la verificación manual)', null
  from activados;

-- ---------------------------------------------------------------------------
-- 3) Lecturas que un particular no debe tener
-- ---------------------------------------------------------------------------
-- 3a) Licitaciones (obras). Igual que en la 0043, con una condición nueva: un particular solo ve lo que creó él.
drop policy if exists obras_select_authenticated on obras;
create policy obras_select_authenticated on obras
  for select using (
    (select cuenta_activa())
    and (
      creado_por = auth.uid()
      or exists (
        select 1 from visitas_tecnicas v
        where v.obra_id = obras.id and v.tecnico_id = auth.uid() and v.estado in ('asignada', 'agendada', 'realizada')
      )
      or (
        coalesce(auth_role()::text, '') <> 'particular'
        and estado not in ('en_revision', 'pendiente_info', 'rechazada')
        and (
          estado <> 'abierta'
          or creado_por is null
          or cuenta_verificada(creado_por)
          or exists (select 1 from postulaciones p where p.obra_id = obras.id and p.empresa_id = auth_empresa_id())
        )
      )
    )
  );

-- 3b) Tablón (tiene teléfonos y correos de contacto de empresas)
drop policy if exists publicaciones_tablon_select on publicaciones_tablon;
create policy publicaciones_tablon_select on publicaciones_tablon
  for select using (
    (select cuenta_activa())
    and cuenta_verificada(autor_id)
    and coalesce(auth_role()::text, '') <> 'particular'
  );

-- 3c) Directorio de empresas y profesionales
drop policy if exists fichas_directorio_select on fichas_directorio;
create policy fichas_directorio_select on fichas_directorio
  for select using (
    (select cuenta_activa())
    and cuenta_verificada(profile_id)
    and coalesce(auth_role()::text, '') <> 'particular'
  );