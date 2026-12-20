'use strict';
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  document.getElementById('notes-count').textContent =
    Yawmi.state.notes.length ? Yawmi.state.notes.length + ' نوتس' : '';
  document.getElementById('note-list').innerHTML = Yawmi.state.notes.length
    ? Yawmi.state.notes.slice().reverse().map(function (n) {
        return '<div class="card note-card">' +
          (n.title ? '<div class="note-title" dir="auto">' + Yawmi.esc(n.title) + '</div>' : '') +
          '<div class="note-body" dir="auto">' + Yawmi.esc(n.body) + '</div>' +
          '<div class="note-foot"><span class="note-date">' + Yawmi.esc(n.date) + '</span>' +
          '<button class="del" data-del-notes="' + n.id + '" aria-label="حذف">✕</button></div></div>';
      }).join('')
    : '<div class="empty">لا نوتس بعد.</div>';
}
document.getElementById('note-form').addEventListener('submit', function (e) {
  e.preventDefault();
  var body = document.getElementById('note-body').value.trim(); if (!body) return;
  Yawmi.state.notes.push({ id: Yawmi.uid(),
    title: document.getElementById('note-title').value.trim(),
    body: body, date: Yawmi.todayStr() });
  Yawmi.save(); e.target.reset(); render();
});
Yawmi.bindActions(render); render(); Yawmi.registerSW();
