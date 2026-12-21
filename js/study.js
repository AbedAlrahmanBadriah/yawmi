'use strict';
function render() {
  var now = new Date();
  document.getElementById('today-date').textContent =
    Yawmi.DAYS[now.getDay()] + ' · ' + Yawmi.todayStr(now);
  var openGoals = Yawmi.state.goals.filter(function (g) { return !g.done; }).length;
  document.getElementById('goals-count').textContent = openGoals ? openGoals + ' مفتوحة' : '';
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
var timerLeft = 25 * 60, timerId = null, timerEndAt = null;
function drawTimer() {
  document.getElementById('timer-display').textContent =
    String(Math.floor(timerLeft / 60)).padStart(2,'0') + ':' + String(timerLeft % 60).padStart(2,'0');
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } timerEndAt = null; }
document.getElementById('timer-toggle').addEventListener('click', function () {
  var btn = this;
  if (timerId) {
    timerLeft = Math.max(0, Math.round((timerEndAt - Date.now()) / 1000));
    stopTimer(); drawTimer(); btn.textContent = 'أكمل'; return;
  }
  btn.textContent = 'إيقاف مؤقت';
  timerEndAt = Date.now() + timerLeft * 1000;
  timerId = setInterval(function () {
    timerLeft = Math.round((timerEndAt - Date.now()) / 1000);
    if (timerLeft <= 0) {
      stopTimer(); timerLeft = 25 * 60; drawTimer();
      btn.textContent = 'ابدأ';
      Yawmi.state.studyMinutes += 25; Yawmi.save(); render();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      alert('خلصت جلسة التركيز. 25 دقيقة انحسبت.');
      return;
    }
    drawTimer();
  }, 500);
});
document.getElementById('timer-reset').addEventListener('click', function () {
  stopTimer();
  timerLeft = 25 * 60; drawTimer();
  document.getElementById('timer-toggle').textContent = 'ابدأ';
});
Yawmi.bindActions(render); render(); drawTimer(); Yawmi.registerSW();

var NET_PLAN = [
  { phase: 'الأسابيع 1–2 · الأساس', items: [
    'حساب Skills for All + تنزيل Packet Tracer',
    'Jeremy Days 1–12: أجهزة الشبكة، OSI/TCP-IP، Ethernet، IPv4',
    'Subnetting كل يوم 15 دقيقة',
    'لاب: PC + Switch + Router وخلي الـping يشتغل',
    'Wireshark: التقط ping وDNS وHTTP واقرأهم'] },
  { phase: 'الأسابيع 3–5 · Switching', items: [
    'Jeremy: VLANs، Trunking، STP، EtherChannel',
    'لاب أسبوعي: شبكة مكتب بـ3 VLANs + Router-on-a-stick',
    'Linux: ip, ss, dig, traceroute, tcpdump'] },
  { phase: 'الأسابيع 6–8 · Routing والخدمات', items: [
    'Jeremy: Static routing، OSPF، DHCP، DNS، NAT، ACLs',
    'لاب: شبكتين بـOSPF + NAT + ACL',
    'مشروع: أداة ping/port scanner بـC أو Python'] },
  { phase: 'الأسابيع 9–10 · أمان ولاسلكي وIPv6', items: [
    'Jeremy: أمان الشبكات، Wireless، IPv6',
    'Wireshark أعمق: TCP handshake وTLS وDNS',
    'ابدأ Python for Network Engineers (Kirk Byers)'] },
  { phase: 'الأسابيع 11–12 · أتمتة ومشروع ختامي', items: [
    'Cisco DevNet Sandbox: لابات أتمتة',
    'Mega Lab تبع Jeremy: شبكة كاملة من الصفر',
    'وثّق المشروع على GitHub والبورتفوليو'] }
];
function renderNet() {
  var done = Yawmi.state.netDone || [];
  var total = 0, finished = 0, html = '';
  NET_PLAN.forEach(function (ph, pi) {
    html += '<div class="net-phase">' + Yawmi.esc(ph.phase) + '</div>';
    ph.items.forEach(function (item, ii) {
      var id = pi + '-' + ii; total++;
      var isDone = done.indexOf(id) !== -1; if (isDone) finished++;
      html += '<div class="task' + (isDone ? ' is-done' : '') + '">' +
        '<button class="check" data-net="' + id + '" aria-label="إنجاز">' + (isDone ? '✓' : '') + '</button>' +
        '<div class="task-main"><div class="title" dir="auto">' + Yawmi.esc(item) + '</div></div></div>';
    });
  });
  document.getElementById('net-plan').innerHTML = html;
  var pct = total ? Math.round(finished / total * 100) : 0;
  document.getElementById('net-progress').textContent =
    'أنجزت ' + finished + ' من ' + total + ' خطوات · ' + pct + '% — كل مفهوم = لاب بإيدك';
  document.getElementById('net-bar').style.width = pct + '%';
  document.getElementById('net-pct').textContent = pct + '%';
  if (window.YawmiAnim) YawmiAnim.progress();
}
document.getElementById('net-plan').addEventListener('click', function (e) {
  var el = e.target.closest('[data-net]'); if (!el) return;
  var id = el.getAttribute('data-net');
  Yawmi.state.netDone = Yawmi.state.netDone || [];
  var i = Yawmi.state.netDone.indexOf(id);
  if (i === -1) Yawmi.state.netDone.push(id); else Yawmi.state.netDone.splice(i, 1);
  Yawmi.save();
  if (window.YawmiAnim) YawmiAnim.toggleFx(el, i === -1, renderNet);
  else renderNet();
});
renderNet();

/* Networking plan collapses into its card header (progress + chevron);
   tap expands phases/steps. UI state only — separate key, yawmi_v1 untouched. */
var netOpen = false;
try { netOpen = localStorage.getItem('yawmi_net_open') === '1'; } catch (e) {}
function applyNetOpen(animate) {
  var card = document.getElementById('net-card');
  var body = document.getElementById('net-body');
  card.classList.toggle('is-open', netOpen);
  document.getElementById('net-toggle').setAttribute('aria-expanded', String(netOpen));
  if (animate && window.YawmiAnim) YawmiAnim.collapse(body, netOpen);
  else body.hidden = !netOpen;
}
document.getElementById('net-toggle').addEventListener('click', function () {
  netOpen = !netOpen;
  try { localStorage.setItem('yawmi_net_open', netOpen ? '1' : '0'); } catch (e) {}
  if (window.YawmiSync) YawmiSync.markDirty();
  applyNetOpen(true);
});
applyNetOpen(false);
