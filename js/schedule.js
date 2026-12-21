'use strict';
var MONTHS = ['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
var selectedOffset = 0;
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  var selDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + selectedOffset);
  document.getElementById('month-label').textContent =
    MONTHS[selDate.getMonth()] + ' ' + selDate.getFullYear();
  var strip = '';
  for (var i = 0; i < 7; i++) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    var has = Yawmi.lecturesOn(d.getDay()).length > 0;
    strip += '<button type="button" role="tab" data-offset="' + i + '" class="day-cell' +
      (i === selectedOffset ? ' is-selected' : '') + (i === 0 ? ' is-today' : '') + '">' +
      '<span class="dow">' + Yawmi.DAYS[d.getDay()].slice(2) + '</span>' +
      '<span class="dnum">' + d.getDate() + '</span>' +
      '<span class="d-dot' + (has ? '' : ' none') + '"></span></button>';
  }
  document.getElementById('week-strip').innerHTML = strip;
  var sel = new Date(now.getFullYear(), now.getMonth(), now.getDate() + selectedOffset);
  var list = Yawmi.lecturesOn(sel.getDay());
  document.getElementById('day-heading').textContent =
    (selectedOffset === 0 ? 'محاضرات اليوم' : 'محاضرات ' + Yawmi.DAYS[sel.getDay()]);
  document.getElementById('day-count').textContent =
    list.length ? list.length + ' محاضرات' : '';
  document.getElementById('day-schedule').innerHTML = list.length
    ? list.map(function (l) { return Yawmi.lectureCard(l, now, true); }).join('')
    : '<div class="empty">لا محاضرات بهاليوم. استراحة.</div>';
  renderWeek(now);
}
/* Desktop/iPad week view (Sun-Sat columns). Rendered always; CSS shows
   it only >=768px, where the phone strip/day list are hidden. Uses the
   same lecturesOn data (synced + manual); manual lectures keep their
   delete button. Hour range grows past 08:00-18:00 if a lecture does. */
function hmToMin(hm) { var p = hm.split(':'); return (+p[0]) * 60 + (+p[1]); }
function renderWeek(now) {
  var el = document.getElementById('week-view');
  if (!el) return;
  var HOUR = 56;
  var sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  var days = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i);
    days.push({ date: d, list: Yawmi.lecturesOn(i) });
  }
  var startH = 8, endH = 18;
  days.forEach(function (day) {
    day.list.forEach(function (l) {
      startH = Math.min(startH, Math.floor(hmToMin(l.start) / 60));
      endH = Math.max(endH, Math.ceil(hmToMin(l.end) / 60));
    });
  });
  var height = (endH - startH) * HOUR;
  var last = days[6].date;
  var range = (sunday.getMonth() === last.getMonth()
    ? sunday.getDate() + '–' + last.getDate() + ' ' + MONTHS[last.getMonth()]
    : sunday.getDate() + ' ' + MONTHS[sunday.getMonth()] + ' – ' +
      last.getDate() + ' ' + MONTHS[last.getMonth()]) + ' ' + last.getFullYear();
  var html = '<div class="week-title"><span class="wt-name">الجدول الأسبوعي</span>' +
    '<span class="wt-range">أسبوع ' + range + '</span></div>' +
    '<div class="week-head"><div></div>';
  days.forEach(function (day, i) {
    html += '<div class="day-head' + (i === now.getDay() ? ' is-today' : '') +
      (day.list.length ? '' : ' quiet') + '"><div class="dn">' + Yawmi.DAYS[i] +
      '</div><span class="dd">' + day.date.getDate() + '</span></div>';
  });
  html += '</div><div class="week-body"><div class="week-gutter" aria-hidden="true" style="height:' + height + 'px">';
  for (var h = startH; h <= endH; h++) {
    html += '<span style="top:' + ((h - startH) * HOUR) + 'px">' +
      String(h).padStart(2, '0') + ':00</span>';
  }
  html += '</div>';
  var nowMin = now.getHours() * 60 + now.getMinutes();
  days.forEach(function (day, i) {
    html += '<div class="week-col' + (i === now.getDay() ? ' is-today' : '') +
      '" style="height:' + height + 'px">';
    if (!day.list.length) html += '<div class="week-empty" aria-hidden="true">—</div>';
    /* Greedy lanes so overlapping manual lectures sit side by side */
    var lanes = [], placed = [];
    day.list.forEach(function (l) {
      var lane = 0;
      while (lanes[lane] !== undefined && lanes[lane] > hmToMin(l.start)) lane++;
      lanes[lane] = hmToMin(l.end);
      placed.push({ l: l, lane: lane });
    });
    var laneCount = Math.max(1, lanes.length);
    placed.forEach(function (pl) {
      var l = pl.l;
      var top = (hmToMin(l.start) - startH * 60) / 60 * HOUR;
      var hgt = Math.max(30, (hmToMin(l.end) - hmToMin(l.start)) / 60 * HOUR);
      var w = 100 / laneCount;
      html += '<div class="week-block" style="top:' + top + 'px;height:' + hgt +
        'px;inset-inline-start:calc(' + (pl.lane * w) + '% + 5px);width:calc(' + w + '% - 10px)">' +
        (l.id ? '<button class="del" data-del-lecture="' + l.id + '" aria-label="حذف">✕</button>' : '') +
        '<div class="bn" dir="auto">' + Yawmi.esc(l.name) + '</div>' +
        '<div class="bt">' + Yawmi.esc(l.start) + '–' + Yawmi.esc(l.end) + '</div>' +
        (l.place ? '<div class="br" dir="auto">' + Yawmi.esc(l.place) + '</div>' : '') +
        '</div>';
    });
    if (i === now.getDay() && nowMin >= startH * 60 && nowMin <= endH * 60) {
      html += '<div class="week-now" style="top:' +
        ((nowMin - startH * 60) / 60 * HOUR) + 'px"><span class="now-tag">الآن</span></div>';
    }
    html += '</div>';
  });
  html += '</div>';
  el.innerHTML = html;
}
document.getElementById('week-strip').addEventListener('click', function (e) {
  var cell = e.target.closest('[data-offset]');
  if (!cell) return;
  selectedOffset = Number(cell.getAttribute('data-offset'));
  render();
});
document.getElementById('lecture-form').addEventListener('submit', function (e) {
  e.preventDefault();
  var start = document.getElementById('lec-start').value;
  var end = document.getElementById('lec-end').value;
  if (!start || !end || end <= start) { alert('وقت النهاية لازم يكون بعد وقت البداية.'); return; }
  var day = Number(document.getElementById('lec-day').value);
  Yawmi.state.lectures.push({ id: Yawmi.uid(),
    name: document.getElementById('lec-name').value.trim(),
    day: day,
    start: start,
    end: end,
    place: document.getElementById('lec-place').value.trim() });
  Yawmi.save(); e.target.reset();
  selectedOffset = (day - new Date().getDay() + 7) % 7;
  render();
});
Yawmi.bindActions(render); render(); Yawmi.loadSynced(render); Yawmi.registerSW();
setInterval(render, 60000);
