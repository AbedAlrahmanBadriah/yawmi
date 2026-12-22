'use strict';
/* Yawmi cross-device sync via Supabase (free tier).
   Whole-state blob in one RLS-protected row (public.yawmi_state),
   last-write-wins by timestamp. localStorage stays the offline cache.
   Privacy gate: signed out, only the sign-in screen shows — no personal
   data renders on any page (head script locks before first paint,
   store.js loads nothing). A cached session counts, so offline use on
   a signed-in device keeps working. Signing in adds push/pull. Minimal fetch client — no supabase-js bundle.
   Auth: email + password (no redirect URLs, works in the standalone
   PWA on any host). Publishable key is safe to embed; RLS does the
   real protection (owner-only policies, see setup SQL). */
var YawmiSync = (function () {
  var SUPABASE_URL = 'https://jztrqrucrbfwknqdbucm.supabase.co';
  var PUBLISHABLE_KEY = 'sb_publishable_ybU6gxbOkjxuTOozLpcKcg_1S4cUrMZ';
  var SESSION_KEY = 'yawmi_session';
  var META_KEY = 'yawmi_sync_meta';

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function writeJSON(key, val) {
    try {
      if (val === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  var session = readJSON(SESSION_KEY);
  if (!session || !session.access_token || !session.user) session = null;
  var meta = readJSON(META_KEY) || {};
  if (typeof meta.localAt !== 'number') meta.localAt = 0;
  meta.dirty = !!meta.dirty;
  function saveMeta() { writeJSON(META_KEY, meta); }

  var status = session ? 'idle' : 'signed-out'; /* idle|syncing|synced|offline|setup|error|signed-out */
  var statusEl = null, cardEl = null, cardMode = null;
  var pushTimer = null, syncing = false, lastSyncAt = 0;

  /* ---------- blob helpers ---------- */
  function collectBlob() {
    var netOpen = false;
    try { netOpen = localStorage.getItem('yawmi_net_open') === '1'; } catch (e) {}
    return { v: 1, state: Yawmi.state, submitted: Yawmi.submittedMap(), netOpen: netOpen };
  }
  function blobEmpty(b) {
    if (!b || !b.state) return true;
    var s = b.state;
    var arrays = ['lectures', 'tasks', 'goals', 'notes', 'netDone'];
    for (var i = 0; i < arrays.length; i++) {
      if (Array.isArray(s[arrays[i]]) && s[arrays[i]].length) return false;
    }
    if (s.studyMinutes) return false;
    if (b.submitted && Object.keys(b.submitted).length) return false;
    return true;
  }
  function canon(x) {
    if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
    if (x && typeof x === 'object') {
      return '{' + Object.keys(x).sort().map(function (k) {
        return JSON.stringify(k) + ':' + canon(x[k]);
      }).join(',') + '}';
    }
    return JSON.stringify(x);
  }

  /* ---------- HTTP ---------- */
  function api(path, opts) {
    opts = opts || {};
    var headers = { 'apikey': PUBLISHABLE_KEY, 'Content-Type': 'application/json' };
    if (session && session.access_token) headers['Authorization'] = 'Bearer ' + session.access_token;
    if (opts.headers) Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
    return fetch(SUPABASE_URL + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      keepalive: !!opts.keepalive
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) {}
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }
  function refreshSession() {
    if (!session || !session.refresh_token) return Promise.resolve(false);
    var keep = session;
    session = null; /* so api() sends no stale Authorization */
    return api('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: { refresh_token: keep.refresh_token }
    }).then(function (r) {
      if (r.ok && r.data && r.data.access_token) { setSession(r.data); return true; }
      session = null; writeJSON(SESSION_KEY, null);
      return false;
    }).catch(function () { session = keep; return false; });
  }
  function ensureFresh() {
    if (!session) return Promise.resolve(false);
    if (session.expires_at && session.expires_at - Date.now() > 60000) return Promise.resolve(true);
    return refreshSession();
  }
  function setSession(data) {
    session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + (data.expires_in || 3600) * 1000,
      user: { id: data.user.id, email: data.user.email }
    };
    writeJSON(SESSION_KEY, session);
  }

  /* ---------- sync core ---------- */
  function setStatus(s) {
    status = s;
    if (statusEl) statusEl.textContent = statusText();
  }
  function statusText() {
    if (!session) return '';
    switch (status) {
      case 'syncing': return 'جارٍ المزامنة…';
      case 'synced': return '✓ مُزامَن';
      case 'offline': return 'بدون اتصال — رح تتزامن لما يرجع النت';
      case 'setup': return 'لسا ما تجهّزت قاعدة البيانات على Supabase';
      case 'error': return 'صار خطأ بالمزامنة — رح نعيد المحاولة';
      default: return meta.dirty ? 'في تغييرات لسا ما تزامنت' : '✓ مُزامَن';
    }
  }
  function pushBlob(keepalive) {
    var at = Math.max(meta.localAt, Date.now());
    return api('/rest/v1/yawmi_state', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: { user_id: session.user.id, data: collectBlob(), updated_at: new Date(at).toISOString() },
      keepalive: keepalive
    }).then(function (r) {
      if (r.ok) { meta.dirty = false; meta.localAt = at; saveMeta(); setStatus('synced'); return true; }
      handleDataError(r);
      return false;
    });
  }
  function handleDataError(r) {
    if (r.status === 404 || (r.data && r.data.code === 'PGRST205')) setStatus('setup');
    else if (r.status === 401 || r.status === 403) setStatus('error');
    else setStatus('error');
  }
  function pullBlob(row) {
    var remote = row.data || {};
    var changed = canon(collectBlob()) !== canon({
      v: 1, state: remote.state || {}, submitted: remote.submitted || {},
      netOpen: !!remote.netOpen
    });
    Yawmi.applyRemote(remote);
    meta.dirty = false;
    meta.localAt = Date.parse(row.updated_at) || Date.now();
    saveMeta();
    setStatus('synced');
    /* Pages render from Yawmi.state at load; a reload is the reliable
       way to repaint everything after a pull. Only when data changed,
       and after reload localAt == server time so it cannot loop. */
    if (changed) location.reload();
  }
  function syncNow(retried) {
    if (!session || syncing) return Promise.resolve();
    syncing = true;
    setStatus('syncing');
    return ensureFresh().then(function (fresh) {
      if (!fresh || !session) { syncing = false; renderCard(); return; }
      return api('/rest/v1/yawmi_state?select=data,updated_at&user_id=eq.' + session.user.id)
        .then(function (r) {
          if (r.status === 401 && !retried) {
            return refreshSession().then(function (ok) {
              syncing = false;
              if (ok) return syncNow(true);
              renderCard();
            });
          }
          if (!r.ok) { handleDataError(r); syncing = false; return; }
          lastSyncAt = Date.now();
          var row = Array.isArray(r.data) && r.data.length ? r.data[0] : null;
          var done = function () { syncing = false; };
          if (!row) return pushBlob(false).then(done, done); /* first login: migrate local up */
          var serverAt = Date.parse(row.updated_at) || 0;
          if (blobEmpty(collectBlob()) && !blobEmpty(row.data)) { pullBlob(row); done(); return; }
          if (meta.dirty || meta.localAt > serverAt) return pushBlob(false).then(done, done);
          if (serverAt > meta.localAt) { pullBlob(row); done(); return; }
          setStatus('synced'); done();
        });
    }).catch(function () {
      syncing = false;
      setStatus(navigator.onLine === false ? 'offline' : 'error');
    });
  }
  function fetchCalendar(retried) {
    if (!session) return Promise.resolve(null);
    return ensureFresh().then(function (fresh) {
      if (!fresh || !session) return null;
      return api('/rest/v1/yawmi_calendar?select=lectures,deadlines,source,updated_at&id=eq.1')
        .then(function (r) {
          if (r.status === 401 && !retried) {
            return refreshSession().then(function (ok) {
              return ok ? fetchCalendar(true) : null;
            });
          }
          return r.ok && Array.isArray(r.data) && r.data.length ? r.data[0] : null;
        });
    }).catch(function () { return null; });
  }
  function markDirty() {
    meta.localAt = Date.now();
    meta.dirty = true;
    saveMeta();
    if (!session) return;
    if (status === 'synced' || status === 'idle') setStatus('idle');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(syncNow, 1500);
  }

  /* ---------- auth ---------- */
  function authErrorText(r) {
    var code = r.data && (r.data.error_code || r.data.code);
    var msg = (r.data && (r.data.msg || r.data.message)) || '';
    if (code === 'invalid_credentials' || /invalid login/i.test(msg)) return 'الإيميل أو كلمة السر غلط.';
    if (code === 'email_not_confirmed' || /not confirmed/i.test(msg)) {
      return 'الحساب لسا مش مؤكّد. افتح رابط التأكيد اللي وصلك بالإيميل، أو عطّل Confirm email من لوحة Supabase وبعدها سجّل دخول.';
    }
    if (code === 'user_already_exists' || /already registered/i.test(msg)) {
      return 'هادا الإيميل مسجّل أصلاً — سجّل دخول بدل إنشاء حساب.';
    }
    if (code === 'weak_password' || /password/i.test(msg)) return 'كلمة السر قصيرة — خلّيها 6 أحرف على الأقل.';
    if (code === 'validation_failed' || /invalid email/i.test(msg)) return 'تأكد من صيغة الإيميل.';
    return 'صار خطأ، جرّب مرة تانية.';
  }
  function signIn(email, password) {
    return api('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email: email, password: password }
    }).then(function (r) {
      if (r.ok && r.data && r.data.access_token) {
        setSession(r.data);
        location.reload(); /* unlock + render; mount() syncs/pulls */
        return null;
      }
      return authErrorText(r);
    }).catch(function () { return 'ما في اتصال — تأكد من النت وجرّب تاني.'; });
  }
  function signUp(email, password) {
    return api('/auth/v1/signup', {
      method: 'POST', body: { email: email, password: password }
    }).then(function (r) {
      if (r.ok && r.data && r.data.access_token) {
        setSession(r.data);
        location.reload(); /* unlock + render; mount() syncs/pulls */
        return null;
      }
      if (r.ok && r.data && r.data.id) {
        /* Account created but no session: email confirmation is on. */
        return 'تم إنشاء الحساب. أكّد الإيميل من الرابط اللي وصلك، أو عطّل Confirm email من لوحة Supabase، وبعدها سجّل دخول من هون.';
      }
      return authErrorText(r);
    }).catch(function () { return 'ما في اتصال — تأكد من النت وجرّب تاني.'; });
  }
  function signOut() {
    var token = session && session.access_token;
    session = null;
    writeJSON(SESSION_KEY, null);
    try { localStorage.removeItem('yawmi_calendar_cache'); } catch (e) {}
    setStatus('signed-out');
    if (token) {
      api('/auth/v1/logout', { method: 'POST', keepalive: true,
        headers: { 'Authorization': 'Bearer ' + token } }).catch(function () {});
    }
    lockAndReload(); /* hide everything now, purge rendered data */
  }
  /* Session lost while the app was open (sign-out, revoked refresh):
     lock the UI immediately and reload so no personal data stays in
     the DOM. After reload the head script locks before paint, so this
     cannot loop. */
  function lockAndReload() {
    if (document.documentElement.classList.contains('gate-locked')) { renderCard(); return; }
    document.documentElement.classList.add('gate-locked');
    renderCard();
    /* Guard: if storage writes are failing, the dead session would
       survive the reload and lock again forever — page looks frozen
       and taps never land. Reload at most once per 15s. */
    var last = 0;
    try { last = +sessionStorage.getItem('yawmi_gate_reload') || 0; } catch (e) {}
    if (Date.now() - last < 15000) return;
    try { sessionStorage.setItem('yawmi_gate_reload', String(Date.now())); } catch (e) {}
    location.reload();
  }

  /* ---------- UI ---------- */
  function esc(s) { return Yawmi.esc(s); }
  function renderCard() {
    if (!cardEl) return;
    if (!session && !document.documentElement.classList.contains('gate-locked')) {
      lockAndReload();
      return;
    }
    placeCard();
    var mode = session ? 'in' : 'gate';
    if (mode === cardMode && cardEl.firstChild) return; /* keep typed input + focus */
    cardMode = mode;
    if (session) {
      cardEl.className = 'sync-line';
      cardEl.innerHTML =
        '<span class="sync-status" id="sync-status"></span>' +
        '<span class="sync-email" dir="ltr">' + esc(session.user.email || '') + '</span>' +
        '<button type="button" class="sync-out" id="sync-out">تسجيل خروج</button>';
      statusEl = document.getElementById('sync-status');
      setStatus(status === 'signed-out' ? 'idle' : status);
      document.getElementById('sync-out').addEventListener('click', signOut);
    } else {
      statusEl = null;
      cardEl.className = 'gate';
      cardEl.innerHTML =
        '<div class="card sync-card gate-card">' +
        '<div class="gate-logo">يومي</div>' +
        '<div class="sync-title gate-title">أهلاً فيك</div>' +
        '<p class="sync-text">سجّل دخول عشان تشوف يومك — محاضراتك ومهامك وخططك ونوتاتك. بتضل مسجّل على هادا الجهاز، وكل شي بيتزامن بين أجهزتك.</p>' +
        '<form id="sync-form">' +
        '<label>الإيميل<input id="sync-email" type="email" dir="ltr" autocomplete="email" required></label>' +
        '<label>كلمة السر<input id="sync-password" type="password" dir="ltr" autocomplete="current-password" required minlength="6"></label>' +
        '<p class="sync-error" id="sync-error" hidden></p>' +
        '<div class="row">' +
        '<button type="submit" class="btn-primary btn-small" id="sync-in">تسجيل الدخول</button>' +
        '<button type="button" class="btn-ghost btn-small" id="sync-up">إنشاء حساب</button>' +
        '</div></form></div>';
      var form = document.getElementById('sync-form');
      var err = document.getElementById('sync-error');
      function attempt(fn) {
        var email = document.getElementById('sync-email').value.trim();
        var password = document.getElementById('sync-password').value;
        if (!email || password.length < 6) {
          err.textContent = 'عبّي الإيميل وكلمة سر من 6 أحرف على الأقل.';
          err.hidden = false;
          return;
        }
        err.hidden = true;
        fn(email, password).then(function (problem) {
          if (problem) { err.textContent = problem; err.hidden = false; }
        });
      }
      form.addEventListener('submit', function (e) { e.preventDefault(); attempt(signIn); });
      document.getElementById('sync-up').addEventListener('click', function () { attempt(signUp); });
    }
  }
  /* Placement: signed-in status lives in the sidebar footer on wide
     screens (>=768px, per the approved desktop design) and at the end
     of main on phone. Signed out, the card is the full-screen privacy
     gate on body. Crossing the breakpoint moves the node. */
  var wideMq = window.matchMedia ? window.matchMedia('(min-width: 768px)') : null;
  function placeCard() {
    if (!cardEl) return;
    if (!session) { document.body.appendChild(cardEl); return; }
    var main = document.querySelector('main');
    var side = document.querySelector('.side-sync');
    if (session && side && wideMq && wideMq.matches) {
      side.appendChild(cardEl);
      return;
    }
    if (!main) return;
    main.appendChild(cardEl);
  }
  function mount() {
    if (!document.querySelector('main')) return;
    cardEl = document.createElement('section');
    placeCard();
    renderCard();
    if (wideMq) {
      var onMq = function () { placeCard(); };
      if (wideMq.addEventListener) wideMq.addEventListener('change', onMq);
      else if (wideMq.addListener) wideMq.addListener(onMq);
    }
    if (session) syncNow();
  }

  /* ---------- lifecycle ---------- */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      if (session && meta.dirty) pushBlob(true).catch(function () {});
    } else if (session && Date.now() - lastSyncAt > 15000) {
      syncNow();
    }
  });
  window.addEventListener('focus', function () {
    if (session && Date.now() - lastSyncAt > 15000) syncNow();
  });
  window.addEventListener('online', function () { if (session) syncNow(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  return { markDirty: markDirty, syncNow: syncNow, fetchCalendar: fetchCalendar };
})();
