'use strict';
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  document.getElementById('goal-list').innerHTML = Yawmi.state.goals.length
    ? Yawmi.state.goals.map(function (g) { return Yawmi.taskCard(g, 'goals'); }).join('')
    : '<div class="empty">لا أهداف بعد. مثال: إنهاء Day 1–3 من خطة الـnetworking.</div>';
  document.getElementById('study-total').textContent = Yawmi.state.studyMinutes
    ? 'مجموع جلسات التركيز المنجزة: ' + Yawmi.state.studyMinutes + ' دقيقة' : '';
}
document.getElementById('goal-form').addEventListener('submit', function (e) {
  e.preventDefault();
  Yawmi.state.goals.push({ id: Yawmi.uid(),
    title: document.getElementById('goal-title').value.trim(), done: false });
  Yawmi.save(); e.target.reset(); render();
});
var timerLeft = 25 * 60, timerId = null;
function drawTimer() {
  document.getElementById('timer-display').textContent =
    String(Math.floor(timerLeft / 60)).padStart(2,'0') + ':' + String(timerLeft % 60).padStart(2,'0');
}
document.getElementById('timer-toggle').addEventListener('click', function () {
  if (timerId) { clearInterval(timerId); timerId = null; this.textContent = 'أكمل'; return; }
  this.textContent = 'إيقاف مؤقت';
  var btn = this;
  timerId = setInterval(function () {
    timerLeft--; drawTimer();
    if (timerId && timerLeft <= 0) {
      clearInterval(timerId); timerId = null; timerLeft = 25 * 60; drawTimer();
      btn.textContent = 'ابدأ';
      Yawmi.state.studyMinutes += 25; Yawmi.save(); render();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      alert('خلصت جلسة التركيز. 25 دقيقة انحسبت.');
    }
  }, 1000);
});
document.getElementById('timer-reset').addEventListener('click', function () {
  if (timerId) { clearInterval(timerId); timerId = null; }
  timerLeft = 25 * 60; drawTimer();
  document.getElementById('timer-toggle').textContent = 'ابدأ';
});
Yawmi.bindActions(render); render(); drawTimer(); Yawmi.registerSW();
