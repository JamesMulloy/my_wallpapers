// Clock overlay. Kept to two lines under the time: the date with the next sunrise/sunset, and (only with
// "Everything" detail) a quiet line of conditions. Holidays replace nothing; they lead the date line.
W.HUD = (() => {
  const $ = id => document.getElementById(id);
  let last = '';

  // Drag the clock anywhere with the left button. The clock ignores the pointer, and on the desktop events only
  // reach the page as forwarded input, so the listeners sit on the window and test the text's bounds themselves.
  // The spot is kept as fractions of the screen and remembers which "Clock position" preset it replaced: picking
  // a different preset in the settings clears it.
  const KEY = 'fourSeasonsLakeRealistic.clockSpot', GRAB = 8, THRESHOLD = 4;
  let spot = null, drag = null;
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) spot = s;
  } catch (e) { /* no storage here: the clock still drags, it just isn't remembered */ }
  const saveSpot = () => {
    try { if (spot) localStorage.setItem(KEY, JSON.stringify(spot)); else localStorage.removeItem(KEY); } catch (e) { /* see above */ }
  };

  function place() {
    const st = $('hud').style;
    if (!spot) { st.left = st.top = st.right = st.bottom = st.width = ''; return; }
    st.right = st.bottom = 'auto'; st.width = 'max-content';
    const r = $('hud').getBoundingClientRect();
    st.left = W.clamp(spot.x * innerWidth, 0, Math.max(0, innerWidth - r.width)) + 'px';
    st.top = W.clamp(spot.y * innerHeight, 0, Math.max(0, innerHeight - r.height)) + 'px';
  }

  function textBounds() {
    const range = document.createRange();
    range.selectNodeContents($('hud'));
    return range.getBoundingClientRect();
  }

  function endDrag() {
    if (drag && drag.moved) saveSpot();
    drag = null;
  }

  addEventListener('pointerdown', e => {
    endDrag(); // a release over another window never reaches the page, so a new press also finishes the old drag
    if (e.button !== 0 || !W.S.showclock) return;
    const r = textBounds();
    if (e.clientX < r.left - GRAB || e.clientX > r.right + GRAB || e.clientY < r.top - GRAB || e.clientY > r.bottom + GRAB) return;
    drag = { sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - $('hud').getBoundingClientRect().top, moved: false };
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
    hour = ((hour % 24) + 24) % 24;
    let h = Math.floor(hour), m = Math.floor((hour - h) * 60);
    const mm = String(m).padStart(2, '0');
    if (W.S.use24h) return `${String(h).padStart(2, '0')}:${mm}`;
    const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    return ampmSmall ? `${h}:${mm}<small>${ap}</small>` : `${h}:${mm} ${ap.toLowerCase()}`;
  }
  const dur = hrs => { const mins = Math.round((((hrs % 24) + 24) % 24) * 60), h = Math.floor(mins / 60), m = mins % 60; return h ? `${h}h ${m}m` : `${m}m`; };

  function phaseLabel(env) {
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
    const key = [d.getHours(), d.getMinutes(), S.use24h, detail, phaseLabel(env), env.weather, env.foliage ? env.foliage.name : ''].join('|');
    if (key === last) return;
    last = key;
    place(); // the text's width changes with the time, so keep it on screen
    $('time').innerHTML = fmt(env.h, true);
    const h = env.h, night = h < st.rise || h >= st.set, next = night ? st.rise : st.set;
    const parts = [];
    const g = greeting(d);
    if (g) parts.push(g);
    parts.push(`${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`);
    if (detail !== 'off') parts.push(`${night ? 'Sunrise' : 'Sunset'} ${fmt(next)}`);
    $('date').textContent = parts.join('  ·  ');
    const info = $('info');
    info.className = detail === 'all' ? '' : 'hidden';
    if (detail !== 'all') return;
    const wx = { clear: 'Clear', cloudy: 'Partly cloudy', rain: 'Rain', snow: 'Snow' }[env.weather];
    const illum = Math.round((1 - Math.cos(env.phase * Math.PI * 2)) / 2 * 100);
    info.textContent = [`${phaseLabel(env)}, ${night ? 'sunrise' : 'sunset'} in ${dur(next - h)}`, wx, env.foliage && env.foliage.name, `${W.phaseName(env.phase)} ${illum}%`].filter(Boolean).join('  ·  ');
  }

  return { update, presetChanged, reset: () => { last = ''; } };
})();
