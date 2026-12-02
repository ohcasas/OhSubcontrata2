// Reseñas de obras cerradas: moderación. Requiere la migración 0115.
//  · Nada se publica sin que una persona de Administración lo apruebe.
//  · Si la reseña lleva un teléfono, correo, DNI o enlace (aviso_datos), no se puede aprobar: hay que pedir un cambio o rechazarla.
//  · La reseña es solo informativa: no decide por sí sola quién recibe obras.
// Se carga después del script principal: <script src="panel-resenas.js"></script>
(function () {
  const ESTADOS = { pendiente: ['aviso', 'Pendiente'], aprobada: ['ok', 'Publicada'], cambios: ['azul', 'Cambios pedidos'], rechazada: ['mal', 'Rechazada'] };
  const ETIQ = { puntualidad: 'Puntualidad', limpieza: 'Limpieza', comunicacion: 'Comunicación', calidad: 'Calidad', plazo: 'Cumplió el plazo' };
  let lista = [];
  let filtro = 'pendiente';

  const estrellas = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const fecha = (f) => { const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleDateString('es-ES'); };

  window.vistaResenas = async function (v) {
    v.innerHTML = `<div class="cab"><div><h1>Reseñas</h1><p class="suave">Valoraciones de obras cerradas. Revísalas antes de publicarlas: son solo informativas y no deciden quién recibe obras.</p></div></div>
      <div class="herramientas"><select id="rs-filtro" aria-label="Estado"></select></div>
      <div class="panel" id="rs-lista"></div>`;
    try { lista = (await rpc('panel_resenas_listar')) || []; }
    catch (e) {
      $('#rs-lista').innerHTML = `<div class="vacio">No se han podido cargar las reseñas. ¿Has ejecutado la migración 0115? (${esc(mensajeError(e))})</div>`; return;
    }
    window.__resenas = lista;
    const cuenta = (k) => lista.filter((r) => r.estado === k).length;
    $('#rs-filtro').innerHTML = `<option value="">Todas (${lista.length})</option>` + Object.entries(ESTADOS).map(([k, t]) => `<option value="${k}">${esc(t[1])} (${cuenta(k)})</option>`).join('');
    $('#rs-filtro').value = filtro;
    $('#rs-filtro').addEventListener('input', () => { filtro = $('#rs-filtro').value; pintar(); });
    pintar();
  };

  function pintar() {
    const filas = lista.filter((r) => !filtro || r.estado === filtro);
    $('#rs-lista').innerHTML = htmlTabla('resenas', [
      { t: 'Fecha', f: (r) => fecha(r.creada), s: (r) => r.creada },
      { t: 'Estado', f: (r) => marca(ESTADOS[r.estado]) + (r.aviso_datos ? ' ' + marca(['mal', 'Datos personales']) : '') },
      { t: 'Obra / empresa', f: (r) => `<b>${esc(r.obra || '')}</b><span class="sub">${esc(r.empresa || '')}</span>`, s: (r) => String(r.obra || '').toLowerCase() },
      { t: 'Valoración', f: (r) => `<span title="${r.estrellas} de 5">${estrellas(r.estrellas)}</span>`, s: (r) => r.estrellas },
      { t: 'Comentario', f: (r) => `<span class="sub">${esc((r.comentario || '').slice(0, 90))}${(r.comentario || '').length > 90 ? '…' : ''}</span>` },
      { t: '', cls: 'acc', f: (r) => `<button class="btn peq" data-act="rs-ver" data-id="${esc(r.id)}">${r.estado === 'pendiente' || r.estado === 'cambios' ? 'Revisar' : 'Ver'}</button>` },
    ], filas, lista.length ? 'No hay reseñas con este estado.' : 'Todavía no hay reseñas. Aparecerán aquí cuando una persona valore una obra cerrada.');
  }

  function ventana(r, accion) {
    const pide = accion === 'cambios' || accion === 'rechazar';
    abrirVentana(`<h2>${accion === 'cambios' ? 'Pedir un cambio' : accion === 'rechazar' ? 'Rechazar reseña' : 'Aprobar reseña'}</h2>
      <p class="suave">${accion === 'aprobar' ? 'Se publicará sin el nombre de quien la escribió. Se avisará a la persona.' : 'Se avisará a la persona con este mensaje. No incluyas datos de nadie.'}</p>
      ${pide ? '<label class="campo" for="rs-motivo">Mensaje para la persona (mínimo 5 letras)</label><textarea id="rs-motivo" maxlength="300"></textarea>' : ''}
      ${pieVentana(accion === 'aprobar' ? 'Aprobar y publicar' : accion === 'cambios' ? 'Pedir cambio' : 'Rechazar', accion === 'aprobar' ? 'primario' : 'mal')}`);
    $('[data-cerrar]').onclick = cerrarVentana;
    $('#v-ok').onclick = async () => {
      const motivo = pide ? $('#rs-motivo').value.trim() : null;
      if (pide && motivo.length < 5) return errorVentana('Escribe un mensaje de al menos 5 letras.');
      $('#v-ok').disabled = true;
      try {
        await rpc('panel_resena_moderar', { p_id: r.id, p_accion: accion, p_motivo: motivo });
        cerrarVentana(); aviso(accion === 'aprobar' ? 'Reseña publicada.' : accion === 'cambios' ? 'Cambio solicitado.' : 'Reseña rechazada.'); enrutar();
      } catch (err) { $('#v-ok').disabled = false; errorVentana(err); }
    };
  }

  function detalle(r) {
    const puede = r.estado === 'pendiente' || r.estado === 'cambios';
    abrirVentana(`<h2>Reseña de «${esc(r.obra || '')}»</h2>
      <p>${marca(ESTADOS[r.estado])} <b>${estrellas(r.estrellas)}</b></p>
      <p class="suave">Empresa: ${esc(r.empresa || '—')} · Autor: ${esc(r.autor || '—')}${r.obra_ref ? ' · Ref. ' + esc(r.obra_ref) : ''}</p>
      ${(r.etiquetas || []).length ? `<p>${r.etiquetas.map((e) => marca(['azul', ETIQ[e] || e])).join(' ')}</p>` : ''}
      <div class="panel" style="padding:12px;white-space:pre-wrap">${r.comentario ? esc(r.comentario) : '<span class="sub">Sin comentario.</span>'}</div>
      ${r.aviso_datos ? '<div class="error-caja" style="margin-top:10px">Este comentario parece incluir un teléfono, correo, DNI o enlace. No se puede aprobar: pide un cambio o recházala.</div>' : ''}
      ${r.motivo ? `<p class="suave" style="margin-top:10px">Mensaje enviado: ${esc(r.motivo)}</p>` : ''}
      <div class="pie-modal" style="gap:8px;flex-wrap:wrap"><button class="btn" data-cerrar>Cerrar</button>
      ${puede ? `<button class="btn mal" data-act="rs-rechazar" data-id="${esc(r.id)}">Rechazar</button><button class="btn" data-act="rs-cambios" data-id="${esc(r.id)}">Pedir cambio</button>${r.aviso_datos ? '' : `<button class="btn primario" data-act="rs-aprobar" data-id="${esc(r.id)}">Aprobar</button>`}` : ''}</div>`, 560);
    $('[data-cerrar]').onclick = cerrarVentana;
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act^="rs-"]'); if (!b) return;
    const r = (window.__resenas || []).find((x) => x.id === b.dataset.id); if (!r) return;
    const a = b.dataset.act;
    if (a === 'rs-ver') detalle(r);
    else if (a === 'rs-aprobar') ventana(r, 'aprobar');
    else if (a === 'rs-cambios') ventana(r, 'cambios');
    else if (a === 'rs-rechazar') ventana(r, 'rechazar');
  });
})();