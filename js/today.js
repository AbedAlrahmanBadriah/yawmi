'use strict';
function remaining(target, now) {
  var mins = Math.round((target - now) / 60000);
  if (mins <= 0) return 'الآن';
  if (mins < 60) return 'بعد ' + mins + ' دقيقة';
  var h = Math.floor(mins / 60), m = mins % 60;
  if (h < 24) return 'بعد ' + h + ' ساعة' + (m ? ' و' + m + ' دقيقة' : '');
  var d = Math.floor(h / 24);
  return 'بعد ' + d + (d === 1 ? ' يوم' : ' أيام') + (h % 24 ? ' و' + (h % 24) + ' ساعة' : '');
}
function atTime(now, hm) {
  var p = hm.split(':');
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), +p[0], +p[1]);
}
function render() {
  var now = new Date(), S = Yawmi.state;
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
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
      '<div class="kicker">' + (inLec ? 'NOW' : 'NEXT LECTURE') + '</div>' +
      '<div class="big" dir="auto">' + Yawmi.esc(next.name) + '</div>' +
      '<div class="meta"><span class="mono">' + Yawmi.esc(next.start) + '–' + Yawmi.esc(next.end) + '</span>' +
      (next.place ? ' · ' + Yawmi.esc(next.place) : '') + '</div>' +
      '<div class="countdown">' + (inLec ? 'تنتهي ' : 'تبدأ ') + remaining(target, now) + '</div>' +
      '<div class="progress"><div style="width:' + pct.toFixed(0) + '%"></div></div>';
  } else {
    document.getElementById('w-next').innerHTML =
      '<div class="kicker">اليوم</div><div class="big">لا محاضرات متبقية</div>' +
      '<div class="meta">وقت للمهام والدراسة.</div>';
  }
  var upcoming = Yawmi.deadlines().filter(function (d) {
    return new Date(d.due) >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  var first = upcoming[0];
  document.getElementById('w-deadline').innerHTML = first
    ? '<div class="kicker">' + (first.due.slice(0,10) === Yawmi.todayStr() ? 'DEADLINE TODAY' : 'NEXT DEADLINE') + '</div>' +
      '<div class="deadline-name" dir="auto">' + Yawmi.esc(first.title) + '</div>' +
      '<div class="meta"><span class="mono">' + Yawmi.esc(first.due.slice(5,10)) + ' ' + Yawmi.esc(first.due.slice(11)) + '</span></div>' +
      '<div class="countdown">' + remaining(new Date(first.due), now) + '</div>'
    : '<div class="kicker">DEADLINES</div><div class="deadline-name">لا شي قادم</div>' +
      '<div class="meta">نظيف من التسليمات.</div>';
  document.getElementById('w-study').innerHTML =
    '<div class="kicker">FOCUS</div><div class="stat">' + S.studyMinutes +
    '<span class="stat-unit"> دقيقة</span></div>' +
    '<div class="meta"><a class="widget-link" href="pages/study.html">New session ←</a></div>';
  var events = list.map(function (l) {
    return { time: l.start, end: l.end, title: l.name, sub: l.place, kind: 'lecture' };
  }).concat(upcoming.filter(function (d) { return d.due.slice(0,10) === Yawmi.todayStr(); })
    .map(function (d) {
      return { time: d.due.slice(11), end: d.due.slice(11), title: d.title,
               sub: d.kind === 'exam' ? 'امتحان' : 'تسليم', kind: 'deadline' };
    })).sort(function (a, b) { return a.time < b.time ? -1 : 1; });
  var nowInserted = false, html = '';
  events.forEach(function (e) {
    if (!nowInserted && e.time > hm) {
      html += '<div class="tl-item tl-now"><span class="tl-dot"></span>' +
        '<div class="tl-time mono" dir="ltr">' + hm + ' · NOW</div></div>';
      nowInserted = true;
    }
    var past = e.end <= hm;
    html += '<div class="tl-item' + (past ? ' tl-past' : '') + (e.kind === 'deadline' ? ' tl-deadline' : '') + '">' +
      '<span class="tl-dot"></span>' +
      '<div class="tl-time mono" dir="ltr">' + Yawmi.esc(e.time) + (e.end !== e.time ? '–' + Yawmi.esc(e.end) : '') + '</div>' +
      '<div class="tl-title" dir="auto">' + Yawmi.esc(e.title) + '</div>' +
      (e.sub ? '<div class="meta" dir="auto">' + Yawmi.esc(e.sub) + '</div>' : '') + '</div>';
  });
  if (!nowInserted && events.length) {
    html += '<div class="tl-item tl-now"><span class="tl-dot"></span>' +
      '<div class="tl-time mono" dir="ltr">' + hm + ' · NOW</div></div>';
  }
  document.getElementById('today-timeline').innerHTML = events.length ? html
    : '<div class="empty">لا أحداث اليوم.</div>';
  var due = S.tasks.filter(function (t) { return !t.done && (!t.due || t.due <= Yawmi.todayStr()); });
  document.getElementById('w-tasks-count').innerHTML =
    '<div class="kicker">TASKS DUE</div><div class="stat">' + due.length + '</div>' +
    '<div class="meta">' + (due.length ? 'أقربها: ' + Yawmi.esc(due[0].title) : 'نظيف، لا شي مستحق') + '</div>';
  document.getElementById('today-tasks').innerHTML = due.length
    ? due.map(function (t) { return Yawmi.taskCard(t, 'tasks'); }).join('')
    : '<div class="empty">لا مهام مستحقة.</div>';
  var goals = S.goals.filter(function (g) { return !g.done; });
  document.getElementById('today-goals').innerHTML = goals.length
    ? goals.slice(0, 3).map(function (g) { return Yawmi.taskCard(g, 'goals'); }).join('')
    : '<div class="empty">لا أهداف مفتوحة.</div>';
  document.getElementById('today-deadlines').innerHTML = upcoming.length
    ? upcoming.slice(0, 4).map(function (d) {
        var dueD = new Date(d.due);
        var days = Math.round((new Date(dueD.getFullYear(), dueD.getMonth(), dueD.getDate()) -
          new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
        var when = days === 0 ? 'اليوم' : days === 1 ? 'بكرة' : 'بعد ' + days + ' أيام';
        return '<div class="card lecture"><div><div class="name" dir="auto">' + Yawmi.esc(d.title) + '</div>' +
          '<div class="meta">' + (d.kind === 'exam' ? 'امتحان' : 'تسليم') + '</div></div>' +
          '<div style="text-align:end"><div class="mono">' + Yawmi.esc(d.due.slice(5,10)) + ' ' + Yawmi.esc(d.due.slice(11)) + '</div>' +
          '<div class="meta"' + (days <= 1 ? ' style="color:var(--accent);font-weight:700"' : '') + '>' + when + '</div>' +
          '<div class="countdown">' + remaining(dueD, now) + '</div></div></div>';
      }).join('')
    : '<div class="empty">لا تسليمات أو امتحانات قادمة بالكالندر.</div>';
  var note = S.notes[S.notes.length - 1];
  document.getElementById('today-note').innerHTML = note
    ? '<div class="note-title" dir="auto">' + Yawmi.esc(note.title || 'بدون عنوان') + '</div>' +
      '<div class="meta note-body">' + Yawmi.esc(note.body.slice(0, 90)) + '</div>'
    : '<div class="empty">لا نوتس بعد.</div>';
}
Yawmi.bindActions(render); render(); Yawmi.loadSynced(render); Yawmi.loadDeadlines(render); Yawmi.registerSW();
setInterval(render, 60000);
