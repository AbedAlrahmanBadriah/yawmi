'use strict';
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  var html = '';
  for (var i = 0; i < 7; i++) {
    var day = (now.getDay() + i) % 7, list = Yawmi.lecturesOn(day);
    html += '<div class="day-title">' + Yawmi.DAYS[day] +
      (i === 0 ? ' <span class="today-tag">اليوم</span>' : '') + '</div>';
    html += list.length
      ? list.map(function (l) { return Yawmi.lectureCard(l, now, true); }).join('')
      : '<div class="empty">لا محاضرات</div>';
  }
  document.getElementById('week-schedule').innerHTML = html;
}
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
