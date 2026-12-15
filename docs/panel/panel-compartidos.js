// Novedades compartidas: cuántas veces se comparte cada obra, consejo o novedad y cuántas veces se abre su página pública. Requiere la migración 0120.
//  · Solo contadores por día: no se guarda IP, cookies, cuenta ni teléfono de quien comparte o abre el enlace.
//  · «Se puede compartir» apaga el botón de la app y la página pública de ese contenido (deja de abrirse y de contarse).
//  · La página pública depende de la validación legal del texto de privacidad. Se carga después del script principal: <script src="panel-compartidos.js"></script>
(function () {
  let filas = [];
  const TIPO = { obra: 'Obra realizada', consejo: 'Consejo', novedad: 'Novedad' };

  window.vistaCompartidos = async function (v) {
    v.innerHTML = `<div class="cab"><div><h1>Novedades compartidas</h1><p class="suave">Cuántas veces se comparte cada contenido desde la app y cuántas veces se abre su página pública. Solo contadores por día: no sabemos quién comparte ni quién abre el enlace.</p></div></div>
      <div class="herramientas"><select id="cp-dias" aria-label="Periodo"><option value="30">Últimos 30 días</option><option value="7">Últimos 7 días</option><option value="3650">Todo</option></select></div>
      <div id="cp-total" class="sub" style="padding:6px 2px"></div>
      <div class="panel" id="cp-lista"></div>`;
    $('#cp-dias').addEventListener('input', cargar);
    await cargar();
  };

  async function cargar() {
    try { filas = (await rpc('panel_compartidos', { p_dias: Number($('#cp-dias').value) })) || []; }
    catch (e) { $('#cp-lista').innerHTML = `<div class="vacio">No se han podido cargar los datos. ¿Has ejecutado la migración 0120? (${esc(mensajeError(e))})</div>`; return; }
    window.__compartidos = filas;
    const comp = filas.reduce((a, r) => a + Number(r.compartidas), 0);
    const vis = filas.reduce((a, r) => a + Number(r.visitas), 0);
    $('#cp-total').innerHTML = `Compartidas: <b>${comp}</b> · Visitas a la página: <b>${vis}</b>`;
    $('#cp-lista').innerHTML = htmlTabla('compartidos', [
      { t: 'Contenido', f: (r) => `<b>${esc(r.titulo)}</b><div class="sub">${esc(TIPO[r.tipo] || r.tipo)}${r.publicado ? '' : ' · sin publicar'}</div>`, s: (r) => String(r.titulo).toLowerCase() },
      { t: 'Compartidas', f: (r) => String(Number(r.compartidas)), s: (r) => Number(r.compartidas) },
      { t: 'Visitas', f: (r) => String(Number(r.visitas)), s: (r) => Number(r.visitas) },
      { t: 'Se puede compartir', f: (r) => marca([r.compartible ? 'ok' : 'aviso', r.compartible ? 'Sí' : 'No']) },
      { t: '', cls: 'acc', f: (r) => `<button class="btn peq ${r.compartible ? 'mal' : ''}" data-act="cp-toggle" data-id="${esc(r.id)}">${r.compartible ? 'Dejar de permitir' : 'Permitir compartir'}</button>` },
    ], filas, 'Todavía no hay contenidos.');
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act="cp-toggle"]'); if (!b) return;
    const r = (window.__compartidos || []).find((x) => x.id === b.dataset.id); if (!r) return;
    const nuevo = !r.compartible;
    const hecho = async () => { await rpc('panel_contenido_compartible', { p_id: r.id, p_valor: nuevo }); };
    if (nuevo) { hecho().then(() => { aviso('Compartir activado.'); return cargar(); }).catch((e) => aviso(mensajeError(e))); return; }
    confirmarVentana('Dejar de permitir compartir', 'El botón «Compartir» desaparece de la app para este contenido y su página pública deja de abrirse. Los enlaces ya enviados mostrarán «no disponible».', 'Dejar de permitir', 'mal', hecho, 'Compartir desactivado.');
  });
})();