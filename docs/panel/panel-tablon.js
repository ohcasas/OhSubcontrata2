// Tablón del panel: dos pestañas.
//  · «Novedades e inspiración»: el equipo publica obras realizadas, consejos y novedades (con imágenes). Requiere la migración 0112.
//  · «Publicaciones de cuentas»: lo que publican las cuentas en el Tablón; aquí se quita lo que no deba estar.
// Se carga después del script principal para sustituir la vista del Tablón: <script src="panel-tablon.js"></script>
(function () {
  const TIPOS = { obra: ['Obra realizada', 'ok'], consejo: ['Consejo', 'azul'], novedad: ['Novedad', 'aviso'] };
  const MAX_IMG = 6;
  const BUCKET = 'contenidos-3b';
  let pestana = 'contenidos';
  let lista = [];
  let edicion = null; // { id, imgs: [{ruta, url, archivo}], quitar: [] }

  const urlImg = (ruta) => sb.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
  const fechaCorta = (f) => { const d = new Date(String(f) + 'T00:00:00'); return isNaN(d) ? '—' : d.toLocaleDateString('es-ES'); };
  const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  window.vistaTablon = async function (v) {
    v.innerHTML = `<div class="cab"><div><h1>Tablón</h1><p class="suave">Novedades e inspiración para la app, y lo que publican las cuentas.</p></div>
      <div id="tb-accion"></div></div>
      <div class="herramientas" role="tablist"><button class="btn ${pestana === 'contenidos' ? 'primario' : ''}" role="tab" aria-selected="${pestana === 'contenidos'}" data-act="tb-pestana" data-p="contenidos">Novedades e inspiración</button>
      <button class="btn ${pestana === 'cuentas' ? 'primario' : ''}" role="tab" aria-selected="${pestana === 'cuentas'}" data-act="tb-pestana" data-p="cuentas">Publicaciones de cuentas</button></div>
      <div id="tb-cuerpo"></div>`;
    if (pestana === 'contenidos') await pintarContenidos(); else await pintarCuentas();
  };

  // ───────── Novedades e inspiración ─────────
  async function pintarContenidos() {
    $('#tb-accion').innerHTML = '<button class="btn primario" data-act="ct-nuevo">Nuevo contenido</button>';
    const cuerpo = $('#tb-cuerpo');
    try { lista = (await rpc('panel_contenidos_listar')) || []; }
    catch (e) {
      cuerpo.innerHTML = `<div class="panel"><div class="vacio">No se han podido cargar los contenidos. ¿Has ejecutado la migración 0112? (${esc(mensajeError(e))})</div></div>`; return;
    }
    window.__contenidos = lista;
    cuerpo.innerHTML = `<div class="herramientas"><select id="ct-tipo" aria-label="Tipo"><option value="">Todo (${lista.length})</option>${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}">${esc(t[0])}</option>`).join('')}</select></div><div class="panel" id="ct-lista"></div>`;
    const pintar = () => {
      const t = $('#ct-tipo').value;
      const filas = lista.filter((c) => !t || c.tipo === t);
      $('#ct-lista').innerHTML = htmlTabla('contenidos3b', [
        { t: 'Imagen', f: (c) => c.imagenes && c.imagenes.length ? `<img src="${esc(urlImg(c.imagenes[0]))}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:8px;display:block">` : '<span class="sub">Sin imagen</span>' },
        { t: 'Tipo', f: (c) => marca(TIPOS[c.tipo] ? [TIPOS[c.tipo][1], TIPOS[c.tipo][0]] : null) },
        { t: 'Contenido', f: (c) => `<b>${esc(c.titulo)}</b><span class="sub">${esc(c.categoria || '')}</span>`, s: (c) => String(c.titulo).toLowerCase() },
        { t: 'Fecha', f: (c) => fechaCorta(c.fecha), s: (c) => c.fecha },
        { t: 'Estado', f: (c) => marca(c.publicado ? ['ok', 'Publicado'] : ['neutro', 'Borrador']) + (c.publicar_en_web ? ' ' + marca(['azul', 'Web (pendiente)']) : '') },
        { t: '', cls: 'acc', f: (c) => `<button class="btn peq" data-act="ct-editar" data-id="${esc(c.id)}">Editar</button> <button class="btn peq" data-act="ct-alternar" data-id="${esc(c.id)}">${c.publicado ? 'Ocultar' : 'Publicar'}</button> <button class="btn peq mal" data-act="ct-borrar" data-id="${esc(c.id)}">Eliminar</button>` }
      ], filas, lista.length ? 'Nada de este tipo.' : 'Todavía no hay contenidos. Pulsa «Nuevo contenido» para crear el primero: una obra realizada, un consejo o una novedad.');
    };
    $('#ct-tipo').addEventListener('input', pintar); pintar();
  }

  function comprimir(archivo) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(archivo); const img = new Image();
      img.onload = () => {
        const r = Math.min(1, 1600 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * r)), h = Math.max(1, Math.round(img.height * r));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        // Al redibujarla se quitan los datos ocultos de la foto (como la ubicación)
        c.toBlob((b) => (b ? ok(b) : ko(new Error('No se ha podido preparar la imagen.'))), 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('No se puede leer esa imagen. Usa JPG, PNG o WebP.')); };
      img.src = url;
    });
  }

  function pintarMiniaturas() {
    const box = $('#ct-imgs'); if (!box) return;
    box.innerHTML = edicion.imgs.map((m, i) => `<div style="position:relative;width:104px">
      <img src="${esc(m.url)}" alt="Imagen ${i + 1}" style="width:104px;height:72px;object-fit:cover;border-radius:10px;display:block;border:1px solid var(--linea)">
      <div style="display:flex;gap:4px;margin-top:4px">${i === 0 ? '<span class="sub" style="flex:1">Portada</span>' : `<button type="button" class="btn peq" data-act="ct-portada" data-i="${i}" style="flex:1">Portada</button>`}<button type="button" class="btn peq mal" data-act="ct-quitar-img" data-i="${i}" aria-label="Quitar imagen ${i + 1}">✕</button></div></div>`).join('')
      || '<span class="sub">Sin imágenes</span>';
    $('#ct-anadir').disabled = edicion.imgs.length >= MAX_IMG;
  }

  function ventanaContenido(c) {
    const nuevo = !c;
    edicion = { id: c ? c.id : null, imgs: (c ? c.imagenes : []).map((r) => ({ ruta: r, url: urlImg(r) })), quitar: [] };
    abrirVentana(`<h2>${nuevo ? 'Nuevo contenido' : 'Editar contenido'}</h2>
      <p class="suave">Lo verán todas las cuentas de la app. No pongas datos personales ni precios que no estén confirmados.</p>
      <label class="campo" for="ct-t-tipo">Tipo</label><select id="ct-t-tipo"><option value="obra">Obra realizada</option><option value="consejo">Consejo o guía</option><option value="novedad">Novedad de la app</option></select>
      <label class="campo" for="ct-t-titulo">Título</label><input type="text" id="ct-t-titulo" maxlength="120" />
      <label class="campo" for="ct-t-texto">Texto</label><textarea id="ct-t-texto" rows="6" maxlength="4000"></textarea>
      <label class="campo" for="ct-t-cat">Categoría (opcional)</label><input type="text" id="ct-t-cat" maxlength="60" placeholder="Por ejemplo: Baños" />
      <label class="campo" for="ct-t-fecha">Fecha</label><input type="date" id="ct-t-fecha" />
      <div class="campo" style="font-weight:600">Imágenes (hasta ${MAX_IMG}; la primera es la portada)</div>
      <div id="ct-imgs" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px"></div>
      <div style="margin-top:8px"><input type="file" id="ct-file" accept="image/jpeg,image/png,image/webp" multiple hidden /><button type="button" class="btn" id="ct-anadir">Añadir imágenes</button> <span class="sub">Se reducen y se les quitan los datos ocultos (como la ubicación).</span></div>
      <label style="display:block;margin-top:14px"><input type="checkbox" id="ct-t-cons" /> Tengo permiso para publicar estas imágenes y no se ve a nadie reconocible, ni documentos, matrículas o direcciones exactas.</label>
      <label style="display:block;margin-top:10px"><input type="checkbox" id="ct-t-pub" /> Publicar en la app (si no lo marcas, queda como borrador)</label>
      <label style="display:block;margin-top:10px"><input type="checkbox" id="ct-t-web" /> Marcar para la web <span class="sub">(la web todavía no está conectada: esto no publica nada fuera de la app)</span></label>
      ${pieVentana(nuevo ? 'Guardar' : 'Guardar cambios', 'primario')}`, 640);
    $('#ct-t-tipo').value = c ? c.tipo : 'obra';
    $('#ct-t-titulo').value = c ? c.titulo : '';
    $('#ct-t-texto').value = c ? (c.texto || '') : '';
    $('#ct-t-cat').value = c ? (c.categoria || '') : '';
    $('#ct-t-fecha').value = c ? c.fecha : hoy();
    $('#ct-t-cons').checked = c ? !!c.consentimiento_imagenes : false;
    $('#ct-t-pub').checked = c ? !!c.publicado : false;
    $('#ct-t-web').checked = c ? !!c.publicar_en_web : false;
    pintarMiniaturas();
    $('[data-cerrar]').onclick = cerrarVentana;
    $('#ct-anadir').onclick = () => $('#ct-file').click();
    $('#ct-file').onchange = async (ev) => {
      const archivos = [...ev.target.files]; ev.target.value = '';
      for (const a of archivos) {
        if (edicion.imgs.length >= MAX_IMG) { errorVentana('Como máximo ' + MAX_IMG + ' imágenes.'); break; }
        if (!/^image\/(jpeg|png|webp)$/.test(a.type)) { errorVentana('Solo JPG, PNG o WebP.'); continue; }
        if (a.size > 25 * 1024 * 1024) { errorVentana('Esa imagen pesa demasiado (máximo 25 MB).'); continue; }
        try { const blob = await comprimir(a); edicion.imgs.push({ blob, url: URL.createObjectURL(blob) }); }
        catch (e) { errorVentana(e); }
      }
      pintarMiniaturas();
    };
    $('#v-ok').onclick = guardarContenido;
  }

  async function guardarContenido() {
    const titulo = $('#ct-t-titulo').value.trim();
    if (titulo.length < 3) return errorVentana('Escribe un título de al menos 3 letras.');
    if (edicion.imgs.length && !$('#ct-t-cons').checked) return errorVentana('Confirma que tienes permiso para publicar las imágenes.');
    $('#v-ok').disabled = true;
    const subidas = [];
    try {
      const carpeta = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : null;
      if (edicion.imgs.some((m) => m.blob) && !carpeta) throw new Error('Este navegador no puede preparar las imágenes. Prueba con otro.');
      const rutas = [];
      let n = 0;
      for (const m of edicion.imgs) {
        if (m.ruta) { rutas.push(m.ruta); continue; }
        const ruta = `${carpeta}/${++n}-${Date.now().toString(36)}.jpg`;
        const { error } = await sb.storage.from(BUCKET).upload(ruta, m.blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw error;
        subidas.push(ruta); rutas.push(ruta);
      }
      await rpc('panel_contenido_guardar', {
        p_id: edicion.id, p_tipo: $('#ct-t-tipo').value, p_titulo: titulo, p_texto: $('#ct-t-texto').value, p_categoria: $('#ct-t-cat').value,
        p_imagenes: rutas, p_consentimiento: $('#ct-t-cons').checked, p_publicado: $('#ct-t-pub').checked, p_web: $('#ct-t-web').checked, p_fecha: $('#ct-t-fecha').value || null
      });
      if (edicion.quitar.length) await sb.storage.from(BUCKET).remove(edicion.quitar).catch(() => {});
      cerrarVentana(); aviso('Contenido guardado.'); enrutar();
    } catch (err) {
      if (subidas.length) await sb.storage.from(BUCKET).remove(subidas).catch(() => {});
      $('#v-ok').disabled = false; errorVentana(err);
    }
  }

  // ───────── Publicaciones de cuentas (moderación, como antes) ─────────
  async function pintarCuentas() {
    $('#tb-accion').innerHTML = '';
    const { data, error } = await sb.from('publicaciones_tablon').select('id, tipo, titulo, descripcion, categoria, created_at, profiles(nombre_completo, role)').order('created_at', { ascending: false });
    if (error) throw error;
    const todas = data || []; window.__tablon = todas;
    $('#tb-cuerpo').innerHTML = `<div class="herramientas"><input type="search" id="tb-texto" placeholder="Buscar en el Tablón" aria-label="Buscar" />
      <select id="tb-tipo" aria-label="Tipo"><option value="">Todo (${todas.length})</option><option value="necesidad">Necesidades</option><option value="aviso">Avisos</option></select></div>
      <div class="panel" id="tb-lista"></div>`;
    const pintar = () => {
      const t = $('#tb-texto').value, tipo = $('#tb-tipo').value;
      const filas = todas.filter((p) => (!tipo || p.tipo === tipo) && coincide(t, p.titulo, p.descripcion, p.categoria, p.profiles && p.profiles.nombre_completo));
      $('#tb-lista').innerHTML = htmlTabla('tablon', [
        { t: 'Fecha', f: (p) => fecha(p.created_at), s: (p) => p.created_at },
        { t: 'Tipo', f: (p) => marca(p.tipo === 'aviso' ? ['aviso', 'Aviso'] : ['azul', 'Necesidad']) },
        { t: 'Publicación', f: (p) => `<b>${esc(p.titulo)}</b><span class="sub">${esc(p.descripcion || '')}</span>` },
        { t: 'Categoría', f: (p) => esc(p.categoria || '—') },
        { t: 'Publicó', f: (p) => `${esc((p.profiles && p.profiles.nombre_completo) || '—')}<span class="sub">${esc(etiqPerfil(p.profiles && p.profiles.role))}</span>` },
        { t: '', cls: 'acc', f: (p) => `<button class="btn peq mal" data-act="rd-quitar-post" data-id="${esc(p.id)}">Quitar</button>` }
      ], filas, todas.length ? 'Nada coincide con la búsqueda.' : 'No hay nada publicado en el Tablón.');
    };
    ['tb-texto', 'tb-tipo'].forEach((id) => $('#' + id).addEventListener('input', pintar)); pintar();
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act^="tb-"], [data-act^="ct-"]'); if (!b) return;
    const a = b.dataset.act, c = (window.__contenidos || []).find((x) => x.id === b.dataset.id);
    if (a === 'tb-pestana') { pestana = b.dataset.p; enrutar(); }
    else if (a === 'ct-nuevo') ventanaContenido(null);
    else if (a === 'ct-editar' && c) ventanaContenido(c);
    else if (a === 'ct-alternar' && c) {
      confirmarVentana(c.publicado ? 'Ocultar contenido' : 'Publicar contenido', c.publicado ? `«${esc(c.titulo)}» dejará de verse en la app.` : `«${esc(c.titulo)}» se verá en la app para todas las cuentas.`, c.publicado ? 'Ocultar' : 'Publicar', c.publicado ? 'mal' : 'primario',
        async () => { await rpc('panel_contenido_guardar', { p_id: c.id, p_tipo: c.tipo, p_titulo: c.titulo, p_texto: c.texto, p_categoria: c.categoria, p_imagenes: c.imagenes, p_consentimiento: c.consentimiento_imagenes, p_publicado: !c.publicado, p_web: c.publicar_en_web, p_fecha: c.fecha }); },
        c.publicado ? 'Contenido oculto.' : 'Contenido publicado.');
    }
    else if (a === 'ct-borrar' && c) {
      confirmarVentana('Eliminar contenido', `¿Eliminar «${esc(c.titulo)}»? Se borra también sus imágenes y no se puede deshacer.`, 'Eliminar', 'mal',
        async () => { const rutas = await rpc('panel_contenido_eliminar', { p_id: c.id }); if (rutas && rutas.length) await sb.storage.from(BUCKET).remove(rutas).catch(() => {}); }, 'Contenido eliminado.');
    }
    else if (a === 'ct-quitar-img' && edicion) { const i = +b.dataset.i; const m = edicion.imgs.splice(i, 1)[0]; if (m && m.ruta) edicion.quitar.push(m.ruta); pintarMiniaturas(); }
    else if (a === 'ct-portada' && edicion) { const i = +b.dataset.i; const m = edicion.imgs.splice(i, 1)[0]; if (m) edicion.imgs.unshift(m); pintarMiniaturas(); }
  });
})();