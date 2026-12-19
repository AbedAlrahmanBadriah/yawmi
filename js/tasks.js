'use strict';
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  var list = Yawmi.state.tasks.slice().sort(function (a, b) {
    return (a.done - b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999')); });
  document.getElementById('task-list').innerHTML = list.length
    ? list.map(function (t) { return Yawmi.taskCard(t, 'tasks'); }).join('')
    : '<div class="empty">لا مهام. أضف أول مهمة فوق.</div>';
}
document.getElementById('task-form').addEventListener('submit', function (e) {
  e.preventDefault();
  Yawmi.state.tasks.push({ id: Yawmi.uid(),
    title: document.getElementById('task-title').value.trim(),
    due: document.getElementById('task-due').value || null, done: false });
  Yawmi.save(); e.target.reset(); render();
});
Yawmi.bindActions(render); render(); Yawmi.registerSW();
