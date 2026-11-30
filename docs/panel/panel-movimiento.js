// Panel de 3B · más movimiento: esqueletos de carga, destello al cambiar una cifra, botón de guardado con progreso y
// confirmación, filas que entran escalonadas, indicador deslizante del menú y de las pestañas, y pequeños detalles
// (interruptores con rebote, arrastrar para ordenar, avisos que parpadean).
// Solo cambia cómo se ve: no lee ni escribe datos, no cambia permisos. Si la persona tiene activado «reducir movimiento»
// en su sistema, no hace NADA. Para quitarlo, borra su línea <script src="panel-movimiento.js"> de index.html.
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var vista = document.getElementById('vista');
  if (!vista || !window.MutationObserver) return;

  var css = [
    '@keyframes pm-brilla{0%{background-position:-400px 0}100%{background-position:400px 0}}',
    '@keyframes pm-entra{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
    '@keyframes pm-destello{0%{background:rgba(10,143,214,.38);transform:scale(1.12)}60%{background:rgba(10,143,214,.12)}100%{background:transparent;transform:none}}',
    '@keyframes pm-gira{to{transform:rotate(360deg)}}',
    '@keyframes pm-verde{0%{background-color:rgba(24,121,78,.22)}100%{background-color:transparent}}',
    '@keyframes pm-sacude{0%,100%{transform:none}20%{transform:translateX(-5px)}45%{transform:translateX(5px)}70%{transform:translateX(-3px)}}',
    '@keyframes pm-pulso{0%{box-shadow:0 0 0 0 rgba(217,154,30,.55)}100%{box-shadow:0 0 0 9px rgba(217,154,30,0)}}',
    '@keyframes pm-latido{0%{box-shadow:0 0 0 0 rgba(24,121,78,.55)}100%{box-shadow:0 0 0 8px rgba(24,121,78,0)}}',
    '.pm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    // Esqueletos de carga
    '.pm-sk{padding:6px 0}.pm-sk i{display:block;height:14px;border-radius:8px;margin:12px 0;background:linear-gradient(90deg,rgba(11,31,53,.07) 25%,rgba(255,255,255,.8) 50%,rgba(11,31,53,.07) 75%);background-size:800px 100%;animation:pm-brilla 1.4s linear infinite}',
    '.pm-sk .t{width:34%;height:26px}.pm-sk .k{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}.pm-sk .k i{height:74px;border-radius:18px;margin:0}',
    '.pm-sk .f:nth-child(odd){width:96%}.pm-sk .f:nth-child(even){width:84%}',
    // Cifras que cambian
    '.pm-flash{display:inline-block;border-radius:8px;animation:pm-destello 1.1s ease-out}',
    // Botón de guardado
    '.pm-trabajando{position:relative;color:transparent!important;pointer-events:none}',
    '.pm-trabajando::after{content:"";position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2px solid rgba(255,255,255,.55);border-top-color:#fff;animation:pm-gira .7s linear infinite}',
    '.btn:not(.primario).pm-trabajando::after{border-color:rgba(11,31,53,.25);border-top-color:#0B1F35}',
    '.pm-ok{background:var(--ok,#18794E)!important;border-color:var(--ok,#18794E)!important;color:#fff!important;transition:background .2s}.pm-ok::before{content:"\\2713\\00a0"}',
    '.pm-error{animation:pm-sacude .4s ease}',
    '.pm-guardado,.pm-guardado>td{animation:pm-verde 1.3s ease-out}',
    // Filas que entran escalonadas
    '#vista tbody tr:nth-child(-n+14),#vista .cat-it:nth-child(-n+14){animation:pm-entra .35s cubic-bezier(.22,1,.36,1) backwards}',
    '#vista tbody tr:nth-child(2),#vista .cat-it:nth-child(2){animation-delay:.03s}#vista tbody tr:nth-child(3),#vista .cat-it:nth-child(3){animation-delay:.06s}',
    '#vista tbody tr:nth-child(4),#vista .cat-it:nth-child(4){animation-delay:.09s}#vista tbody tr:nth-child(5),#vista .cat-it:nth-child(5){animation-delay:.12s}',
    '#vista tbody tr:nth-child(6),#vista .cat-it:nth-child(6){animation-delay:.15s}#vista tbody tr:nth-child(n+7),#vista .cat-it:nth-child(n+7){animation-delay:.18s}',
    // Menú lateral: indicador que se desliza
    '.pm-nav{position:relative}.pm-nav a{position:relative;z-index:1}.pm-nav a.activo{background:transparent!important;box-shadow:none!important}',
    '#pm-ind{position:absolute;left:0;top:0;z-index:0;border-radius:12px;background:#0a8fd6;box-shadow:0 6px 16px rgba(10,143,214,.45);pointer-events:none;transition:transform .45s cubic-bezier(.34,1.3,.64,1),height .3s,width .3s,opacity .2s}',
    // Pestañas: subrayado que se desliza
    '.pm-tabs button.activa{border-bottom-color:transparent!important}',
    '.pm-tabind{position:absolute;bottom:0;height:2px;border-radius:2px;background:var(--tinta,#0B1F35);transition:left .35s cubic-bezier(.34,1.3,.64,1),width .35s cubic-bezier(.34,1.3,.64,1);pointer-events:none}',
    // Interruptores con rebote
    '.cat-sw:after{transition:left .3s cubic-bezier(.34,1.56,.64,1),width .15s}.cat-sw:active:after{width:19px}',
    // Arrastrar para ordenar
    '.cat-it[draggable=true]{transition:transform .2s,box-shadow .2s,opacity .2s}.cat-it.arr{opacity:.55;transform:scale(1.03) rotate(.6deg);box-shadow:0 14px 28px rgba(11,31,53,.22)}.cat-it.sobre{transform:translateY(5px)}',
    // Avisos pendientes
    '.pm-pulso{animation:pm-pulso 1.6s ease-out 3}',
    '.cat-estado:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--mal,#B42318)}.cat-estado.on:before{background:var(--ok,#18794E);animation:pm-latido 2s ease-out infinite}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'pm-css'; st.textContent = css; document.head.appendChild(st);

  // ---- 1) Esqueletos de carga ----
  function esqueletos() {
    document.querySelectorAll('.cargando:not([data-sk])').forEach(function (e) {
      if (!/^\s*Cargando/i.test(e.textContent)) return;
      e.setAttribute('data-sk', '1'); e.setAttribute('aria-busy', 'true');
      var grande = e.parentElement && e.parentElement.id === 'vista';
      e.innerHTML = '<span class="pm-sr">Cargando…</span><div class="pm-sk" aria-hidden="true">' + (grande ? '<i class="t"></i><div class="k"><i></i><i></i><i></i><i></i></div>' : '') +
        '<i class="f"></i><i class="f"></i><i class="f"></i><i class="f"></i>' + (grande ? '<i class="f"></i>' : '') + '</div>';
      e.style.padding = grande ? '8px 0' : '4px 0';
    });
  }

  // ---- 2) Destello cuando una cifra cambia respecto a la última vez que se vio ----
  var vistos = {};
  function cifras() {
    vista.querySelectorAll('.resumen b, .kpis b, .pc-kpi b').forEach(function (b) {
      if (b.hasAttribute('data-pm')) return; b.setAttribute('data-pm', '1');
      var et = (b.parentElement ? b.parentElement.textContent : '').replace(b.textContent, '').trim().slice(0, 40);
      var clave = location.hash.split('?')[0] + '|' + et;
      setTimeout(function () { // espera a que termine la cuenta animada
        if (!document.body.contains(b)) return; var v = b.textContent.trim();
        if (clave in vistos && vistos[clave] !== v) { b.classList.remove('pm-flash'); void b.offsetWidth; b.classList.add('pm-flash'); }
        vistos[clave] = v;
      }, 950);
    });
  }

  // ---- 3) Botones de guardado: progreso, confirmación o sacudida si falla ----
  var RE_ACCION = /^\s*(guardar|aplicar|publicar|enviar|crear|marcar|aprobar|rechazar|importar|añadir|anadir|confirmar|duplicar)/i;
  var ultimo = null;
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if (!b || !RE_ACCION.test(b.textContent)) return;
    ultimo = { b: b, t: Date.now() };
    setTimeout(function () { // solo hay «progreso» si el panel deshabilita el botón mientras trabaja
      if (!ultimo || ultimo.b !== b || !document.body.contains(b) || !b.disabled) return;
      b.classList.add('pm-trabajando');
      var o = new MutationObserver(function () { if (!b.disabled || !document.body.contains(b)) { b.classList.remove('pm-trabajando'); o.disconnect(); } });
      o.observe(b, { attributes: true, attributeFilter: ['disabled'] });
      setTimeout(function () { b.classList.remove('pm-trabajando'); o.disconnect(); }, 12000);
    }, 140);
  }, true);
  var avisoEl = document.getElementById('aviso');
  if (avisoEl) new MutationObserver(function () {
    if (avisoEl.classList.contains('hidden') || !ultimo || Date.now() - ultimo.t > 12000) return;
    var b = ultimo.b, error = avisoEl.classList.contains('error'); ultimo = null;
    if (!document.body.contains(b)) b = b.id ? document.getElementById(b.id) : null; // el panel suele repintar el botón al guardar
    if (!b) return;
    b.classList.remove('pm-trabajando');
    if (error) { b.classList.remove('pm-error'); void b.offsetWidth; b.classList.add('pm-error'); setTimeout(function () { b.classList.remove('pm-error'); }, 500); return; }
    var fila = b.closest('tr, .cat-it, [data-pid], .panel');
    b.classList.add('pm-ok'); setTimeout(function () { b.classList.remove('pm-ok'); }, 1300);
    if (fila) { fila.classList.remove('pm-guardado'); void fila.offsetWidth; fila.classList.add('pm-guardado'); setTimeout(function () { fila.classList.remove('pm-guardado'); }, 1400); }
  }).observe(avisoEl, { attributes: true, attributeFilter: ['class'] });

  // ---- 4) Menú lateral: el fondo azul se desliza de una sección a otra ----
  var menuListo = false;
  function menu() {
    var nav = document.querySelector('#lateral nav'); if (!nav) return;
    var a = nav.querySelector('a.activo'), ind = document.getElementById('pm-ind');
    if (!a || !a.offsetHeight) { if (ind) ind.style.opacity = '0'; return; }
    if (!ind) { ind = document.createElement('span'); ind.id = 'pm-ind'; ind.setAttribute('aria-hidden', 'true'); nav.insertBefore(ind, nav.firstChild); nav.classList.add('pm-nav'); menuListo = false; }
    if (!menuListo) ind.style.transition = 'none';
    ind.style.opacity = '1'; ind.style.width = a.offsetWidth + 'px'; ind.style.height = a.offsetHeight + 'px';
    ind.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
    if (!menuListo) { void ind.offsetWidth; ind.style.transition = ''; menuListo = true; }
  }

  // ---- 5) Pestañas: el subrayado se desliza (también cuando la pestaña se vuelve a pintar) ----
  var posTabs = new WeakMap();
  function pestanas() {
    document.querySelectorAll('.pestanas').forEach(function (c) {
      var b = c.querySelector('button.activa'); if (!b) return;
      if (getComputedStyle(c).position === 'static') c.style.position = 'relative';
      c.classList.add('pm-tabs');
      var ind = c.querySelector('.pm-tabind'), prev = posTabs.get(c);
      if (!ind) {
        ind = document.createElement('span'); ind.className = 'pm-tabind'; ind.setAttribute('aria-hidden', 'true'); ind.style.transition = 'none';
        ind.style.left = (prev ? prev.l : b.offsetLeft) + 'px'; ind.style.width = (prev ? prev.w : b.offsetWidth) + 'px'; c.appendChild(ind); void ind.offsetWidth; ind.style.transition = '';
      }
      ind.style.left = b.offsetLeft + 'px'; ind.style.width = b.offsetWidth + 'px'; posTabs.set(c, { l: b.offsetLeft, w: b.offsetWidth });
    });
  }

  // ---- 6) Avisos pendientes: «Nuevo» late unas veces para que se vea ----
  function pildoras() {
    vista.querySelectorAll('.e.aviso:not([data-pm])').forEach(function (e) { e.setAttribute('data-pm', '1'); if (/^\s*nuevo/i.test(e.textContent)) e.classList.add('pm-pulso'); });
  }

  var pend = false;
  function barrer() { pend = false; esqueletos(); cifras(); pestanas(); menu(); pildoras(); }
  function programar() { if (!pend) { pend = true; requestAnimationFrame(barrer); } }
  new MutationObserver(programar).observe(vista, { childList: true, subtree: true });
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t.matches && (t.matches('.pestanas button') || t.matches('#lateral nav a'))) { programar(); return; } }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  window.addEventListener('resize', programar);
  window.addEventListener('hashchange', programar);
  programar();
})();