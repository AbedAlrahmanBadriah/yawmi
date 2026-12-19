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
function render() {
  var now = new Date(), S = Yawmi.state;
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  var list = Yawmi.lecturesOn(now.getDay());
  var hm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  var next = list.filter(function (l) { return l.end > hm; })[0];
  document.getElementById('w-next').innerHTML = next
    ? '<div class="kicker">' + (hm >= next.start ? 'NOW' : 'NEXT LECTURE') + '</div>' +
      '<div class="big" dir="auto">' + Yawmi.esc(next.name) + '</div>' +
      '<div class="meta"><span class="mono">' + Yawmi.esc(next.start) + '–' + Yawmi.esc(next.end) + '</span>' +
      (next.place ? ' · ' + Yawmi.esc(next.place) : '') + '</div>'
    : '<div class="kicker">اليوم</div><div class="big">لا محاضرات متبقية</div>' +
      '<div class="meta">وقت للمهام والدراسة.</div>';
  var due = S.tasks.filter(function (t) { return !t.done && (!t.due || t.due <= Yawmi.todayStr()); });
  document.getElementById('w-tasks-count').innerHTML =
    '<div class="kicker">TASKS DUE</div><div class="stat">' + due.length + '</div>' +
    '<div class="meta">' + (due.length ? 'أقربها: ' + Yawmi.esc(due[0].title) : 'نظيف، لا شي مستحق') + '</div>';
  document.getElementById('w-study').innerHTML =
    '<div class="kicker">FOCUS</div><div class="stat">' + S.studyMinutes +
    '<span class="stat-unit"> دقيقة</span></div>' +
    '<div class="meta"><a class="widget-link" href="pages/study.html">New session ←</a></div>';
  document.getElementById('today-lectures').innerHTML = list.length
    ? list.map(function (l) { return Yawmi.lectureCard(l, now, false); }).join('')
    : '<div class="empty">لا محاضرات اليوم. أضف دوامك من تبويب الدوام.</div>';
  document.getElementById('today-tasks').innerHTML = due.length
    ? due.map(function (t) { return Yawmi.taskCard(t, 'tasks'); }).join('')
    : '<div class="empty">لا مهام مستحقة.</div>';
  var goals = S.goals.filter(function (g) { return !g.done; });
  document.getElementById('today-goals').innerHTML = goals.length
    ? goals.slice(0, 3).map(function (g) { return Yawmi.taskCard(g, 'goals'); }).join('')
    : '<div class="empty">لا أهداف مفتوحة.</div>';
  var upcoming = Yawmi.deadlines().filter(function (d) {
    return new Date(d.due) >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }).slice(0, 4);
  document.getElementById('today-deadlines').innerHTML = upcoming.length
    ? upcoming.map(function (d) {
        var due = new Date(d.due);
        var days = Math.round((new Date(due.getFullYear(), due.getMonth(), due.getDate()) -
          new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
        var when = days === 0 ? 'اليوم' : days === 1 ? 'بكرة' : 'بعد ' + days + ' أيام';
        var urgent = days <= 1;
        return '<div class="card lecture">' +
          '<div><div class="name" dir="auto">' + Yawmi.esc(d.title) + '</div>' +
          '<div class="meta">' + (d.kind === 'exam' ? 'امتحان' : 'تسليم') +
          (d.place ? ' · ' + Yawmi.esc(d.place) : '') + '</div></div>' +
          '<div style="text-align:end"><div class="mono">' +
          Yawmi.esc(d.due.slice(5, 10)) + ' ' + Yawmi.esc(d.due.slice(11)) + '</div>' +
          '<div class="meta"' + (urgent ? ' style="color:var(--accent);font-weight:700"' : '') + '>' +
          when + '</div><div class="countdown">' + remaining(due, now) +
          '</div></div></div>';
      }).join('')
    : '<div class="empty">لا تسليمات أو امتحانات قادمة بالكالندر.</div>';
  var note = S.notes[S.notes.length - 1];
  document.getElementById('today-note').innerHTML = note
    ? '<div class="note-title" dir="auto">' + Yawmi.esc(note.title || 'بدون عنوان') + '</div>' +
      '<div class="meta note-body">' + Yawmi.esc(note.body.slice(0, 90)) + '</div>'
    : '<div class="empty">لا نوتس بعد.</div>';
}
Yawmi.bindActions(render); render(); Yawmi.loadSynced(render); Yawmi.loadDeadlines(render); Yawmi.registerSW();
