// Dudas de Bibo: qué temas se consultan, cuáles no resuelven la duda y qué preguntan quienes deciden compartirla. Requiere la migración 0119.
//  · Los temas solo llevan contadores: ni texto ni cuenta. Las preguntas compartidas son anónimas y solo existen si la persona activó «Ayudar a mejorar Bibo».
//  · No hay borrado automático: las preguntas se descartan a mano, una a una. El plazo de conservación y el texto del consentimiento están pendientes de validar con un profesional.
//  · «Crear respuesta» no cambia la app: las respuestas de Bibo están escritas en la propia app. Aquí se marca como atendida cuando ya está en una versión publicada.
// Se carga después del script principal: <script src="panel-bibo.js"></script>
(function () {
  const NOMBRES = {"pedido": "¿Cómo hago un pedido?", "materiales": "¿Qué es «con materiales» y «sin materiales»?", "estados": "¿Qué significa «En revisión»?", "cancelar": "¿Puedo cancelar un pedido?", "guardado": "¿Se guarda mi pedido si cierro la app?", "favoritos": "¿Cómo guardo mis favoritos?", "fotos": "¿Para qué sirven las fotos?", "obra": "¿Qué datos de la obra tengo que poner?", "otro": "Lo que necesito no está en el catálogo", "proveedores": "¿Cómo contacto con un proveedor?", "sin_boton": "¿Por qué no veo el botón de llamar?", "buscar": "¿Cómo busco una partida?", "precio": "¿El precio es definitivo?", "pago": "¿Cómo se paga?", "plazo_obra": "¿Cuándo se haría mi obra?", "pr_precio_obra": "¿Quién pone el precio de una obra?", "ob_visita": "¿Cómo funciona la visita técnica?", "ob_fechas": "¿Dónde veo las fechas de mi obra?", "ob_cambio_fecha": "¿Quién cambia las fechas de una obra?", "ob_valorar": "¿Cómo valoro una obra?", "ob_resenas": "¿Las reseñas son de verdad?", "of_cierre": "¿Qué pasa cuando se cierra el plazo de una obra?", "of_comparar": "¿Cómo comparo las ofertas de mi obra?", "of_adjudicar": "¿Cómo adjudico una obra?", "of_barata": "¿Tengo que elegir la oferta más barata?", "ag_que": "¿Qué es la Agenda?", "ag_crear": "¿Cómo creo un recordatorio?", "ag_borrar": "¿Cómo borro un recordatorio?", "ag_ajustes": "¿Cómo elijo qué recordatorios recibo?", "ag_noaviso": "¿Por qué no me llegan los recordatorios?", "ag_importes": "¿Los avisos enseñan importes o datos personales?", "av_campana": "¿Dónde veo mis avisos?", "av_ajustes": "¿Cómo elijo qué avisos recibo?", "av_novedades": "¿Cómo activo las novedades de 3B Conecta?", "general": "¿Cómo funciona la app?", "mensajes": "¿Cómo hablo con Administración?", "cuenta": "¿Por qué mi cuenta no está verificada?", "perfil": "¿Dónde cambio mis datos?", "cu_contacto": "¿Se ven mi teléfono o mi correo?", "do_privados": "¿Quién ve mis documentos?", "legal": "¿Y si tengo un problema con un proveedor?", "se_datos": "¿Qué datos no debo escribir?", "se_bibo": "¿Bibo guarda lo que escribo?", "se_ia": "¿Bibo usa inteligencia artificial?", "se_pide": "¿Y si alguien me pide mi contraseña o un pago fuera de la app?", "se_borrar": "¿Cómo borro mi cuenta y mis datos?", "ob_visita_tecnico": "¿Dónde veo mis visitas?", "do_donde": "¿Dónde subo mis documentos?", "do_estados": "¿Qué significa «pendiente», «aprobado» o «rechazado»?", "do_caducidad": "¿Cuándo me avisan de que un documento caduca?", "do_renovar": "¿Cómo renuevo un documento caducado?", "of_enviar": "¿Cómo envío una oferta a una obra?", "of_iva": "¿El importe de mi oferta lleva IVA?", "of_detalles": "¿Qué detalles puedo añadir a mi oferta?", "of_editar": "¿Puedo cambiar mi oferta después de enviarla?", "of_estado": "¿Qué significa «Enviada», «En revisión», «Aceptada» y «Rechazada»?", "cu_pp": "¿Qué es mi perfil público?", "cu_pp_rev": "¿Por qué mi perfil público está «en revisión»?", "cu_pp_web": "¿Aparece mi perfil en la web?", "cu_trabajadores": "¿Cómo añado a mis trabajadores?", "sin_respuesta": "Preguntas sin respuesta (Bibo no las ha entendido)"};
  let temas = [];
  let preguntas = [];
  let vista = 'mas';

  const nombre = (id) => NOMBRES[id] || id;
  const pct = (v) => (v === null || v === undefined ? null : Number(v));
  const marcaPct = (p) => (p === null ? '<span class="sub">Sin valoraciones</span>' : marca([p >= 80 ? 'ok' : p >= 60 ? 'aviso' : 'mal', p + ' %']));
  const dia = (f) => { const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleDateString('es-ES'); };

  window.vistaBibo = async function (v) {
    v.innerHTML = `<div class="cab"><div><h1>Dudas de Bibo</h1><p class="suave">Qué temas se consultan más y qué preguntan las personas que no encuentran respuesta. Solo vemos las preguntas que alguien ha decidido compartir, sin nombre ni cuenta.</p></div></div>
      <div class="herramientas"><select id="bb-vista" aria-label="Vista"><option value="mas">Más consultados</option><option value="peor">Peor valorados</option><option value="preg">Preguntas compartidas</option></select>
      <select id="bb-dias" aria-label="Periodo"><option value="30">Últimos 30 días</option><option value="7">Últimos 7 días</option><option value="90">Últimos 90 días</option></select></div>
      <div class="panel" id="bb-lista"></div>`;
    $('#bb-vista').value = vista;
    $('#bb-vista').addEventListener('input', () => { vista = $('#bb-vista').value; pintar(); });
    $('#bb-dias').addEventListener('input', cargar);
    await cargar();
  };

  async function cargar() {
    try {
      temas = (await rpc('panel_bibo_temas', { p_dias: Number($('#bb-dias').value) })) || [];
      preguntas = (await rpc('panel_bibo_preguntas', { p_estado: 'todas' })) || [];
    } catch (e) {
      $('#bb-lista').innerHTML = `<div class="vacio">No se han podido cargar los datos. ¿Has ejecutado la migración 0119? (${esc(mensajeError(e))})</div>`; return;
    }
    window.__biboPreguntas = preguntas;
    const nuevas = preguntas.filter((p) => p.estado === 'nueva').length;
    $('#bb-vista').querySelector('option[value="preg"]').textContent = `Preguntas compartidas (${nuevas})`;
    pintar();
  }

  function pintar() {
    if (vista === 'preg') return pintarPreguntas();
    let filas = temas.filter((t) => t.tema !== 'sin_respuesta');
    const sin = temas.find((t) => t.tema === 'sin_respuesta');
    if (vista === 'peor') filas = filas.filter((t) => Number(t.ayudo) + Number(t.no_ayudo) >= 3).sort((a, b) => Number(a.pct_ayudo) - Number(b.pct_ayudo));
    $('#bb-lista').innerHTML = (sin ? `<div class="sub" style="padding:10px 14px">Preguntas que Bibo no ha entendido en este periodo: <b>${Number(sin.consultas)}</b>. Las que la gente decide compartir salen en «Preguntas compartidas».</div>` : '') +
      htmlTabla('bibo-temas', [
        { t: 'Tema', f: (r) => `<b>${esc(nombre(r.tema))}</b>`, s: (r) => nombre(r.tema).toLowerCase() },
        { t: 'Consultas', f: (r) => String(Number(r.consultas)), s: (r) => Number(r.consultas) },
        { t: 'Les sirvió', f: (r) => marcaPct(pct(r.pct_ayudo)), s: (r) => (pct(r.pct_ayudo) === null ? -1 : pct(r.pct_ayudo)) },
        { t: 'Valoraciones', f: (r) => `${Number(r.ayudo)} sí · ${Number(r.no_ayudo)} no` },
      ], filas, vista === 'peor' ? 'Aún no hay temas con al menos 3 valoraciones.' : 'Todavía no hay consultas en este periodo.');
  }

  function pintarPreguntas() {
    const filas = preguntas.filter((p) => p.estado === 'nueva');
    $('#bb-lista').innerHTML = htmlTabla('bibo-preg', [
      { t: 'Pregunta', f: (r) => `«${esc(r.texto)}»`, s: (r) => String(r.texto).toLowerCase() },
      { t: 'Veces', f: (r) => (Number(r.veces) > 1 ? marca(['azul', Number(r.veces) + ' parecidas']) : '1'), s: (r) => Number(r.veces) },
      { t: 'Último día', f: (r) => dia(r.ultimo_dia), s: (r) => r.ultimo_dia },
      { t: '', cls: 'acc', f: (r) => `<button class="btn peq" data-act="bb-crear" data-id="${esc(r.id)}">Crear respuesta</button> <button class="btn peq mal" data-act="bb-descartar" data-id="${esc(r.id)}">Descartar</button>` },
    ], filas, 'No hay preguntas compartidas pendientes.') +
      '<div class="sub" style="padding:10px 14px">Las preguntas se descartan a mano, una a una. No hay borrado automático hasta validar el plazo con un profesional. Quien quiere que le conteste una persona escribe por el chat de soporte, no aquí.</div>';
  }

  function crear(r) {
    abrirVentana(`<h2>Crear respuesta</h2>
      <div class="panel" style="padding:12px">«${esc(r.texto)}»</div>
      <p class="suave" style="margin-top:10px">Las respuestas de Bibo están escritas en la app (asistenteLocal.ts). Añade un tema nuevo con esta duda y, cuando la versión con la respuesta esté publicada, márcala como atendida. Si alguien la vuelve a compartir, volverá a aparecer como nueva.</p>
      <div class="pie-modal" style="gap:8px"><button class="btn" data-cerrar>Cerrar</button><button class="btn primario" id="v-ok">Marcar como atendida</button></div>`, 520);
    $('[data-cerrar]').onclick = cerrarVentana;
    $('#v-ok').onclick = async () => {
      $('#v-ok').disabled = true;
      try { await rpc('panel_bibo_pregunta_accion', { p_id: r.id, p_accion: 'atendida' }); cerrarVentana(); aviso('Pregunta atendida.'); await cargar(); }
      catch (err) { $('#v-ok').disabled = false; errorVentana(err); }
    };
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act^="bb-"]'); if (!b) return;
    const r = (window.__biboPreguntas || []).find((x) => x.id === b.dataset.id); if (!r) return;
    if (b.dataset.act === 'bb-crear') crear(r);
    else if (b.dataset.act === 'bb-descartar') {
      confirmarVentana('Descartar pregunta', 'Se borra esta pregunta. No se puede deshacer.', 'Descartar', 'mal',
        async () => { await rpc('panel_bibo_pregunta_accion', { p_id: r.id, p_accion: 'descartar' }); },
        'Pregunta descartada.');
    }
  });
})();