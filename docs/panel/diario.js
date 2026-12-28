// Panel de 3B · «Parte diario de trabajo»: lo que se ha hecho y ha pasado en la app un día concreto, listo para imprimir o guardar en PDF.
// Se carga con <script src="diario.js"></script> y usa las utilidades del panel (sb, rpc, esc, aviso, $). Requiere las migraciones 0129 y 0130.
// Solo lectura (salvo las notas opcionales). Sin teléfonos ni correos: las personas salen como «Nombre I.».
// El trabajo de desarrollo sale solo de los commits de GitHub; el resto, de la base de datos de la app.
const DI_REPO = 'ohcasas/OhSubcontrata2';
const DI_PROYECTO = 'OhSubcontrata2';
const DI_RESPONSABLE = 'Ainhoa López Perelló';
const DI_ORGANIZACION = '3B Conecta';

const DI_TXT = {
  subcontratista: 'Empresa / subcontrata', admin: 'Administración', superadmin: 'Administración', particular: 'Particular', empresa: 'Empresa',
  pendiente: 'Pendiente', verificada: 'Verificada', suspendida: 'Suspendida', rechazado: 'Rechazado', rechazada: 'Rechazada', aprobado: 'Aprobado',
  aprobada: 'Aprobada', caducado: 'Caducado', enviada: 'Enviada', aceptada: 'Aceptada', en_revision: 'En revisión', pendiente_info: 'Pendiente de información',
  abierta: 'Abierta', adjudicada: 'Adjudicada', en_curso: 'En curso', cerrada: 'Cerrada', cancelada: 'Cancelada', respondida: 'Respondida', pagado: 'Pagado',
  retenido: 'Retenido', liberado: 'Liberado', en_disputa: 'En disputa', crear: 'Creado', modificar: 'Modificado', borrar: 'Borrado',
  estimada: 'Estimada', a_medida: 'A medida', catalogo: 'Catálogo',
};
const diTxt = (s) => (s === null || s === undefined || s === '') ? '—' : (DI_TXT[s] || String(s).replace(/[._]/g, ' ').replace(/^./, (c) => c.toUpperCase()));
const diEur = (n) => (n === null || n === undefined) ? '—' : Number(n).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const diNum = (n) => Number(n || 0).toLocaleString('es-ES');
const diPl = (n, uno, varios) => `${diNum(n)} ${n === 1 ? uno : varios}`;
const diHoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const diSuma = (dia, n) => { const [a, m, d] = dia.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); };
const diLargo = (dia) => { const [a, m, d] = dia.split('-').map(Number); const t = new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };

// Nombres que entiende cualquiera para las tablas de la base de datos
const DI_TABLAS = {
  catalogo_categorias: 'Categorías del catálogo', catalogo_partidas: 'Partidas del catálogo', catalogo_precios: 'Precios del catálogo',
  catalogo_complementos: 'Complementos del pedido', catalogo_partida_acabados: 'Acabados de las partidas', catalogo_proveedores: 'Directorio de proveedores',
  config_precios: 'Configuración de precios', config_comisiones: 'Comisiones', ajustes_pagos: 'Ajustes de pagos', ajustes_catalogo: 'Ajustes del catálogo',
};
const diTabla = (t) => DI_TABLAS[t] || (String(t || 'otro').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));

// Detalle de la actividad de usuarios: clave de la función, título, columnas [encabezado, función de celda]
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
];
const DI_TECNICAS = [
  ['actividad', 'Registro de actividad (documentos y cuentas)', [['Acción', (x) => diTxt(x.accion)], ['Veces', (x) => x.veces]]],
  ['auditoria', 'Registro de auditoría', [['Acción', (x) => diTxt(x.accion)], ['Veces', (x) => x.veces]]],
];

// ---------- GitHub: commits del día con archivos y líneas ----------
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
const diAreaDe = (ruta) => /^apps\/mobile\//.test(ruta) ? 'App móvil' : /^docs\/panel\//.test(ruta) ? 'Panel de administración' : /^supabase\//.test(ruta) ? 'Base de datos' : /^docs\//.test(ruta) ? 'Web pública y documentación' : 'Otros';
async function diGet(url) {
  const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
// Commits de ese día. Si GitHub no responde (repositorio privado, sin conexión, límite de consultas) devuelve ok:false y el parte sale igual.
async function diCommits(dia) {
  try {
    const desde = diInicioMadrid(dia), hasta = diInicioMadrid(diSuma(dia, 1));
    const datos = await diGet(`https://api.github.com/repos/${DI_REPO}/commits?sha=main&per_page=100&since=${new Date(desde).toISOString()}&until=${new Date(hasta).toISOString()}`);
    const base = datos.map((c) => {
      const lineas = String(c.commit.message || '').split('\n');
      const detalle = lineas.slice(1).map((l) => l.trim()).filter((l) => l && !/^(co-authored-by|claude-session|signed-off-by)\s*:/i.test(l));
      return { sha: c.sha, t: new Date(c.commit.author.date), texto: (lineas[0] || '').trim(), detalle };
    }).filter((c) => c.texto && !/^merge\b/i.test(c.texto)).sort((x, y) => x.t - y.t);
    // Archivos y líneas de cada commit (máx. 20 consultas; se guardan en la sesión para no repetirlas)
    await Promise.all(base.slice(0, 20).map(async (c) => {
      const clave = 'di-commit-' + c.sha;
      try {
        let d = null;
        try { d = JSON.parse(sessionStorage.getItem(clave) || 'null'); } catch (e) { d = null; }
        if (!d) {
          const x = await diGet(`https://api.github.com/repos/${DI_REPO}/commits/${c.sha}`);
          d = { archivos: (x.files || []).map((f) => ({ ruta: f.filename, add: f.additions, del: f.deletions })), add: x.stats ? x.stats.additions : 0, del: x.stats ? x.stats.deletions : 0 };
          try { sessionStorage.setItem(clave, JSON.stringify(d)); } catch (e) { /* sin caché */ }
        }
        c.archivos = d.archivos; c.add = d.add; c.del = d.del;
      } catch (e) { c.archivos = null; }
    }));
    const lista = base.map((c) => ({
      ...c,
      hora: c.t.toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }),
    }));
    return { ok: true, lista };
  } catch (e) {
    return { ok: false, lista: [] };
  }
}

// Junta los cambios repetidos (por ejemplo 52 categorías modificadas a la vez) en una sola línea
function diAgrupar(cambios) {
  const m = new Map();
  cambios.forEach((c) => {
    const k = [c.tabla, c.accion, c.quien].join('|');
    const g = m.get(k) || { tabla: c.tabla, accion: c.accion, quien: c.quien, n: 0, desde: c.hora, hasta: c.hora };
    g.n += 1; if (c.hora < g.desde) g.desde = c.hora; if (c.hora > g.hasta) g.hasta = c.hora;
    m.set(k, g);
  });
  return [...m.values()].sort((a, b) => a.desde.localeCompare(b.desde));
}
const diQuien = (q) => q === 'Sistema' ? 'proceso automático (actualización de la base de datos)' : q;

(function diarioEstilos() {
  if (document.getElementById('estilos-diario')) return;
  const s = document.createElement('style');
  s.id = 'estilos-diario';
  s.textContent = `
    .di-hoja { --di-azul:#0B3AA8; --di-azul2:#0B6FA8; background:#fff; border:1px solid var(--linea); border-radius:10px; padding:30px 34px; max-width:920px; color:#1B2433; }
    .di-hoja h1 { font-size:26px; color:var(--di-azul); margin:0; }
    .di-sub { color:#4A5568; margin:2px 0 14px; font-size:13px; }
    .di-kpis { display:grid; grid-template-columns:repeat(5,1fr); border:1px solid var(--di-azul); background:#EEF3FF; margin-bottom:6px; }
    .di-kpis div { padding:8px 12px; border-right:1px solid var(--di-azul); } .di-kpis div:last-child { border-right:none; }
    .di-kpis b { display:block; font-size:20px; color:var(--di-azul); line-height:1.2; } .di-kpis span { font-size:11.5px; color:#3B4756; }
    .di-sec { margin-top:20px; border-top:2px solid var(--di-azul); padding-top:6px; }
    .di-sec > h2 { font-size:17px; color:var(--di-azul); margin:4px 0 8px; }
    .di-sec h3 { font-size:12.5px; color:var(--di-azul2); margin:12px 0 4px; }
    .di-sec ul { margin:0; padding-left:20px; } .di-sec li { margin:3px 0; font-size:13px; }
    .di-sec p { margin:6px 0; font-size:13px; }
    table.di-tabla { width:100%; border-collapse:collapse; margin-top:4px; }
    .di-tabla th { text-align:left; font-weight:600; font-size:12px; color:#fff !important; background:var(--di-azul) !important; padding:5px 8px; }
    .di-tabla td { padding:5px 8px; border-bottom:1px solid #D9DEE7; vertical-align:top; font-size:12.5px; }
    .di-tabla .der { text-align:right; white-space:nowrap; }
    .di-tabla td.ajustada { width:1%; white-space:nowrap; }
    .di-peq { display:block; color:#5B6775; font-size:11.5px; margin-top:2px; }
    .di-pri { display:inline-block; min-width:48px; text-align:center; padding:1px 9px; border-radius:99px; color:#fff; font-weight:600; font-size:11.5px; }
    .di-pri.alta { background:#C8281E; } .di-pri.media { background:#C25A0B; } .di-pri.baja { background:#1A6FA8; }
    .di-firmas { display:grid; grid-template-columns:1fr 1fr; gap:60px; margin-top:44px; }
    .di-firmas div { border-top:1px solid #1B2433; padding-top:4px; font-size:12.5px; }
    .di-pie { margin-top:18px; font-size:11px; color:#5B6775; }
    .di-nota-x { margin-left:8px; }
    @media (max-width:700px) { .di-kpis { grid-template-columns:repeat(2,1fr); } }
    @media print {
      @page { size: A4; margin: 14mm 13mm; }
      html, body { background:#fff !important; }
      #lateral, .barra-movil, .no-imprimir, #toast, .toast { display:none !important; }
      #app { display:block !important; } .contenido { display:block !important; }
      #vista { max-width:none !important; margin:0 !important; padding:0 !important; }
      .di-hoja { border:none !important; padding:0 !important; max-width:none !important; box-shadow:none !important; border-radius:0 !important; }
      .di-hoja, .di-hoja * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .di-sec > h2, .di-sec h3 { break-after:avoid; } .di-tabla tr, .di-firmas { break-inside:avoid; }
      .di-tabla thead { display:table-header-group; }
      body { font-size:11.5px !important; }
    }`;
  document.head.appendChild(s);
})();

async function vistaDiario(v) {
  const params = new URLSearchParams((location.hash.split('?')[1]) || '');
  let dia = params.get('d');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || '')) dia = diHoy();
  const [datos, gh, est] = await Promise.all([
    rpc('panel_diario', { p_dia: dia }), diCommits(dia),
    rpc('panel_diario_estado').catch(() => null)]);
  const S = datos.secciones || {};
  const lista = (k) => Array.isArray(S[k]) ? S[k] : [];
  const noDisp = (k) => S[k] && !Array.isArray(S[k]) && S[k].no_disponible;
  const E = (k) => (est && est[k] && !est[k].no_disponible) ? est[k] : null;
  const msg = S.mensajes && !Array.isArray(S.mensajes) && !S.mensajes.no_disponible ? S.mensajes : { total: 0, conversaciones: 0, automaticos: 0 };
  const notas = lista('notas');
  const cambiosRaw = lista('cambios_precios');
  const cambios = diAgrupar(cambiosRaw);
  const cobrado = lista('pagos_catalogo').filter((p) => p.cobrado).reduce((a, p) => a + Number(p.total_eur || 0), 0);
  const commits = gh.lista;
  const nArch = new Set(commits.flatMap((c) => (c.archivos || []).map((f) => f.ruta))).size;
  const sumAdd = commits.reduce((a, c) => a + (c.add || 0), 0), sumDel = commits.reduce((a, c) => a + (c.del || 0), 0);
  const eventosUsuarios = DI_SECCIONES.reduce((a, [k]) => a + lista(k).length, 0) + msg.total;

  // ---------- 1. Trabajo realizado ----------
  let trabajo = '';
  if (gh.ok) {
    const areas = new Map();
    commits.forEach((c) => new Set((c.archivos || []).map((f) => diAreaDe(f.ruta))).forEach((a) => areas.set(a, (areas.get(a) || 0) + 1)));
    const filesPorArea = new Map();
    new Set(commits.flatMap((c) => (c.archivos || []).map((f) => f.ruta))).forEach((r) => filesPorArea.set(diAreaDe(r), (filesPorArea.get(diAreaDe(r)) || 0) + 1));
    trabajo += `<h3>Desarrollo de la app</h3><ul>${commits.length
      ? `<li>${esc(DI_PROYECTO)}: ${esc(diPl(commits.length, 'cambio guardado', 'cambios guardados'))} en el código, entre las ${esc(commits[0].hora)} y las ${esc(commits[commits.length - 1].hora)}${nArch ? `, con ${esc(diPl(nArch, 'archivo distinto modificado', 'archivos distintos modificados'))} (+${diNum(sumAdd)} −${diNum(sumDel)} líneas)` : ''}.</li>
         ${filesPorArea.size ? `<li>Zonas tocadas: ${esc([...filesPorArea].sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} (${diPl(n, 'archivo', 'archivos')})`).join(', '))}.</li>` : ''}`
      : '<li>Hoy no se han guardado cambios en el código.</li>'}</ul>`;
  }
  const gestion = [];
  cambios.forEach((g) => gestion.push(`${esc(diPl(g.n, 'registro', 'registros'))} de «${esc(diTabla(g.tabla))}» ${g.accion === 'crear' ? 'creados' : g.accion === 'borrar' ? 'borrados' : 'modificados'} ${g.desde === g.hasta ? 'a las ' + esc(g.desde) : 'entre las ' + esc(g.desde) + ' y las ' + esc(g.hasta)} por ${esc(diQuien(g.quien).replace(/\.$/, ''))}.`));
  if (lista('cuentas').length) gestion.push(`${esc(diPl(lista('cuentas').length, 'cambio de estado de cuenta', 'cambios de estado de cuentas'))}.`);
  if (lista('documentos_revisados').length) gestion.push(`${esc(diPl(lista('documentos_revisados').length, 'documento revisado', 'documentos revisados'))}.`);
  if (lista('pedidos_revisados').length) gestion.push(`${esc(diPl(lista('pedidos_revisados').length, 'pedido del catálogo revisado', 'pedidos del catálogo revisados'))}.`);
  if (lista('obras_revision').length) gestion.push(`${esc(diPl(lista('obras_revision').length, 'petición revisada', 'peticiones revisadas'))}.`);
  if (lista('ofertas_ajustadas').length) gestion.push(`${esc(diPl(lista('ofertas_ajustadas').length, 'oferta ajustada', 'ofertas ajustadas'))}.`);
  trabajo += `<h3>Gestión en el panel y la base de datos</h3><ul>${gestion.length ? gestion.map((g) => `<li>${g}</li>`).join('') : '<li>Hoy no se han registrado cambios de gestión.</li>'}
    ${notas.map((n) => `<li>Nota: ${esc(n.texto)} <span class="suave">(${esc(n.hora)})</span><button class="btn peq mal di-nota-x no-imprimir" data-borrar="${esc(n.id)}" aria-label="Borrar la nota">Borrar</button></li>`).join('')}</ul>`;
  const uso = [
    [lista('altas').length, 'alta nueva', 'altas nuevas'], [lista('obras').length, 'petición u obra creada', 'peticiones u obras creadas'],
    [lista('pedidos').length, 'pedido del catálogo recibido', 'pedidos del catálogo recibidos'], [lista('postulaciones').length, 'oferta recibida', 'ofertas recibidas'],
    [lista('contratos_firmados').length, 'contrato firmado', 'contratos firmados'], [lista('pagos_catalogo').filter((p) => p.cobrado).length, 'pago cobrado', 'pagos cobrados'],
    [msg.total, 'mensaje en chats', 'mensajes en chats'],
  ].filter(([n]) => n > 0);
  trabajo += `<h3>Actividad de usuarios</h3><ul>${uso.length ? `<li>${esc(uso.map(([n, a, b]) => diPl(n, a, b)).join(', '))}${cobrado > 0 ? ` (cobrado: ${diEur(cobrado)})` : ''}.</li>`
    : '<li>Hoy no ha habido altas, peticiones, pedidos, ofertas ni pagos en la app.</li>'}</ul>`;
  if (gh.ok && commits.length) {
    trabajo += `<h3>Detalle de los cambios de código</h3><table class="di-tabla"><thead><tr><th>Hora</th><th>Proyecto</th><th>Cambio</th><th class="der">Archivos</th><th class="der">Líneas</th></tr></thead><tbody>
      ${commits.map((c) => `<tr><td class="ajustada">${esc(c.hora)}</td><td class="ajustada">${esc(DI_PROYECTO)}</td>
        <td><b>${esc(c.texto)}</b>${c.detalle.length ? `<span class="di-peq">${c.detalle.map(esc).join('<br>')}</span>` : ''}
          ${c.archivos && c.archivos.length ? `<span class="di-peq">${esc(c.archivos.slice(0, 8).map((f) => f.ruta.split('/').pop()).join(', '))}${c.archivos.length > 8 ? esc(` y ${c.archivos.length - 8} más`) : ''}</span>` : ''}</td>
        <td class="der">${c.archivos ? esc(c.archivos.length) : '—'}</td><td class="der">${c.archivos ? `+${diNum(c.add)} −${diNum(c.del)}` : '—'}</td></tr>`).join('')}</tbody></table>`;
  } else if (!gh.ok) {
    trabajo += '<p class="suave no-imprimir">No se han podido leer los cambios de código de GitHub (sin conexión o límite de consultas). El resto del parte sí es completo.</p>';
  }

  // ---------- 2. Qué dicen los datos (foto del estado actual) ----------
  const datosTxt = [];
  const U = E('usuarios'); if (U) datosTxt.push(`<p><b>Cuentas.</b> Hay ${esc(diPl(U.total, 'cuenta', 'cuentas'))} (${esc(diNum(U.empresas))} de empresas o subcontratas). ${U.pendientes ? `Hay <b>${esc(diPl(U.pendientes, 'cuenta pendiente', 'cuentas pendientes'))}</b> de verificar.` : 'No hay cuentas pendientes de verificar.'}${U.suspendidas ? ` ${esc(diPl(U.suspendidas, 'cuenta suspendida', 'cuentas suspendidas'))}.` : ''}</p>`);
  const O = E('obras'); if (O && Object.keys(O).length) datosTxt.push(`<p><b>Peticiones y obras.</b> Por estado: ${esc(Object.entries(O).map(([k, n]) => `${diTxt(k)} ${diNum(n)}`).join(', '))}.${E('obras_particulares') ? ` De ellas, ${esc(diNum(E('obras_particulares').total))} son de particulares.` : ''}</p>`);
  const P = E('pedidos'); if (P) datosTxt.push(`<p><b>Pedidos del catálogo.</b> ${Object.keys(P).length ? `Por estado: ${esc(Object.entries(P).map(([k, n]) => `${diTxt(k)} ${diNum(n)}`).join(', '))}.` : 'Todavía no hay pedidos.'}</p>`);
  const D = E('documentos'); if (D) datosTxt.push(`<p><b>Documentación.</b> ${Object.keys(D).length ? `Documentos por estado: ${esc(Object.entries(D).map(([k, n]) => `${diTxt(k)} ${diNum(n)}`).join(', '))}.` : 'Todavía no hay documentos subidos.'}</p>`);
  const C = E('catalogo'); if (C) datosTxt.push(`<p><b>Catálogo de particulares.</b> ${esc(diNum(C.categorias_activas))} de ${esc(diNum(C.categorias))} categorías están activas y hay ${esc(diPl(C.partidas_activas, 'partida publicada', 'partidas publicadas'))} (de ${esc(diNum(C.partidas_total))} en total).${C.categorias_activas_sin_partidas ? ` ${esc(diPl(C.categorias_activas_sin_partidas, 'categoría activa no tiene', 'categorías activas no tienen'))} partidas publicadas.` : ''}</p>`);
  const PR = E('proveedores'); if (PR) datosTxt.push(`<p><b>Directorio de proveedores.</b> ${esc(diNum(PR.publicados))} publicados de ${esc(diNum(PR.total))}.</p>`);

  // ---------- 3. Pendientes y recomendaciones (salen de los datos, no se inventan) ----------
  const pend = [];
  if (U && U.pendientes > 0) pend.push(['alta', `Verificar ${diPl(U.pendientes, 'cuenta pendiente', 'cuentas pendientes')}.`, 'Verificar las altas evita que alguien use la app sin comprobar su documentación.', 'Cuentas']);
  if (D && D.pendiente > 0) pend.push(['alta', `Revisar ${diPl(D.pendiente, 'documento pendiente', 'documentos pendientes')}.`, 'Cada documento sin revisar bloquea la verificación de su cuenta.', 'Cuentas']);
  if (P && P.en_revision > 0) pend.push(['alta', `Revisar ${diPl(P.en_revision, 'pedido del catálogo en revisión', 'pedidos del catálogo en revisión')}.`, 'El cliente espera la respuesta de Administración.', 'Pedidos']);
  if (O && ((O.en_revision || 0) + (O.pendiente_info || 0)) > 0) pend.push(['alta', `Atender ${diPl((O.en_revision || 0) + (O.pendiente_info || 0), 'petición en revisión o pendiente de información', 'peticiones en revisión o pendientes de información')}.`, 'Las peticiones no se publican hasta que Administración las revisa.', 'Peticiones']);
  if (C && C.partidas_activas === 0) pend.push(['alta', 'No hay partidas publicadas en el catálogo.', 'Sin partidas con precio, los particulares solo pueden pedir presupuesto a medida.', 'Catálogo']);
  if (C && C.categorias_activas_sin_partidas > 0) pend.push(['media', `Añadir partidas a ${diPl(C.categorias_activas_sin_partidas, 'categoría activa', 'categorías activas')} que no tienen.`, 'Mientras estén vacías solo ofrecen «pedir presupuesto a medida».', 'Catálogo']);
  if (C && C.categorias > C.categorias_activas) pend.push(['baja', `${diPl(C.categorias - C.categorias_activas, 'categoría sigue inactiva', 'categorías siguen inactivas')}.`, 'Se activan desde el panel cuando tengan partidas con precio publicadas.', 'Catálogo']);
  if (PR && PR.total > PR.publicados) pend.push(['baja', `${diPl(PR.total - PR.publicados, 'proveedor sin publicar', 'proveedores sin publicar')} en el directorio.`, 'Solo se publican con consentimiento del proveedor.', 'Directorio']);
  const etiqueta = { alta: 'Alta', media: 'Media', baja: 'Baja' };
  const pendHtml = `<table class="di-tabla"><thead><tr><th>Prioridad</th><th>Acción y motivo</th><th>Área</th><th>Abierta desde</th></tr></thead><tbody>
    ${pend.length ? pend.map(([p, a, m, z]) => `<tr><td class="ajustada"><span class="di-pri ${p}">${etiqueta[p]}</span></td><td><b>${esc(a)}</b><span class="di-peq">${esc(m)}</span></td><td>${esc(z)}</td><td class="ajustada">Este parte</td></tr>`).join('')
      : '<tr><td colspan="4">Sin pendientes detectados en los datos de la app.</td></tr>'}</tbody></table>`;

  // ---------- 4 y siguientes ----------
  const tabla = (cols, filas) => `<table class="di-tabla"><thead><tr>${cols.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
    ${filas.map((f) => `<tr>${cols.map(([, fn]) => `<td>${esc(fn(f))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const secs = [];
  secs.push(['Trabajo realizado', trabajo]);
  if (datosTxt.length) secs.push(['Qué dicen los datos', datosTxt.join('')]);
  secs.push(['Pendientes y recomendaciones de acción', pendHtml]);
  if (cambios.length) secs.push([`Cambios registrados en el catálogo, precios y comisiones (${diNum(cambiosRaw.length)})`, tabla(
    [['Hora', (g) => g.desde === g.hasta ? g.desde : `${g.desde}–${g.hasta}`], ['Qué se ha cambiado', (g) => diTabla(g.tabla)], ['Acción', (g) => diTxt(g.accion)], ['Cuántos', (g) => g.n],
      ['Quién', (g) => g.quien === 'Sistema' ? 'Proceso automático (actualización de la base de datos)' : g.quien]], cambios)]);
  const detalleUso = DI_SECCIONES.filter(([k]) => lista(k).length > 0).map(([k, t, cols]) => `<h3>${esc(t)} (${lista(k).length})</h3>${tabla(cols, lista(k))}`).join('');
  if (detalleUso) secs.push(['Detalle de la actividad de usuarios', detalleUso]);
  if (msg.total > 0) secs.push(['Mensajes en chats', `<p>${esc(diPl(msg.total, 'mensaje', 'mensajes'))} en ${esc(diPl(msg.conversaciones, 'conversación', 'conversaciones'))}${msg.automaticos ? ` (${esc(diNum(msg.automaticos))} automáticos de Administración)` : ''}. Por privacidad no se muestra su contenido.</p>`]);
  const tecnicas = DI_TECNICAS.filter(([k]) => lista(k).length > 0).map(([k, t, cols]) => `<h3>${esc(t)}</h3>${tabla(cols, lista(k))}`).join('');
  if (tecnicas) secs.push(['Registros técnicos', tecnicas]);
  const faltan = DI_SECCIONES.filter(([k]) => noDisp(k)).map(([, t]) => t);

  const kpis = [
    [gh.ok ? diNum(commits.length) : '—', 'cambios de código'], [gh.ok ? diNum(nArch) : '—', 'archivos modificados'],
    [gh.ok ? `+${diNum(sumAdd)} −${diNum(sumDel)}` : '—', 'líneas de código'], [diNum(cambiosRaw.length), 'registros del catálogo modificados'], [diNum(eventosUsuarios), 'eventos de usuarios en la app'],
  ];

  v.innerHTML = `
    <div class="cab no-imprimir"><div><h1>Diario del día</h1>
      <p class="suave">Parte diario de trabajo: lo que ha pasado en la app el día elegido y el trabajo que has subido a GitHub ese día, sin que tengas que escribir nada. Pulsa «Imprimir / Guardar PDF» y en la ventana del navegador elige «Guardar como PDF» (tamaño A4).</p></div></div>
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
      <h1>Parte diario de trabajo</h1>
      <div class="di-sub">${esc(diLargo(dia))} · ${esc(DI_ORGANIZACION)} · Responsable: ${esc(DI_RESPONSABLE)}</div>
      <div class="di-kpis">${kpis.map(([n, t]) => `<div><b>${esc(n)}</b><span>${esc(t)}</span></div>`).join('')}</div>
      ${secs.map(([t, h], i) => `<section class="di-sec"><h2>${i + 1}. ${esc(t)}</h2>${h}</section>`).join('')}
      ${faltan.length ? `<p class="suave peq no-imprimir">Secciones que esta base de datos no ha podido leer: ${esc(faltan.join(', '))}.</p>` : ''}
      <div class="di-firmas"><div><b>Responsable: ${esc(DI_RESPONSABLE)}</b><br>Fecha y firma</div><div><b>Recibido por</b><br>Fecha y firma</div></div>
      <footer class="di-pie">Parte creado por el panel de ${esc(DI_ORGANIZACION)} el ${esc(new Date(datos.generado).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}.
        Fuentes: base de datos de la app y repositorio de trabajo (GitHub). Horas de Madrid. Documento interno: contiene datos personales abreviados, guárdalo y compártelo solo con quien deba verlo.</footer>
    </article>`;

  $('#di-fecha').onchange = (e) => { if (e.target.value) location.hash = '#/diario?d=' + e.target.value; };
  $('#di-imprimir').onclick = () => {
    const antes = document.title;
    document.title = 'Parte diario ' + dia;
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
