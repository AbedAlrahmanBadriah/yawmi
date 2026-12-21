'use strict';
/* Yawmi animation layer — Motion (js/motion.js) springs.
   Everything degrades gracefully: no Motion or prefers-reduced-motion
   means the app behaves exactly as before, just without spring motion. */
var YawmiAnim = (function () {
  var M = window.Motion || null;
  var reduced = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var ok = !!(M && M.animate && !reduced);

  /* ---- Progress bars: spring width from the last shown value.
     Re-renders replace the bar node, so the current value is tracked
     per bar and the spring resumes from it instead of snapping. ---- */
  var barState = {};
  function progress() {
    if (!ok) return;
    document.querySelectorAll('.progress > div').forEach(function (bar, i) {
      var target = parseFloat(bar.style.width);
      if (isNaN(target)) return;
      var host = bar.closest('[id]');
      var key = bar.id || (host ? host.id : 'bar' + i);
      var st = barState[key] || (barState[key] = { value: 0 });
      var from = st.value;
      if (Math.abs(from - target) < 0.5) {
        bar.style.width = target + '%'; st.value = target; return;
      }
      bar.style.width = from + '%';
      M.animate(bar, { width: [from + '%', target + '%'] },
        { type: 'spring', stiffness: 120, damping: 24,
          onUpdate: function () {
            var v = parseFloat(bar.style.width);
            if (!isNaN(v)) st.value = v;
          } });
    });
  }

  /* ---- Task/goal/step toggle: check pop + row fade, then re-render ---- */
  function toggleFx(el, done, render) {
    if (!ok || !el || !el.isConnected) { render(); return; }
    var row = el.closest('.task');
    el.textContent = done ? '✓' : '';
    if (row) row.classList.toggle('is-done', done);
    M.animate(el, { scale: [1, 1.3, 1] },
      { duration: 0.45, ease: [0.34, 1.8, 0.5, 1] });
    if (row) {
      M.animate(row, { opacity: done ? [1, 0.55] : [0.55, 1] },
        { duration: 0.4, ease: 'easeOut' });
    }
    setTimeout(render, 430);
  }

  /* ---- Entrance: staggered gentle spring rise of page sections ---- */
  function entrance() {
    var els = document.querySelectorAll('main > *');
    if (!els.length) return;
    els.forEach(function (el) { el.style.opacity = '0'; });
    var controls = M.animate(els, { opacity: [0, 1], y: [14, 0] },
      { type: 'spring', stiffness: 170, damping: 26,
        delay: M.stagger(0.07, { startDelay: 0.04 }) });
    var cleaned = false;
    function clean() {
      if (cleaned) return; cleaned = true;
      els.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }
    if (controls && controls.finished) controls.finished.then(clean).catch(clean);
    setTimeout(clean, 2000);
  }

  /* ---- Tab bar: black pill springs from the previous tab to the active one.
     Pages are separate documents, so the previous tab index is kept in
     sessionStorage (stored on each page load, read on the next). ---- */
  function initPill() {
    var bar = document.querySelector('.tab-bar');
    if (!bar || !M) return;
    var tabs = Array.prototype.slice.call(bar.querySelectorAll('.tab'));
    var active = bar.querySelector('.tab.is-active');
    if (!active) return;
    var pill = document.createElement('span');
    pill.className = 'tab-pill';
    pill.setAttribute('aria-hidden', 'true');
    bar.insertBefore(pill, bar.firstChild);
    bar.classList.add('has-pill');
    function geom(tab) { return { x: tab.offsetLeft, w: tab.offsetWidth }; }
    var target = geom(active);
    var prevIdx = null;
    try { prevIdx = sessionStorage.getItem('yawmi_tab'); } catch (e) {}
    var activeIdx = tabs.indexOf(active);
    try { sessionStorage.setItem('yawmi_tab', String(activeIdx)); } catch (e) {}
    var prevTab = (prevIdx !== null && +prevIdx !== activeIdx) ? tabs[+prevIdx] : null;
    if (prevTab && !reduced) {
      var from = geom(prevTab);
      pill.style.width = from.w + 'px';
      pill.style.transform = 'translateX(' + from.x + 'px)';
      M.animate(pill, { x: [from.x, target.x], width: [from.w, target.w] },
        { type: 'spring', stiffness: 320, damping: 30 });
    } else {
      pill.style.width = target.w + 'px';
      pill.style.transform = 'translateX(' + target.x + 'px)';
    }
    var resizeT = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(function () {
        var g = geom(active);
        pill.style.width = g.w + 'px';
        pill.style.transform = 'translateX(' + g.x + 'px)';
      }, 120);
    });
  }

  /* ---- Press feedback: spring scale on tap (delegated, survives re-renders) ---- */
  var PRESS = [['.fab', 0.92], ['.btn-primary', 0.97], ['.btn-ghost', 0.97],
               ['.goal-card', 0.98], ['.day-cell', 0.94], ['.tab', 0.94],
               ['.submit-btn', 0.94], ['.restore-btn', 0.94], ['.toast-undo', 0.94]];
  var pressed = null;
  function initPress() {
    document.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      for (var i = 0; i < PRESS.length; i++) {
        var el = e.target.closest(PRESS[i][0]);
        if (el) {
          pressed = el;
          var kf = { scale: PRESS[i][1] };
          if (el.classList.contains('fab')) kf.rotate = 90;
          M.animate(el, kf, { type: 'spring', stiffness: 500, damping: 32 });
          break;
        }
      }
    }, { passive: true });
    function release() {
      if (!pressed) return;
      var el = pressed; pressed = null;
      var kf = { scale: 1 };
      if (el.classList.contains('fab')) kf.rotate = 0;
      M.animate(el, kf, { type: 'spring', stiffness: 500, damping: 26 });
    }
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', release, { passive: true });
  }

  /* ---- Collapsible card body: calm height+opacity spring.
     Rapid re-taps stop the running spring and resume from the
     current height; without Motion/reduced-motion it is instant. ---- */
  var collapseState = new WeakMap();
  function collapse(el, open) {
    if (!el) return;
    var prev = collapseState.get(el);
    if (prev && prev.controls && prev.controls.stop) prev.controls.stop();
    if (!ok) {
      el.hidden = !open;
      el.style.height = ''; el.style.opacity = ''; el.style.overflow = '';
      collapseState.delete(el);
      return;
    }
    var from = el.hidden ? 0 : el.offsetHeight;
    if (open) el.hidden = false;
    var to = open ? el.scrollHeight : 0;
    el.style.overflow = 'hidden';
    el.style.height = from + 'px';
    var token = {};
    var controls = M.animate(el,
      { height: [from + 'px', to + 'px'], opacity: open ? [0, 1] : [1, 0] },
      { type: 'spring', stiffness: 170, damping: 28 });
    collapseState.set(el, { controls: controls, token: token });
    function settle() {
      var cur = collapseState.get(el);
      if (!cur || cur.token !== token) return; /* superseded by a newer toggle */
      collapseState.delete(el);
      el.style.height = ''; el.style.opacity = ''; el.style.overflow = '';
      if (!open) el.hidden = true;
    }
    if (controls && controls.finished) controls.finished.then(settle).catch(settle);
    else settle();
    setTimeout(settle, 1200); /* safety: never leave a fixed height behind */
  }

  if (M) initPill();
  if (ok) { entrance(); initPress(); }

  return { progress: progress, toggleFx: toggleFx, collapse: collapse, enabled: ok };
})();
