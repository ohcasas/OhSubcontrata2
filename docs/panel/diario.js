// Panel de 3B · sección «Diario del día»: todo lo que ha pasado en la app un día concreto, listo para imprimir o guardar en PDF.
// Se carga con <script src="diario.js"></script> y usa las utilidades del panel (sb, rpc, esc, aviso, $). Requiere la migración 0129.
// Solo lectura (salvo las notas del día, que escribe Administración). Sin teléfonos ni correos: las personas salen como «Nombre I.».
const DI_TXT = {
  subcontratista: 'Empresa / subcontrata', admin: 'Administración', superadmin: 'Administración',
  particular: 'Particular', empresa: 'Empresa',
  pendiente: 'Pendiente', verificada: 'Verificada', suspendida: 'Suspendida', rechazado: 'Rechazado', rechazada: 'Rechazada',
  aprobado: 'Aprobado', aprobada: 'Aprobada', caducado: 'Caducado', enviada: 'Enviada', aceptada: 'Aceptada',
  en_revision: 'En revisión', pendiente_info: 'Pendiente de información', abierta: 'Abierta', adjudicada: 'Adjudicada',
  en_curso: 'En curso', cerrada: 'Cerrada', cancelada: 'Cancelada', respondida: 'Respondida', pagado: 'Pagado',
  retenido: 'Retenido', liberado: 'Liberado', en_disputa: 'En disputa', crear: 'Creado', modificar: 'Modificado', borrar: 'Borrado',
  estimada: 'Estimada', a_medida: 'A medida', catalogo: 'Catálogo',
};
const diTxt = (s) => (s === null || s === undefined || s === '') ? '—' : (DI_TXT[s] || String(s).replace(/_/g, ' '));
const diEur = (n) => (n === null || n === undefined) ? '—' : Number(n).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const diHoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const diSuma = (dia, n) => { const [a, m, d] = dia.split('-').map(Number); const x = new Date(Date.UTC(a, m - 1, d + n)); return x.toISOString().slice(0, 10); };
const diLargo = (dia) => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };

// Secciones: clave de la función, título, columnas [encabezado, función de celda]
const DI_SECCIONES = [
  ['altas', 'Altas nuevas', [['Hora', (x) => x.hora], ['Persona', (x) => x.quien], ['Tipo', (x) => diTxt(x.tipo)], ['Estado', (x) => diTxt(x.estado)]]],
  ['cuentas', 'Cambios de estado de cuentas', [['Hora', (x) => x.hora], ['Cuenta', (x) => x.quien], ['De', (x) => diTxt(x.de)], ['A', (x) => diTxt(x.a)], ['Motivo', (x) => x.motivo || '—'], ['Lo hizo', (x) => x.hecho_por]]],
  ['documentos_subidos', 'Documentos subidos', [['Hora', (x) => x.hora], ['Cuenta', (x) => x.quien], ['Documento', (x) => diTxt(x.tipo)], ['Estado', (x) => diTxt(x.estado)]]],
  ['documentos_revisados', 'Documentos revisados', [['Hora', (x) => x.hora], ['Cuenta', (x) => x.quien], ['Documento', (x) => diTxt(x.tipo)], ['Resultado', (x) => diTxt(x.estado)], ['Motivo', (x) => x.motivo || '—'], ['Revisó', (x) => x.revisor]]],
  ['obras', 'Peticiones y obras creadas', [['Hora', (x) => x.hora], ['Obra', (x) => (x.referencia ? x.referencia + ' · ' : '') + (x.titulo || '—')], ['Origen', (x) => diTxt(x.origen)], ['Estado', (x) => diTxt(x.estado)], ['Creada por', (x) => x.quien]]],
  ['obras_revision', 'Revisiones de peticiones', [['Hora', (x) => x.hora], ['Obra', (x) => x.titulo || '—'], ['De', (x) => diTxt(x.de)], ['A', (x) => diTxt(x.a)], ['Motivo', (x) => x.motivo || '—'], ['Lo hizo', (x) => x.hecho_por]]],
  ['pedidos', 'Pedidos del catálogo recibidos', [['Hora', (x) => x.hora], ['Cliente', (x) => x.quien], ['Tipo', (x) => diTxt(x.tipo)], ['Modalidad', (x) => diTxt(x.modalidad)], ['Estado', (x) => diTxt(x.estado)],
    ['Estimación', (x) => (x.total_bajo === null && x.total_alto === null) ? '—' : diEur(x.total_bajo) + ' – ' + diEur(x.total_alto)]]],
  ['pedidos_revisados', 'Pedidos del catálogo revisados', [['Hora', (x) => x.hora], ['Cliente', (x) => x.quien], ['Resultado', (x) => diTxt(x.estado)], ['Revisó', (x) => x.revisor]]],
  ['postulaciones', 'Ofertas recibidas', [['Hora', (x) => x.hora], ['Obra', (x) => x.titulo || '—'], ['Estado', (x) => diTxt(x.estado)], ['Oferta', (x) => diEur(x.oferta)]]],
  ['ofertas_ajustadas', 'Ofertas ajustadas', [['Hora', (x) => x.hora], ['Obra', (x) => x.titulo || '—'], ['Antes', (x) => diEur(x.antes)], ['Después', (x) => diEur(x.despues)], ['Motivo', (x) => x.motivo || '—'], ['Lo hizo', (x) => x.quien]]],
  ['pagos_catalogo', 'Pagos de pedidos del catálogo', [['Hora', (x) => x.hora], ['Cliente', (x) => x.quien], ['Estado', (x) => diTxt(x.estado)], ['Importe', (x) => diEur(x.total_eur)], ['Cobrado', (x) => x.cobrado ? 'Sí' : 'No']]],
  ['pagos_obra', 'Pagos de obras', [['Hora', (x) => x.hora], ['Obra', (x) => x.titulo || '—'], ['Estado', (x) => diTxt(x.estado)], ['Importe', (x) => diEur(x.importe_eur)]]],
  ['contratos_firmados', 'Contratos firmados', [['Hora', (x) => x.hora], ['Contrato', (x) => x.titulo || '—'], ['Tipo', (x) => diTxt(x.tipo)]]],
  ['cambios_precios', 'Cambios en precios, catálogo y comisiones', [['Hora', (x) => x.hora], ['Qué', (x) => diTxt(x.tabla)], ['Acción', (x) => diTxt(x.accion)], ['Lo hizo', (x) => x.quien]]],
  ['actividad', 'Registro de actividad (documentos y cuentas)', [['Acción', (x) => diTxt(x.accion)], ['Veces', (x) => x.veces]]],
  ['auditoria', 'Registro de auditoría', [['Acción', (x) => diTxt(x.accion)], ['Veces', (x) => x.veces]]],
];

// Repositorio del que se leen los commits del día (lo que se ha subido a GitHub = el trabajo hecho en la app)
const DI_REPO = 'ohcasas/OhSubcontrata2';
// Instante UTC en que empieza el día `dia` (AAAA-MM-DD) en hora de Madrid
function diInicioMadrid(dia) {
  const [a, m, d] = dia.split('-').map(Number);
  const desfase = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t;
  };
  let t = Date.UTC(a, m - 1, d);
  t -= desfase(t);
  t = Date.UTC(a, m - 1, d) - desfase(t);
  return t;
}
// Commits de ese día: [{hora, texto}]. Si GitHub no responde (repositorio privado, sin conexión…) devuelve ok:false y el diario sale igual.
async function diCommits(dia) {
  try {
    const desde = diInicioMadrid(dia), hasta = diInicioMadrid(diSuma(dia, 1));
    const url = `https://api.github.com/repos/${DI_REPO}/commits?sha=main&per_page=100&since=${new Date(desde).toISOString()}&until=${new Date(hasta).toISOString()}`;
    const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return { ok: false, lista: [], motivo: r.status };
    const datos = await r.json();
    const lista = datos.map((c) => ({
      t: new Date(c.commit.author.date),
      texto: String(c.commit.message || '').split('\n')[0].trim(),
    })).filter((c) => c.texto && !/^merge\b/i.test(c.texto))
      .sort((x, y) => x.t - y.t)
      .map((c) => ({ hora: c.t.toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }), texto: c.texto }));
    return { ok: true, lista };
  } catch (e) {
    return { ok: false, lista: [], motivo: 'red' };
  }
}

(function diarioEstilos() {
  if (document.getElementById('estilos-diario')) return;
  const s = document.createElement('style');
  s.id = 'estilos-diario';
  s.textContent = `
    .di-hoja { background:#fff; border:1px solid var(--linea); border-radius:10px; padding:28px 32px; max-width:900px; }
    .di-cab { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; border-bottom:2px solid var(--tinta); padding-bottom:10px; margin-bottom:16px; }
    .di-cab h1 { font-size:22px; } .di-cab .di-fecha { font-size:15px; font-weight:600; text-transform:capitalize; }
    .di-kpis { display:grid; grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); gap:8px; margin:0 0 6px; }
    .di-kpis div { border:1px solid var(--linea); border-radius:8px; padding:8px 10px; } .di-kpis b { display:block; font-size:20px; line-height:1.2; } .di-kpis span { font-size:12px; color:var(--suave); }
    .di-sec { margin-top:18px; } .di-sec h2 { font-size:14.5px; padding-bottom:4px; border-bottom:1px solid var(--linea); margin-bottom:4px; } .di-sec h2 small { color:var(--suave); font-weight:400; }
    .di-sec table.t th, .di-sec table.t td { padding:5px 8px; font-size:12.5px; }
    .di-notas li { margin:3px 0; } .di-notas .di-x { margin-left:8px; }
    .di-pie { margin-top:22px; padding-top:8px; border-top:1px solid var(--linea); font-size:11.5px; color:var(--suave); }
    @media print {
      @page { size: A4; margin: 14mm 13mm; }
      html, body { background:#fff !important; }
      #lateral, .barra-movil, .no-imprimir, #toast, .toast { display:none !important; }
      #app { display:block !important; } .contenido { display:block !important; }
      #vista { max-width:none !important; margin:0 !important; padding:0 !important; }
      .di-hoja { border:none !important; padding:0 !important; max-width:none !important; box-shadow:none !important; border-radius:0 !important; }
      .di-sec { break-inside:avoid-page; } .di-sec h2 { break-after:avoid; }
      .di-sec tr { break-inside:avoid; } .t th { background:#fff !important; }
      body { font-size:11.5px !important; }
    }`;
  document.head.appendChild(s);
})();

async function vistaDiario(v) {
  const params = new URLSearchParams((location.hash.split('?')[1]) || '');
  let dia = params.get('d');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || '')) dia = diHoy();
  const [datos, gh] = await Promise.all([rpc('panel_diario', { p_dia: dia }), diCommits(dia)]);
  const S = datos.secciones || {};
  const lista = (k) => Array.isArray(S[k]) ? S[k] : [];
  const noDisp = (k) => S[k] && !Array.isArray(S[k]) && S[k].no_disponible;
  const msg = S.mensajes && !Array.isArray(S.mensajes) && !S.mensajes.no_disponible ? S.mensajes : { total: 0, conversaciones: 0, automaticos: 0 };
  const notas = lista('notas');
  const cobrado = lista('pagos_catalogo').filter((p) => p.cobrado).reduce((a, p) => a + Number(p.total_eur || 0), 0);
  const kpis = [
    ['Altas nuevas', lista('altas').length], ['Peticiones y obras', lista('obras').length], ['Pedidos del catálogo', lista('pedidos').length],
    ['Ofertas recibidas', lista('postulaciones').length], ['Documentos revisados', lista('documentos_revisados').length],
    ['Cuentas revisadas', lista('cuentas').length], ['Cobrado (catálogo)', diEur(cobrado)], ['Mensajes en chats', msg.total],
    ['Cambios de precios', lista('cambios_precios').length], ['Cambios subidos a la app', gh.lista.length],
  ];

  const tabla = (cols, filas) => `<div class="tabla-caja"><table class="t"><thead><tr>${cols.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
    ${filas.map((f) => `<tr>${cols.map(([, fn]) => `<td>${esc(fn(f))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const secciones = DI_SECCIONES.filter(([k]) => lista(k).length > 0).map(([k, titulo, cols]) =>
    `<section class="di-sec"><h2>${esc(titulo)} <small>(${lista(k).length})</small></h2>${tabla(cols, lista(k))}</section>`).join('');
  const faltan = DI_SECCIONES.filter(([k]) => noDisp(k)).map(([, t]) => t);
  const todoVacio = !secciones && notas.length === 0 && gh.lista.length === 0 && msg.total === 0;

  v.innerHTML = `
    <div class="cab no-imprimir"><div><h1>Diario del día</h1>
      <p class="suave">Todo lo que ha pasado en la app el día elegido y el trabajo que has subido a GitHub ese día, sin que tengas que escribir nada. Pulsa «Imprimir / Guardar PDF» y en la ventana del navegador elige «Guardar como PDF» (tamaño A4).</p></div></div>
    <div class="herramientas no-imprimir">
      <a class="btn" href="#/diario?d=${diSuma(dia, -1)}" aria-label="Día anterior">‹ Anterior</a>
      <input type="date" id="di-fecha" value="${esc(dia)}" max="${esc(diHoy())}" style="width:auto">
      <a class="btn" href="#/diario?d=${diSuma(dia, 1)}" aria-label="Día siguiente" ${dia >= diHoy() ? 'style="visibility:hidden"' : ''}>Siguiente ›</a>
      <a class="btn" href="#/diario?d=${diHoy()}">Hoy</a>
      <button class="btn primario" id="di-imprimir">Imprimir / Guardar PDF</button>
    </div>
    <details class="panel no-imprimir" style="padding:10px 16px;margin-bottom:14px">
      <summary style="cursor:pointer;font-weight:600">Añadir una nota a mano (opcional)</summary>
      <p class="suave peq" style="margin:6px 0 0">El trabajo realizado sale solo de lo que subes a GitHub. Usa esto únicamente para algo que no quede registrado (una reunión, una gestión…). No escribas datos personales de clientes.</p>
      <form id="di-form" style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
        <input type="text" id="di-nota" maxlength="600" placeholder="Ej.: Reunión con la asesora" style="flex:1;min-width:240px" required>
        <button class="btn" type="submit">Añadir nota</button></form>
    </details>
    <article class="di-hoja" id="di-hoja">
      <header class="di-cab"><div><h1>3B Conecta · Diario del día</h1><div class="suave">Informe interno de Administración</div></div>
        <div class="di-fecha">${esc(diLargo(dia))}</div></header>
      <div class="di-kpis">${kpis.map(([t, n]) => `<div><b>${esc(n)}</b><span>${esc(t)}</span></div>`).join('')}</div>
      ${(gh.lista.length || notas.length) ? `<section class="di-sec"><h2>Trabajo realizado <small>(${gh.lista.length + notas.length})</small></h2><ul class="di-notas">
        ${gh.lista.map((c) => `<li>${esc(c.texto)} <span class="suave peq">· ${esc(c.hora)}</span></li>`).join('')}
        ${notas.map((n) => `<li>${esc(n.texto)} <span class="suave peq">· ${esc(n.hora)} (nota)</span><button class="btn peq mal di-x no-imprimir" data-borrar="${esc(n.id)}" aria-label="Borrar la nota">Borrar</button></li>`).join('')}</ul></section>` : ''}
      ${!gh.ok ? '<p class="suave peq no-imprimir">No se han podido leer los cambios de GitHub (el repositorio puede ser privado o no hay conexión). El resto del diario sí es completo.</p>' : ''}
      ${secciones}
      ${msg.total > 0 ? `<section class="di-sec"><h2>Mensajes en chats</h2><p>${esc(msg.total)} mensajes en ${esc(msg.conversaciones)} conversaciones${msg.automaticos ? ` (${esc(msg.automaticos)} automáticos de Administración)` : ''}. Por privacidad no se muestra su contenido.</p></section>` : ''}
      ${todoVacio ? '<div class="vacio">No hay actividad registrada este día.</div>' : ''}
      ${faltan.length ? `<p class="suave peq no-imprimir">Secciones que esta base de datos no ha podido leer: ${esc(faltan.join(', '))}.</p>` : ''}
      <footer class="di-pie">Generado el ${esc(new Date(datos.generado).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' }))} por ${esc(datos.por)}.
        Horas de Madrid. Documento interno: contiene datos personales abreviados, guárdalo y compártelo solo con quien deba verlo.</footer>
    </article>`;

  $('#di-fecha').onchange = (e) => { if (e.target.value) location.hash = '#/diario?d=' + e.target.value; };
  $('#di-imprimir').onclick = () => {
    const antes = document.title;
    document.title = 'Diario 3B Conecta ' + dia;
    const volver = () => { document.title = antes; window.removeEventListener('afterprint', volver); };
    window.addEventListener('afterprint', volver);
    window.print();
  };
  $('#di-form').onsubmit = async (e) => {
    e.preventDefault();
    const texto = $('#di-nota').value.trim();
    if (texto.length < 3) return;
    const { error } = await sb.from('diario_notas').insert({ dia, texto });
    if (error) { aviso('No se ha podido guardar la nota.', true); return; }
    await vistaDiario(v);
  };
  v.querySelectorAll('[data-borrar]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('¿Borrar esta nota del diario?')) return;
      const { error } = await sb.from('diario_notas').delete().eq('id', b.dataset.borrar);
      if (error) { aviso('No se ha podido borrar la nota.', true); return; }
      await vistaDiario(v);
    };
  });
}
