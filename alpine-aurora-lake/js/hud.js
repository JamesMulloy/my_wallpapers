// Clock overlay. Kept clean to two lines under the time: date + next sunrise/sunset, and optional detail line.
W.HUD = (() => {
  const $ = id => document.getElementById(id);
  let last = '';

  const KEY = 'alpineAuroraLake.clockSpot', GRAB = 8, THRESHOLD = 4;
  let spot = null, drag = null;
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) spot = s;
  } catch (e) {}
  const saveSpot = () => {
    try { if (spot) localStorage.setItem(KEY, JSON.stringify(spot)); else localStorage.removeItem(KEY); } catch (e) {}
  };

  function place() {
    const hud = $('hud'), st = hud.style;
    if (!spot) { st.left = st.top = st.right = st.bottom = st.width = st.transform = ''; return; }
    st.right = st.bottom = 'auto'; st.width = 'max-content'; st.transform = 'none';
    const r = hud.getBoundingClientRect();
    st.left = W.clamp(spot.x * innerWidth, 0, Math.max(0, innerWidth - r.width)) + 'px';
    st.top = W.clamp(spot.y * innerHeight, 0, Math.max(0, innerHeight - r.height)) + 'px';
  }

  // Hit-test each rendered text line box separately so whitespace between runs doesn't start a drag.
  function hitText(x, y) {
    const hud = $('hud');
    const walker = document.createTreeWalker(hud, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const el = node.parentElement;
      if (el && getComputedStyle(el).display === 'none') continue;
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.width <= 0 || r.height <= 0) continue;
        if (x >= r.left - GRAB && x <= r.right + GRAB && y >= r.top - GRAB && y <= r.bottom + GRAB) return true;
      }
    }
    return false;
  }

  function endDrag() {
    if (drag && drag.moved) saveSpot();
    drag = null;
  }

  addEventListener('pointerdown', e => {
    endDrag();
    if (e.button !== 0 || !W.S.showclock) return;
    if (!hitText(e.clientX, e.clientY)) return;
    const hr = $('hud').getBoundingClientRect();
    drag = { sx: e.clientX, sy: e.clientY, ox: e.clientX - hr.left, oy: e.clientY - hr.top, moved: false };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!e.buttons) { endDrag(); return; }
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < THRESHOLD) return;
    drag.moved = true;
    spot = { x: (e.clientX - drag.ox) / innerWidth, y: (e.clientY - drag.oy) / innerHeight, base: W.S.clockpos };
    place();
  });
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('resize', place);

  function presetChanged(value) {
    if (!spot || spot.base === value) return;
    spot = null; drag = null; saveSpot(); place();
  }

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function fmt(hour, ampmSmall) {
    const totalMins = ((Math.floor(hour * 60 + 1e-6) % 1440) + 1440) % 1440;
    let h = Math.floor(totalMins / 60), m = totalMins % 60;
    const mm = String(m).padStart(2, '0');
    if (W.S.use24h) return `${String(h).padStart(2, '0')}:${mm}`;
    const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    return ampmSmall ? `${h}:${mm}<small>${ap}</small>` : `${h}:${mm} ${ap.toLowerCase()}`;
  }
  const dur = hrs => { const mins = Math.round((((hrs % 24) + 24) % 24) * 60), h = Math.floor(mins / 60), m = mins % 60; return h ? `${h}h ${m}m` : `${m}m`; };

  function phaseLabel(env) {
    if (env.st.polar === 'day') return env.sun.e > 0.3 ? 'Daylight' : 'Midnight sun';
    if (env.st.polar === 'night') return env.sun.e > -0.14 ? 'Polar twilight' : 'Polar night';
    const e = env.sun.e;
    if (e > 0.3) return 'Daylight';
    if (e > 0.06) return 'Golden hour';
    if (e > -0.02) return env.morning ? 'Sunrise' : 'Sunset';
    if (e > -0.14) return 'Blue hour';
    if (e > -0.38) return 'Twilight';
    return 'Night';
  }

  function greeting(d) {
    const m = d.getMonth(), day = d.getDate();
    if (m === 0 && day === 1) return 'Happy New Year';
    if (m === 9 && day === 31) return 'Happy Halloween';
    if (m === 11 && (day === 24 || day === 25)) return 'Merry Christmas';
    if (m === 6 && day === 4) return 'Happy Fourth of July';
    if (m === 1 && day === 14) return "Happy Valentine's Day";
    return '';
  }

  function update(env) {
    const S = W.S, hud = $('hud');
    hud.className = (S.showclock ? '' : 'hidden ') + S.clockpos;
    hud.style.setProperty('--hud-scale', W.clamp(S.clocksize, 25, 300) / 100);
    if (!S.showclock) return;
    const d = env.date, st = env.st, detail = S.infodetail;
    const dispMins = ((Math.floor((((env.h % 24) + 24) % 24) * 60 + 1e-6) % 1440) + 1440) % 1440;
    const key = [
      d.getFullYear(), d.getMonth(), d.getDate(), dispMins, S.use24h, detail, S.clockpos, S.clocksize, S.seasonal,
      env.sun.up ? 1 : 0, st.polar || '', st.rise != null ? Math.round(st.rise * 60) : '', st.set != null ? Math.round(st.set * 60) : '',
      phaseLabel(env), env.weather, env.foliage ? env.foliage.name : ''
    ].join('|');
    if (key === last) return;
    last = key;
    $('time').innerHTML = fmt(env.h, true);
    const h = env.h, night = !env.sun.up, next = st.polar ? null : (night ? st.rise : st.set);
    const parts = [];
    const g = S.seasonal ? greeting(d) : '';
    if (g) parts.push(g);
    parts.push(`${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`);
    if (detail !== 'off') {
      parts.push(st.polar ? (st.polar === 'day' ? 'Midnight sun' : 'Polar night') : `${night ? 'Sunrise' : 'Sunset'} ${fmt(next)}`);
    }
    $('date').textContent = parts.join('  \u00b7  ');
    const info = $('info');
    info.className = detail === 'all' ? '' : 'hidden';
    if (detail === 'all') {
      const wx = { clear: 'Clear', cloudy: 'Partly cloudy', rain: 'Rain', snow: 'Snow' }[env.weather];
      const illum = Math.round((1 - Math.cos(env.phase * Math.PI * 2)) / 2 * 100);
      const phaseText = st.polar ? phaseLabel(env) : `${phaseLabel(env)}, ${night ? 'sunrise' : 'sunset'} in ${dur(next - h)}`;
      info.textContent = [phaseText, wx, env.foliage && env.foliage.name, `${W.phaseName(env.phase)} ${illum}%`].filter(Boolean).join('  \u00b7  ');
    }
    place();
  }

  return { update, presetChanged, reset: () => { last = ''; } };
})();
