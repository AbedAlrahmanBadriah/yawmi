'use strict';
/* Shared store + helpers for all pages. Add a feature = add a page + a script here. */
var Yawmi = (function () {
  var KEY = 'yawmi_v1';
  var DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  function load() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!d || typeof d !== 'object') d = {};
    ['lectures','tasks','goals','notes','netDone'].forEach(function (k) {
      if (!Array.isArray(d[k])) d[k] = [];
    });
    if (typeof d.studyMinutes !== 'number' || isNaN(d.studyMinutes)) d.studyMinutes = 0;
    return d;
  }
  /* Privacy gate: signed out, personal data is not even loaded into
     memory, calendar JSON is not fetched, and save() is a no-op so the
     empty locked state can never overwrite real local data. */
  var LOCKED = document.documentElement.classList.contains('gate-locked');
  var state = LOCKED
    ? { lectures: [], tasks: [], goals: [], notes: [], netDone: [], studyMinutes: 0 }
    : load();
  function save() {
    if (LOCKED) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    if (window.YawmiSync) YawmiSync.markDirty();
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function todayStr(d) { d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  var syncedLectures = [];
  var syncedDeadlines = [];
  function lecturesOn(day) {
    return syncedLectures.concat(state.lectures)
      .filter(function (l) { return l.day === day; })
      .sort(function (a, b) { return a.start.localeCompare(b.start); });
  }
  /* Calendar data synced by Muse from Google Calendar into Supabase.
     The old JSON files remain only as a one-time fallback until the
     first Supabase calendar row is written. */
  var calendarPromise = null;
  function applyCalendarData(d) {
    if (!d || !Array.isArray(d.lectures) || !Array.isArray(d.deadlines)) return false;
    syncedLectures = d.lectures;
    syncedDeadlines = d.deadlines;
    try { localStorage.setItem('yawmi_calendar_cache', JSON.stringify(d)); } catch (e) {}
    return true;
  }
  function loadCalendar(render) {
    if (LOCKED) return;
    try {
      var cached = JSON.parse(localStorage.getItem('yawmi_calendar_cache'));
      if (cached && applyCalendarData(cached)) render();
    } catch (e) {}
    if (!calendarPromise) {
      calendarPromise = Promise.resolve()
        .then(function () {
          return window.YawmiSync && YawmiSync.fetchCalendar
            ? YawmiSync.fetchCalendar()
            : null;
        })
        .then(function (row) {
          if (row && row.source === 'Google Calendar' && applyCalendarData(row)) return true;
          return Promise.all([
            fetch(document.body.dataset.root + 'data/lectures.json')
              .then(function (r) { return r.ok ? r.json() : null; }),
            fetch(document.body.dataset.root + 'data/deadlines.json')
              .then(function (r) { return r.ok ? r.json() : null; })
          ]).then(function (parts) {
            return applyCalendarData({
              lectures: parts[0] && parts[0].lectures || [],
              deadlines: parts[1] && parts[1].deadlines || [],
              source: 'JSON fallback'
            });
          });
        })
        .catch(function () { return false; });
    }
    calendarPromise.then(function (changed) { if (changed) render(); });
  }
  function loadSynced(render) { loadCalendar(render); }
  function lectureCard(l, now, deletable) {
    var hm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    var isNow = l.day === now.getDay() && hm >= l.start && hm < l.end;
    return '<div class="tl-row' + (l.end <= hm && l.day === now.getDay() ? ' is-past' : '') + '">' +
      '<div class="tl-time" dir="ltr">' + esc(l.start) + '</div>' +
      '<div class="event-card' + (isNow ? ' is-now' : '') + '">' +
      '<span class="icon-tile" aria-hidden="true">' + (isNow ? '●' : '◐') + '</span>' +
      '<div class="ev-main"><div class="ev-title" dir="auto">' + esc(l.name) + '</div>' +
      '<div class="ev-meta"><span class="mono" dir="ltr">' + esc(l.start) + '–' + esc(l.end) + '</span>' +
      (l.place ? ' · <span dir="auto">' + esc(l.place) + '</span>' : '') +
      (isNow ? ' · جارية الآن' : '') + '</div></div>' +
      (deletable && l.id ? '<button class="del" data-del-lecture="' + l.id + '" aria-label="حذف">✕</button>' : '<span class="chev" aria-hidden="true">‹</span>') +
      '</div></div>';
  }
  function taskCard(t, kind) {
    var overdue = kind === 'tasks' && t.due && t.due < todayStr() && !t.done;
    return '<div class="task' + (t.done ? ' is-done' : '') + '">' +
      '<button class="check" data-toggle-' + kind + '="' + t.id + '" aria-label="إنجاز">' + (t.done ? '✓' : '') + '</button>' +
      '<div class="task-main"><div class="title" dir="auto">' + esc(t.title) + '</div>' +
      (t.due ? '<div class="task-meta' + (overdue ? '" style="color:var(--danger);font-weight:700' : '') + '">' +
        (overdue ? 'متأخرة · ' : 'موعدها ') + esc(t.due.slice(5)) + '</div>' : '') + '</div>' +
      '<button class="del" data-del-' + kind + '="' + t.id + '" aria-label="حذف">✕</button></div>';
  }
  /* Global toggle/delete handling; pages call Yawmi.bindActions(renderFn) */
  function bindActions(render) {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-toggle-tasks],[data-toggle-goals],[data-del-tasks],[data-del-goals],[data-del-notes],[data-del-lecture]');
      if (!el) return;
      var toggleDone = null;
      [['toggle-tasks','tasks'],['toggle-goals','goals']].forEach(function (p) {
        var id = el.getAttribute('data-' + p[0]);
        if (id) { var it = state[p[1]].find(function (x) { return x.id === id; });
          if (it) { it.done = !it.done; toggleDone = it.done; } }
      });
      [['del-tasks','tasks'],['del-goals','goals'],['del-notes','notes'],['del-lecture','lectures']].forEach(function (p) {
        var id = el.getAttribute('data-' + p[0]);
        if (id) state[p[1]] = state[p[1]].filter(function (x) { return x.id !== id; });
      });
      save();
      if (toggleDone !== null && window.YawmiAnim) YawmiAnim.toggleFx(el, toggleDone, render);
      else render();
    });
  }
  /* Submitted overlay: phone-local marks over calendar deadlines.
     Separate key so yawmi_v1 shape never changes; id = title|due so it
     survives the daily calendar sync. Value = due ISO, for pruning. */
  var SUB_KEY = 'yawmi_submitted';
  var submitted = (function () {
    var m = null;
    try { m = JSON.parse(localStorage.getItem(SUB_KEY)); } catch (e) {}
    if (!m || typeof m !== 'object' || Array.isArray(m)) m = {};
    var cutoff = Date.now() - 30 * 86400000, dirty = false;
    Object.keys(m).forEach(function (id) {
      var t = new Date(m[id]).getTime();
      if (isNaN(t) || t < cutoff) { delete m[id]; dirty = true; }
    });
    if (dirty) { try { localStorage.setItem(SUB_KEY, JSON.stringify(m)); } catch (e) {} }
    return m;
  })();
  function saveSubmitted() {
    if (LOCKED) return;
    try { localStorage.setItem(SUB_KEY, JSON.stringify(submitted)); } catch (e) {}
    if (window.YawmiSync) YawmiSync.markDirty();
  }
  function submittedMap() { return submitted; }
  /* Replace local data with the synced blob (js/sync.js pull).
     Writes localStorage directly so it does not mark itself dirty.
     State object identity is kept: pages hold Yawmi.state references. */
  function applyRemote(blob) {
    var s = (blob && blob.state) || {};
    ['lectures','tasks','goals','notes','netDone'].forEach(function (k) {
      state[k] = Array.isArray(s[k]) ? s[k] : [];
    });
    state.studyMinutes = (typeof s.studyMinutes === 'number' && !isNaN(s.studyMinutes)) ? s.studyMinutes : 0;
    Object.keys(submitted).forEach(function (k) { delete submitted[k]; });
    var sub = (blob && blob.submitted) || {};
    if (sub && typeof sub === 'object' && !Array.isArray(sub)) {
      Object.keys(sub).forEach(function (k) { submitted[k] = sub[k]; });
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(SUB_KEY, JSON.stringify(submitted));
      localStorage.setItem('yawmi_net_open', blob && blob.netOpen ? '1' : '0');
    } catch (e) {}
  }
  function deadlineId(d) { return d.title + '|' + d.due; }
  function isSubmitted(d) { return !!submitted[deadlineId(d)]; }
  function markSubmitted(d) { submitted[deadlineId(d)] = d.due; saveSubmitted(); }
  function unmarkSubmitted(id) { delete submitted[id]; saveSubmitted(); }
  /* Active deadlines only — every render site uses this, so a submitted
     item vanishes from the list, nearest card and timeline at once. */
  function deadlines() {
    return syncedDeadlines.filter(function (d) { return !isSubmitted(d); });
  }
  /* Submitted ones still present in the synced data (for restore UI). */
  function submittedDeadlines() {
    return syncedDeadlines.filter(isSubmitted)
      .sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
  }
  function loadDeadlines(render) { loadCalendar(render); }
  function registerSW() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register(document.body.dataset.root + 'sw.js').catch(function () {});
      });
    }
  }
  document.addEventListener('click', function (e) {
    var fab = e.target.closest('[data-focus]');
    if (!fab) return;
    var input = document.getElementById(fab.getAttribute('data-focus'));
    if (input) { input.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function(){ input.focus(); }, 350); }
  });
  var PAGES = ['index.html', 'pages/schedule.html', 'pages/tasks.html', 'pages/study.html', 'pages/notes.html'];
  var touchX = null, touchY = null;
  document.addEventListener('touchstart', function (e) {
    if (LOCKED || e.target.closest('input, textarea, select, .hscroll, .gate')) { touchX = null; return; }
    touchX = e.changedTouches[0].clientX; touchY = e.changedTouches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) < 55 || Math.abs(dy) > 90) return;
    var root = document.body.dataset.root;
    var here = location.pathname;
    var idx = PAGES.findIndex(function (pg) {
      return here.endsWith('/' + pg) || here.endsWith('/' + pg.replace(/\.html$/, '')) || (pg === 'index.html' && /\/$/.test(here));
    });
    if (idx < 0) return;
    var next = dx > 0 ? idx + 1 : idx - 1;
    if (next < 0 || next >= PAGES.length) return;
    location.href = root + PAGES[next];
  }, { passive: true });
  /* Free 12-week networking plan (17 steps) — shared by Study page and
     the desktop Today plan card. Step ids are phase-index-item-index,
     stored in state.netDone; never reorder items or ids break. */
  var NET_PLAN = [
    { phase: 'الأسابيع 1–2 · الأساس', items: [
      'حساب Skills for All + تنزيل Packet Tracer',
      'Jeremy Days 1–12: أجهزة الشبكة، OSI/TCP-IP، Ethernet، IPv4',
      'Subnetting كل يوم 15 دقيقة',
      'لاب: PC + Switch + Router وخلي الـping يشتغل',
      'Wireshark: التقط ping وDNS وHTTP واقرأهم'] },
    { phase: 'الأسابيع 3–5 · Switching', items: [
      'Jeremy: VLANs، Trunking، STP، EtherChannel',
      'لاب أسبوعي: شبكة مكتب بـ3 VLANs + Router-on-a-stick',
      'Linux: ip, ss, dig, traceroute, tcpdump'] },
    { phase: 'الأسابيع 6–8 · Routing والخدمات', items: [
      'Jeremy: Static routing، OSPF، DHCP، DNS، NAT، ACLs',
      'لاب: شبكتين بـOSPF + NAT + ACL',
      'مشروع: أداة ping/port scanner بـC أو Python'] },
    { phase: 'الأسابيع 9–10 · أمان ولاسلكي وIPv6', items: [
      'Jeremy: أمان الشبكات، Wireless، IPv6',
      'Wireshark أعمق: TCP handshake وTLS وDNS',
      'ابدأ Python for Network Engineers (Kirk Byers)'] },
    { phase: 'الأسابيع 11–12 · أتمتة ومشروع ختامي', items: [
      'Cisco DevNet Sandbox: لابات أتمتة',
      'Mega Lab تبع Jeremy: شبكة كاملة من الصفر',
      'وثّق المشروع على GitHub والبورتفوليو'] },
    { phase: 'بالتوازي · تدريب Help Desk', items: [
      { t: 'ServiceDesk Simulator: حساب مجاني + أول 3 تيكيتات', href: 'https://servicedesk-simulator.com/' },
      { t: 'ServiceDesk Simulator: 5 تيكيتات باليوم لحد 100 تيكيت وشهادة Help Desk Technician', href: 'https://servicedesk-simulator.com/' } ] }
  ];
  return { state: state, locked: LOCKED, save: save, uid: uid, esc: esc, DAYS: DAYS, NET_PLAN: NET_PLAN,
    todayStr: todayStr, lecturesOn: lecturesOn, lectureCard: lectureCard,
    taskCard: taskCard, bindActions: bindActions, registerSW: registerSW, loadSynced: loadSynced, deadlines: deadlines, loadDeadlines: loadDeadlines,
    deadlineId: deadlineId, markSubmitted: markSubmitted, unmarkSubmitted: unmarkSubmitted, submittedDeadlines: submittedDeadlines,
    submittedMap: submittedMap, applyRemote: applyRemote };
})();
