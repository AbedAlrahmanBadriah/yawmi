'use strict';
var showSubmitted = false;
var showAllDeadlines = false;
/* Wide screens (desktop/iPad) get the one-screen dashboard: deadlines
   collapse to nearest 2 + expander, networking plan card beside tasks.
   Phone rendering below is byte-for-byte the pre-dashboard behavior. */
var wideMq = window.matchMedia ? window.matchMedia('(min-width: 768px)') : null;
function isWide() { return !!(wideMq && wideMq.matches); }
function remaining(target, now) {
  var mins = Math.round((target - now) / 60000);
  if (mins < 0) return 'مرّ موعده';
  if (mins === 0) return 'الآن';
  if (mins === 1) return 'بعد دقيقة';
  if (mins === 2) return 'بعد دقيقتين';
  if (mins < 60) return 'بعد ' + mins + ' دقيقة';
  var h = Math.floor(mins / 60), m = mins % 60;
  if (h < 24) return 'بعد ' + (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h + ' ساعة') +
    (m ? ' و' + (m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m + ' دقيقة') : '');
  var d = Math.floor(h / 24);
  return 'بعد ' + d + (d === 1 ? ' يوم' : ' أيام') + (h % 24 ? ' و' + (h % 24) + ' ساعة' : '');
}
function atTime(now, hm) {
  var p = hm.split(':');
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), +p[0], +p[1]);
}
/* Week strip under the date line: Sun-Sat (week starts Sunday),
   Arabic day names + Arabic-Indic day numbers, today filled ink. */
function renderWeek(now) {
  var el = document.getElementById('today-week');
  if (!el) return;
  var names = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  var digits = '٠١٢٣٤٥٦٧٨٩';
  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return digits[+d]; });
  }
  var sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  var html = '';
  for (var i = 0; i < 7; i++) {
    var d = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i);
    var isToday = i === now.getDay();
    html += '<div class="tw-cell' + (isToday ? ' is-today' : '') + '"' +
      (isToday ? ' aria-current="date"' : '') + '>' + names[i] +
      '<span class="tw-num">' + arNum(d.getDate()) + '</span></div>';
  }
  el.innerHTML = html;
}
function render() {
  var now = new Date(), S = Yawmi.state;
  var hour = now.getHours();
  document.getElementById('greeting').textContent =
    hour < 12 ? 'صباح الخير،' : hour < 18 ? 'نهارك سعيد،' : 'مساء الخير،';
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  renderWeek(now);
  var list = Yawmi.lecturesOn(now.getDay());
  var hm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  var next = list.filter(function (l) { return l.end > hm; })[0];
  if (next) {
    var inLec = hm >= next.start;
    var target = atTime(now, inLec ? next.end : next.start);
    var span = atTime(now, next.end) - atTime(now, next.start);
    var pct = inLec ? Math.min(100, (now - atTime(now, next.start)) / span * 100)
                    : Math.max(4, 100 - (target - now) / (12 * 3600000) * 100);
    document.getElementById('w-next').innerHTML =
      '<span class="badge' + (inLec ? ' live' : '') + '"><span class="dot"></span>' +
      (inLec ? 'جارية الآن · NOW' : 'المحاضرة الجاية · NEXT LECTURE') + '</span>' +
      '<div class="hero-name" dir="auto">' + Yawmi.esc(next.name) + '</div>' +
      '<div class="hero-meta"><span class="mono" dir="ltr">' + Yawmi.esc(next.start) + '–' + Yawmi.esc(next.end) + '</span>' +
      (next.place ? ' · <span dir="auto">' + Yawmi.esc(next.place) + '</span>' : '') + '</div>' +
      '<div class="hero-count">' + (inLec ? 'بتخلص ' : 'بتبدأ ') + remaining(target, now) + '</div>' +
      '<div class="progress"><div style="width:' + pct.toFixed(0) + '%"></div></div>' +
      '<div class="hero-foot"><span class="hand">كمّل، قربت</span>' +
      '<a href="pages/schedule.html">الدوام كله ←</a></div>';
  } else {
    document.getElementById('w-next').innerHTML =
      '<span class="badge"><span class="dot"></span>اليوم</span>' +
      '<div class="hero-name">لا محاضرات متبقية</div>' +
      '<div class="hero-meta">وقت للمهام والدراسة على مهلك.</div>' +
      '<div class="hero-foot"><span class="hand">استراحة مستحقة</span>' +
      '<a href="pages/study.html">جلسة تركيز ←</a></div>';
  }
  var upcoming = Yawmi.deadlines().filter(function (d) {
    return new Date(d.due) >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
  var first = upcoming[0];
  var netDone = (S.netDone || []).length;
  var netTotal = Yawmi.NET_PLAN.reduce(function (n, ph) { return n + ph.items.length; }, 0);
  var netPct = Math.round(netDone / netTotal * 100);
  var due = S.tasks.filter(function (t) { return !t.done && (!t.due || t.due <= Yawmi.todayStr()); });
  var fc = document.getElementById('focus-cards'), fcScroll = fc.scrollLeft;
  fc.innerHTML =
    '<a class="goal-card" href="pages/study.html">' +
      '<span class="pill">● قيد التقدم</span>' +
      '<div class="g-title">خطة النتووركينج</div>' +
      '<div class="g-meta">12 أسبوع · CCNA صيف 2027</div>' +
      '<div class="g-pct">' + netPct + '%</div>' +
      '<div class="progress"><div style="width:' + netPct + '%"></div></div>' +
      '<div class="g-meta" style="margin-top:8px">' + netDone + ' من ' + netTotal + ' خطوات</div></a>' +
    (first
      ? '<a class="goal-card" href="pages/schedule.html">' +
        '<span class="pill' + (first.due.slice(0,10) === Yawmi.todayStr() ? ' urgent' : '') + '">● أقرب تسليم</span>' +
        '<div class="g-title" dir="auto">' + Yawmi.esc(first.title) + '</div>' +
        '<div class="g-meta"><span class="mono" dir="ltr">' + Yawmi.esc(first.due.slice(5,10)) + ' ' + Yawmi.esc(first.due.slice(11)) + '</span></div>' +
        '<div class="g-pct countdown" style="font-size:1rem">' + remaining(new Date(first.due), now) + '</div></a>'
      : '<div class="goal-card"><span class="pill">● التسليمات</span>' +
        '<div class="g-title">لا شي قادم</div><div class="g-meta">نظيف من التسليمات.</div></div>') +
    '<a class="goal-card" href="pages/study.html">' +
      '<span class="pill">● تركيز</span>' +
      '<div class="g-big">' + S.studyMinutes + ' <small>دقيقة</small></div>' +
      '<div class="g-meta">مجموع جلسات التركيز المنجزة</div>' +
      '<div class="g-pct" style="color:var(--sage-deep)">جلسة جديدة ←</div></a>' +
    '<a class="goal-card" href="pages/tasks.html">' +
      '<span class="pill' + (due.length ? ' urgent' : '') + '">● مهام مستحقة</span>' +
      '<div class="g-big">' + due.length + ' <small>مهام</small></div>' +
      '<div class="g-meta">' + (due.length ? 'أقربها: ' + Yawmi.esc(due[0].title) : 'نظيف، لا شي مستحق') + '</div></a>';
  fc.scrollLeft = fcScroll;
  var events = list.map(function (l) {
    return { time: l.start, end: l.end, title: l.name, sub: l.place, kind: 'lecture' };
  }).concat(upcoming.filter(function (d) { return d.due.slice(0,10) === Yawmi.todayStr(); })
    .map(function (d) {
      return { time: d.due.slice(11), end: d.due.slice(11), title: d.title,
               sub: d.kind === 'exam' ? 'امتحان' : 'تسليم', kind: 'deadline' };
    })).sort(function (a, b) { return a.time < b.time ? -1 : 1; });
  var nowInserted = false, html = '';
  function nowRow() {
    return '<div class="now-row"><div class="tl-time" dir="ltr">' + hm + '</div>' +
      '<div class="now-line"><span class="now-dot"></span><span class="now-bar"></span>' +
      '<span class="now-label">NOW</span></div></div>';
  }
  events.forEach(function (e) {
    if (!nowInserted && e.time > hm) { html += nowRow(); nowInserted = true; }
    var past = e.end <= hm, isNow = e.time <= hm && e.end > hm;
    html += '<div class="tl-row' + (past ? ' is-past' : '') + '">' +
      '<div class="tl-time" dir="ltr">' + Yawmi.esc(e.time) + '</div>' +
      '<div class="event-card' + (isNow ? ' is-now' : '') + (e.kind === 'deadline' ? ' is-deadline' : '') + '">' +
      '<span class="icon-tile" aria-hidden="true">' + (e.kind === 'deadline' ? '!' : '◐') + '</span>' +
      '<div class="ev-main"><div class="ev-title" dir="auto">' + Yawmi.esc(e.title) + '</div>' +
      '<div class="ev-meta"><span class="mono" dir="ltr">' + Yawmi.esc(e.time) +
      (e.end !== e.time ? '–' + Yawmi.esc(e.end) : '') + '</span>' +
      (e.sub ? ' · <span dir="auto">' + Yawmi.esc(e.sub) + '</span>' : '') + '</div></div>' +
      '<span class="chev" aria-hidden="true">‹</span></div></div>';
  });
  if (!nowInserted && events.length) html += nowRow();
  document.getElementById('today-timeline').innerHTML = events.length ? html
    : '<div class="empty">لا أحداث اليوم. يومك فاضي، استغله على مهلك.</div>';
  document.getElementById('tasks-count').textContent = due.length ? due.length + ' مهام' : '';
  document.getElementById('today-tasks').innerHTML = due.length
    ? due.map(function (t) { return Yawmi.taskCard(t, 'tasks'); }).join('')
    : '<div class="empty">لا مهام مستحقة. نظيف.</div>';
  var goals = S.goals.filter(function (g) { return !g.done; });
  document.getElementById('today-goals').innerHTML = goals.length
    ? goals.slice(0, 3).map(function (g) { return Yawmi.taskCard(g, 'goals'); }).join('')
    : '<div class="empty">لا أهداف مفتوحة.</div>';
  var submittedList = Yawmi.submittedDeadlines();
  function deadlineDays(d) {
    var dueD = new Date(d.due);
    return Math.round((new Date(dueD.getFullYear(), dueD.getMonth(), dueD.getDate()) -
      new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  }
  function deadlineWhen(days) {
    return days === 0 ? 'اليوم' : days === 1 ? 'بكرة' : 'بعد ' + days + ' أيام';
  }
  function submittedLine() {
    return '<button class="submitted-line" data-toggle-submitted aria-expanded="' + showSubmitted + '">' +
      '✓ تم تسليمها · ' + submittedList.length +
      '<span class="chev' + (showSubmitted ? ' open' : '') + '" aria-hidden="true">‹</span></button>';
  }
  function submittedRows() {
    return showSubmitted
      ? submittedList.map(function (d) {
          return '<div class="submitted-row"><span class="s-title" dir="auto">' + Yawmi.esc(d.title) + '</span>' +
            '<button class="restore-btn" data-restore-deadline="' + Yawmi.esc(Yawmi.deadlineId(d)) + '">استرجاع</button></div>';
        }).join('')
      : '';
  }
  if (isWide()) {
    /* Dashboard: nearest 2 unsubmitted + «وN كمان» expander for the rest;
       submitted line + expander share the card footer (approved preview). */
    var rest = upcoming.length - 2;
    var shown = showAllDeadlines ? upcoming : upcoming.slice(0, 2);
    var wideHtml = upcoming.length
      ? shown.map(function (d) {
          var days = deadlineDays(d);
          return '<div class="dl-row"><div class="dl-text">' +
            '<div class="dl-title" dir="auto">' + Yawmi.esc(d.title) + '</div>' +
            '<div class="dl-sub"><span>' + (d.kind === 'exam' ? 'امتحان' : 'تسليم') +
            ' <span class="mono" dir="ltr">' + Yawmi.esc(d.due.slice(5,10)) + ' ' + Yawmi.esc(d.due.slice(11)) + '</span></span>' +
            '<span' + (days <= 1 ? ' class="soon"' : '') + '>' + deadlineWhen(days) +
            ' · ' + remaining(new Date(d.due), now) + '</span></div></div>' +
            '<button class="submit-btn" data-submit-deadline="' + Yawmi.esc(Yawmi.deadlineId(d)) + '">✓ تم التسليم</button></div>';
        }).join('')
      : '<div class="empty">لا تسليمات أو امتحانات قادمة بالكالندر.</div>';
    var footer = (submittedList.length ? submittedLine() : '') +
      (rest > 0
        ? '<button class="dl-expander" data-toggle-deadlines-more aria-expanded="' + showAllDeadlines + '">' +
          (showAllDeadlines ? 'إخفاء' : 'و' + rest + ' كمان ⌄') + '</button>'
        : '');
    document.getElementById('today-deadlines').innerHTML = wideHtml +
      (footer ? '<div class="dl-footer">' + footer + '</div>' : '') +
      (submittedList.length ? submittedRows() : '');
  } else {
    document.getElementById('today-deadlines').innerHTML = (upcoming.length
      ? upcoming.slice(0, 4).map(function (d) {
          var dueD = new Date(d.due);
          var days = deadlineDays(d);
          var when = deadlineWhen(days);
          return '<div class="deadline-row"><span class="icon-tile" aria-hidden="true">!</span>' +
            '<div class="ev-main"><div class="ev-title" dir="auto">' + Yawmi.esc(d.title) + '</div>' +
            '<div class="ev-meta">' + (d.kind === 'exam' ? 'امتحان' : 'تسليم') +
            ' · <span class="mono" dir="ltr">' + Yawmi.esc(d.due.slice(5,10)) + ' ' + Yawmi.esc(d.due.slice(11)) + '</span></div>' +
            '<button class="submit-btn" data-submit-deadline="' + Yawmi.esc(Yawmi.deadlineId(d)) + '">✓ تم التسليم</button></div>' +
            '<div class="when"><div class="day-word' + (days <= 1 ? ' urgent' : '') + '">' + when + '</div>' +
            '<div class="countdown">' + remaining(dueD, now) + '</div></div></div>';
        }).join('')
      : '<div class="empty">لا تسليمات أو امتحانات قادمة بالكالندر.</div>')
      + (submittedList.length ? submittedLine() + submittedRows() : '');
  }
  renderTodayNet();
  var note = S.notes[S.notes.length - 1];
  document.getElementById('today-note').innerHTML = note
    ? '<div class="card"><div class="note-title" dir="auto">' + Yawmi.esc(note.title || 'بدون عنوان') + '</div>' +
      '<div class="note-body" dir="auto">' + Yawmi.esc((note.body || '').slice(0, 140)) + '</div>' +
      '<div class="note-foot"><span class="note-date">' + Yawmi.esc(note.date) + '</span></div></div>'
    : '<div class="empty">لا نوتس بعد.</div>';
  if (window.YawmiAnim) YawmiAnim.progress();
}
/* Networking plan card (desktop/iPad Today only; section is display:none
   on phone). Same plan data, step ids, collapsible behavior and shared
   yawmi_net_open state as the Study page card. */
function renderTodayNet() {
  var done = Yawmi.state.netDone || [];
  var total = 0, finished = 0, html = '', next = null, nextPhase = '';
  Yawmi.NET_PLAN.forEach(function (ph, pi) {
    html += '<div class="net-phase">' + Yawmi.esc(ph.phase) + '</div>';
    ph.items.forEach(function (item, ii) {
      var id = pi + '-' + ii; total++;
      var isDone = done.indexOf(id) !== -1; if (isDone) finished++;
      var text = typeof item === 'string' ? item : item.t;
      if (!isDone && !next) { next = text; nextPhase = ph.phase; }
      var title = item.href
        ? '<a href="' + Yawmi.esc(item.href) + '" target="_blank" rel="noopener">' + Yawmi.esc(text) + ' ↗</a>'
        : Yawmi.esc(text);
      html += '<div class="task' + (isDone ? ' is-done' : '') + '">' +
        '<button class="check" data-net="' + id + '" aria-label="إنجاز">' + (isDone ? '✓' : '') + '</button>' +
        '<div class="task-main"><div class="title" dir="auto">' + title + '</div></div></div>';
    });
  });
  var pct = total ? Math.round(finished / total * 100) : 0;
  document.getElementById('today-net-plan').innerHTML = html;
  document.getElementById('today-net-progress').textContent =
    'أنجزت ' + finished + ' من ' + total + ' خطوات';
  document.getElementById('today-net-pct').textContent = pct + '%';
  document.getElementById('today-net-bar').style.width = pct + '%';
  document.getElementById('today-net-next').innerHTML = next
    ? '<span class="ns-label">الخطوة الجاية</span>' +
      '<span class="ns-title" dir="auto">' + Yawmi.esc(next) +
      '<span class="ns-sub">' + Yawmi.esc(nextPhase) + '</span></span>'
    : '<span class="ns-label">✓</span>' +
      '<span class="ns-title">خلصت الخطة كلها' +
      '<span class="ns-sub">' + total + ' من ' + total + ' — وقت المراجعة والمشروع</span></span>';
}
var todayNetOpen = false;
try { todayNetOpen = localStorage.getItem('yawmi_net_open') === '1'; } catch (e) {}
function applyTodayNetOpen(animate) {
  var card = document.getElementById('today-net-card');
  var body = document.getElementById('today-net-body');
  card.classList.toggle('is-open', todayNetOpen);
  document.getElementById('today-net-toggle').setAttribute('aria-expanded', String(todayNetOpen));
  if (animate && window.YawmiAnim) YawmiAnim.collapse(body, todayNetOpen);
  else body.hidden = !todayNetOpen;
}
document.getElementById('today-net-toggle').addEventListener('click', function () {
  todayNetOpen = !todayNetOpen;
  try { localStorage.setItem('yawmi_net_open', todayNetOpen ? '1' : '0'); } catch (e) {}
  if (window.YawmiSync) YawmiSync.markDirty();
  applyTodayNetOpen(true);
});
document.getElementById('today-net-plan').addEventListener('click', function (e) {
  var el = e.target.closest('[data-net]'); if (!el) return;
  var id = el.getAttribute('data-net');
  Yawmi.state.netDone = Yawmi.state.netDone || [];
  var i = Yawmi.state.netDone.indexOf(id);
  if (i === -1) Yawmi.state.netDone.push(id); else Yawmi.state.netDone.splice(i, 1);
  Yawmi.save();
  if (window.YawmiAnim) YawmiAnim.toggleFx(el, i === -1, render);
  else render();
});
/* Desktop quick-add: task due today (form is display:none on phone). */
document.getElementById('today-task-form').addEventListener('submit', function (e) {
  e.preventDefault();
  var title = document.getElementById('today-task-title').value.trim();
  if (!title) return;
  Yawmi.state.tasks.push({ id: Yawmi.uid(), title: title, due: Yawmi.todayStr(), done: false });
  Yawmi.save(); e.target.reset(); render();
});
if (wideMq && wideMq.addEventListener) wideMq.addEventListener('change', render);

/* تم التسليم: mark submitted (phone-local overlay), toast with undo.
   The persistent "تم تسليمها" line above is the later restore path. */
var toastEl = null, toastTimer = null;
function showToast(title, id) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
  toastEl.innerHTML = '<span class="toast-text">تم تسليم <span dir="auto">' + Yawmi.esc(title) + '</span></span>' +
    '<button class="toast-undo" data-undo-submit="' + Yawmi.esc(id) + '">تراجع</button>';
  toastEl.classList.remove('show');
  void toastEl.offsetWidth;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 6000);
}
document.addEventListener('click', function (e) {
  var undo = e.target.closest('[data-undo-submit]');
  if (undo) {
    Yawmi.unmarkSubmitted(undo.getAttribute('data-undo-submit'));
    if (toastEl) toastEl.classList.remove('show');
    render();
    return;
  }
  var restore = e.target.closest('[data-restore-deadline]');
  if (restore) {
    Yawmi.unmarkSubmitted(restore.getAttribute('data-restore-deadline'));
    render();
    return;
  }
  if (e.target.closest('[data-toggle-submitted]')) {
    showSubmitted = !showSubmitted;
    render();
    return;
  }
  if (e.target.closest('[data-toggle-deadlines-more]')) {
    showAllDeadlines = !showAllDeadlines;
    render();
    return;
  }
  var btn = e.target.closest('[data-submit-deadline]');
  if (!btn) return;
  var id = btn.getAttribute('data-submit-deadline');
  var d = Yawmi.deadlines().filter(function (x) { return Yawmi.deadlineId(x) === id; })[0];
  if (!d) return;
  Yawmi.markSubmitted(d);
  showToast(d.title, id);
  var row = btn.closest('.deadline-row, .dl-row');
  if (row && window.YawmiAnim && YawmiAnim.enabled) {
    YawmiAnim.collapse(row, false);
    setTimeout(render, 460);
  } else render();
});
applyTodayNetOpen(false);
Yawmi.bindActions(render); render(); Yawmi.loadSynced(render); Yawmi.loadDeadlines(render); Yawmi.registerSW();
setInterval(render, 60000);
