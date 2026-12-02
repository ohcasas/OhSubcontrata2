// Perfiles públicos de empresas y profesionales: revisión. Requiere la migración 0116.
//  · Nada se hace público hasta que una persona de Administración lo aprueba.
//  · Si el texto lleva un teléfono, correo, DNI o enlace (aviso_datos), no se puede aprobar: hay que pedir un cambio o rechazarlo.
//  · Solo se publican perfiles de cuentas verificadas.
//  · La web pública (3bconecta.com) está apagada por defecto; solo un superadmin puede encenderla, y solo después de la validación legal.
// Se carga después del script principal: <script src="panel-perfiles.js"></script>
(function () {
  const ESTADOS = { pendiente: ['aviso', 'Pendiente'], publicado: ['ok', 'Publicado'], cambios: ['azul', 'Cambios pedidos'], rechazado: ['mal', 'Rechazado'], borrador: ['', 'Borrador'] };
  let lista = [];
  let filtro = 'pendiente';
  let webActiva = false;

  const fecha = (f) => { const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleDateString('es-ES'); };

  window.vistaPerfiles = async function (v) {
    v.innerHTML = `<div class="cab"><div><h1>Perfiles públicos</h1><p class="suave">Nada del perfil se hace público hasta que lo apruebas. Solo se publican las cuentas verificadas.</p></div></div>
      <div class="herramientas"><select id="pf-filtro" aria-label="Estado"></select><span id="pf-web" style="margin-left:auto"></span></div>
      <div class="panel" id="pf-lista"></div>`;
    try {
      lista = (await rpc('panel_perfiles_listar')) || [];
      webActiva = !!(await rpc('panel_perfiles_web'));
    } catch (e) {
      $('#pf-lista').innerHTML = `<div class="vacio">No se han podido cargar los perfiles. ¿Has ejecutado la migración 0116? (${esc(mensajeError(e))})</div>`; return;
    }
    window.__perfiles = lista;
    const cuenta = (k) => lista.filter((r) => r.estado === k).length;
    $('#pf-filtro').innerHTML = `<option value="">Todos (${lista.length})</option>` + Object.entries(ESTADOS).filter(([k]) => k !== 'borrador').map(([k, t]) => `<option value="${k}">${esc(t[1])} (${cuenta(k)})</option>`).join('');
    $('#pf-filtro').value = filtro;
    $('#pf-filtro').addEventListener('input', () => { filtro = $('#pf-filtro').value; pintar(); });
    pintarWeb();
    pintar();
  };

  function pintarWeb() {
    $('#pf-web').innerHTML = `${marca(webActiva ? ['ok', 'Web pública encendida'] : ['', 'Web pública apagada'])} <button class="btn peq" data-act="pf-web">${webActiva ? 'Apagar web' : 'Encender web'}</button>`;
  }

  function pintar() {
    const filas = lista.filter((r) => !filtro || r.estado === filtro);
    $('#pf-lista').innerHTML = htmlTabla('perfiles', [
      { t: 'Fecha', f: (r) => fecha(r.actualizado), s: (r) => r.actualizado },
      { t: 'Estado', f: (r) => marca(ESTADOS[r.estado] || ['', r.estado]) + (r.aviso_datos ? ' ' + marca(['mal', 'Datos personales']) : '') + (!r.verificada ? ' ' + marca(['aviso', 'Cuenta sin verificar']) : '') },
      { t: 'Empresa', f: (r) => `<b>${esc(r.empresa || '')}</b><span class="sub">${esc(r.nombre_propuesto || '')}</span>`, s: (r) => String(r.empresa || '').toLowerCase() },
      { t: 'Zona', f: (r) => esc(r.zona_propuesta || '—') },
      { t: 'En web', f: (r) => (r.en_web ? 'Sí' : 'No') },
      { t: '', cls: 'acc', f: (r) => `<button class="btn peq" data-act="pf-ver" data-id="${esc(r.empresa_id)}">${r.estado === 'pendiente' ? 'Revisar' : 'Ver'}</button>` },
    ], filas, lista.length ? 'No hay perfiles con este estado.' : 'Todavía no hay perfiles. Aparecerán aquí cuando una empresa envíe el suyo a revisión.');
  }

  function ventana(r, accion) {
    const pide = accion === 'cambios' || accion === 'rechazar';
    abrirVentana(`<h2>${accion === 'cambios' ? 'Pedir un cambio' : accion === 'rechazar' ? 'Rechazar perfil' : 'Aprobar perfil'}</h2>
      <p class="suave">${accion === 'aprobar' ? 'Se publicará el texto propuesto y se avisará a la empresa.' : 'Se avisará a la empresa con este mensaje. No incluyas datos de nadie.'}</p>
      ${pide ? '<label class="campo" for="pf-motivo">Mensaje para la empresa (mínimo 5 letras)</label><textarea id="pf-motivo" maxlength="300"></textarea>' : ''}
      ${pieVentana(accion === 'aprobar' ? 'Aprobar y publicar' : accion === 'cambios' ? 'Pedir cambio' : 'Rechazar', accion === 'aprobar' ? 'primario' : 'mal')}`);
    $('[data-cerrar]').onclick = cerrarVentana;
    $('#v-ok').onclick = async () => {
      const motivo = pide ? $('#pf-motivo').value.trim() : null;
      if (pide && motivo.length < 5) return errorVentana('Escribe un mensaje de al menos 5 letras.');
      $('#v-ok').disabled = true;
      try {
        await rpc('panel_perfil_moderar', { p_empresa: r.empresa_id, p_accion: accion, p_motivo: motivo });
        cerrarVentana(); aviso(accion === 'aprobar' ? 'Perfil publicado.' : accion === 'cambios' ? 'Cambio solicitado.' : 'Perfil rechazado.'); enrutar();
      } catch (err) { $('#v-ok').disabled = false; errorVentana(err); }
    };
  }

  function detalle(r) {
    const puede = r.estado === 'pendiente';
    abrirVentana(`<h2>${esc(r.nombre_propuesto || r.empresa || '')}</h2>
      <p>${marca(ESTADOS[r.estado] || ['', r.estado])} ${r.verificada ? marca(['ok', 'Cuenta verificada']) : marca(['aviso', 'Cuenta sin verificar'])} ${r.seguro_vigente ? marca(['azul', 'Seguro RC vigente']) : ''}</p>
      <p class="suave">Empresa: ${esc(r.empresa || '—')} · Zona: ${esc(r.zona_propuesta || '—')} · En la web: ${r.en_web ? 'sí' : 'no'}</p>
      <div class="panel" style="padding:12px;white-space:pre-wrap">${r.presentacion_propuesta ? esc(r.presentacion_propuesta) : '<span class="sub">Sin presentación.</span>'}</div>
      ${r.aviso_datos ? '<div class="error-caja" style="margin-top:10px">El texto parece incluir un teléfono, correo, DNI o enlace. No se puede aprobar: pide un cambio o recházalo.</div>' : ''}
      ${!r.verificada ? '<div class="error-caja" style="margin-top:10px">La cuenta aún no está verificada: no se puede publicar.</div>' : ''}
      <p class="suave" style="margin-top:10px">Comprueba también: documentación en vigor y que las obras y reseñas mostradas son correctas.</p>
      ${r.motivo ? `<p class="suave">Último mensaje enviado: ${esc(r.motivo)}</p>` : ''}
      <div class="pie-modal" style="gap:8px;flex-wrap:wrap"><button class="btn" data-cerrar>Cerrar</button>
      ${puede ? `<button class="btn mal" data-act="pf-rechazar" data-id="${esc(r.empresa_id)}">Rechazar</button><button class="btn" data-act="pf-cambios" data-id="${esc(r.empresa_id)}">Pedir cambio</button>${r.aviso_datos || !r.verificada ? '' : `<button class="btn primario" data-act="pf-aprobar" data-id="${esc(r.empresa_id)}">Aprobar</button>`}` : ''}</div>`, 600);
    $('[data-cerrar]').onclick = cerrarVentana;
  }

  function cambiarWeb() {
    const nueva = !webActiva;
    confirmarVentana(nueva ? 'Encender la web pública' : 'Apagar la web pública',
      nueva
        ? 'Solo se verán en 3bconecta.com los perfiles de empresas que lo hayan activado ellas. Enciéndela únicamente cuando el texto público y la política de privacidad estén validados legalmente.'
        : 'Dejará de verse cualquier perfil en la web.',
      nueva ? 'Encender' : 'Apagar', nueva ? 'primario' : 'mal',
      async () => { webActiva = !!(await rpc('panel_perfiles_web', { p_activa: nueva })); },
      nueva ? 'Web pública encendida.' : 'Web pública apagada.');
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act^="pf-"]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'pf-web') return cambiarWeb();
    const r = (window.__perfiles || []).find((x) => x.empresa_id === b.dataset.id); if (!r) return;
    if (a === 'pf-ver') detalle(r);
    else if (a === 'pf-aprobar') ventana(r, 'aprobar');
    else if (a === 'pf-cambios') ventana(r, 'cambios');
    else if (a === 'pf-rechazar') ventana(r, 'rechazar');
  });
})();