'use strict';
var MONTHS = ['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
var selectedOffset = 0;
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  document.getElementById('month-label').textContent =
    MONTHS[now.getMonth()] + ' ' + now.getFullYear();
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
}
document.getElementById('week-strip').addEventListener('click', function (e) {
  var cell = e.target.closest('[data-offset]');
  if (!cell) return;
  selectedOffset = Number(cell.getAttribute('data-offset'));
  render();
});
document.getElementById('lecture-form').addEventListener('submit', function (e) {
  e.preventDefault();
  Yawmi.state.lectures.push({ id: Yawmi.uid(),
    name: document.getElementById('lec-name').value.trim(),
    day: Number(document.getElementById('lec-day').value),
    start: document.getElementById('lec-start').value,
    end: document.getElementById('lec-end').value,
    place: document.getElementById('lec-place').value.trim() });
  Yawmi.save(); e.target.reset(); render();
});
Yawmi.bindActions(render); render(); Yawmi.loadSynced(render); Yawmi.registerSW();
