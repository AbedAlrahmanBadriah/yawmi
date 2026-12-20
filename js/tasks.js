'use strict';
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  var list = Yawmi.state.tasks.slice().sort(function (a, b) {
    return (a.done - b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999')); });
  var open = list.filter(function (t) { return !t.done; }).length;
  document.getElementById('tasks-count').textContent = open ? open + ' مفتوحة' : '';
  document.getElementById('tasks-subtitle').textContent =
    open ? open + ' مهام بانتظارك. وحدة وحدة.' : 'كل شي خالص. ارتاح.';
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
