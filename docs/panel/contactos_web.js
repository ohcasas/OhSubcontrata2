// Panel de 3B · «Contactos web»: lo que la gente escribe en el formulario público (3bconecta.com/contacto.html).
// Se carga con <script src="contactos_web.js"></script> y usa las utilidades del panel (rpc, esc, aviso, fechaHora, $).
// Requiere la migración 0131. Solo administradores. Aquí SÍ se ven correo y teléfono, porque hay que contestar a la persona:
// trátalos solo para responder a la consulta y bórralos cuando ya no hagan falta (no hay borrado automático).
const CW_ESTADOS = { nuevo: 'Nuevo', atendido: 'Atendido', descartado: 'Descartado' };

async function vistaContactosWeb(v) {
  const params = new URLSearchParams((location.hash.split('?')[1]) || '');
  let filtro = params.get('e');
  if (!['nuevo', 'atendido', 'descartado', 'todos'].includes(filtro || '')) filtro = 'nuevo';
  const lista = await rpc('panel_contactos_web', { p_estado: filtro === 'todos' ? null : filtro });
  const hoy = (await rpc('panel_contactos_web', { p_estado: 'nuevo' })).length;

  v.innerHTML = `
    <div class="cab"><div><h1>Contactos web</h1>
      <p class="suave">Personas que han escrito desde el formulario de la web. Respóndeles por correo o teléfono y márcalos como atendidos. No se crean obras ni peticiones solas: tú decides qué hacer con cada uno.</p></div></div>
    <div class="herramientas">
      <select id="cw-filtro" aria-label="Filtrar por estado" style="width:auto">
        <option value="nuevo">Nuevos (${hoy})</option><option value="atendido">Atendidos</option><option value="descartado">Descartados</option><option value="todos">Todos</option>
      </select>
    </div>
    ${lista.length === 0 ? '<div class="panel"><p class="suave" style="padding:16px">No hay contactos en este estado.</p></div>' : `
    <div class="tabla-caja"><table class="t"><thead><tr><th>Fecha</th><th>Persona</th><th>Contacto</th><th>Interés y mensaje</th><th>Estado</th><th></th></tr></thead><tbody>
      ${lista.map((c) => `<tr>
        <td>${esc(fechaHora(c.created_at))}</td>
        <td><b>${esc(c.nombre)}</b>${c.empresa ? `<br><span class="suave">${esc(c.empresa)}</span>` : ''}</td>
        <td><a href="mailto:${esc(c.email)}">${esc(c.email)}</a>${c.telefono ? `<br><a href="tel:${esc(c.telefono)}">${esc(c.telefono)}</a>` : ''}</td>
        <td>${c.servicio ? `<b>${esc(c.servicio)}</b>` : ''}${c.mensaje ? `<br><span style="white-space:pre-wrap">${esc(c.mensaje)}</span>` : ''}${c.nota_admin ? `<br><span class="suave">Nota: ${esc(c.nota_admin)}</span>` : ''}</td>
        <td>${esc(CW_ESTADOS[c.estado] || c.estado)}</td>
        <td style="white-space:nowrap">
          ${c.estado !== 'atendido' ? `<button class="btn peq" data-cw="atendido" data-id="${esc(c.id)}">Atendido</button>` : ''}
          ${c.estado !== 'descartado' ? `<button class="btn peq" data-cw="descartado" data-id="${esc(c.id)}">Descartar</button>` : ''}
          ${c.estado !== 'nuevo' ? `<button class="btn peq" data-cw="nuevo" data-id="${esc(c.id)}">Volver a nuevo</button>` : ''}
          <button class="btn peq mal" data-cw-borrar data-id="${esc(c.id)}">Borrar</button>
        </td></tr>`).join('')}
    </tbody></table></div>`}`;

  const f = $('#cw-filtro'); f.value = filtro;
  f.onchange = () => { location.hash = '#/contactos-web?e=' + f.value; };
  v.querySelectorAll('[data-cw]').forEach((b) => {
    b.onclick = async () => {
      const estado = b.dataset.cw;
      let nota = null;
      if (estado !== 'nuevo') { nota = prompt('Nota para este contacto (opcional, por ejemplo «llamada hecha»):', ''); if (nota === null) return; }
      try { await rpc('panel_contacto_web_actualizar', { p_id: b.dataset.id, p_estado: estado, p_nota: nota }); await vistaContactosWeb(v); }
      catch (e) { aviso('No se ha podido actualizar el contacto.', true); }
    };
  });
  v.querySelectorAll('[data-cw-borrar]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('¿Borrar este contacto para siempre? Se eliminan su nombre, correo, teléfono y mensaje.')) return;
      try { await rpc('panel_contacto_web_borrar', { p_id: b.dataset.id }); await vistaContactosWeb(v); }
      catch (e) { aviso('No se ha podido borrar el contacto.', true); }
    };
  });
}
