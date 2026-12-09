// Clock overlay. Kept to two lines under the time: the date with the next sunrise/sunset, and (only with
// "Everything" detail) a quiet line of conditions. Holidays replace nothing; they lead the date line.
W.HUD = (() => {
  const $ = id => document.getElementById(id);
  let last = '';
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
    // The clock lives on the blueprint's readout when that screen is showing; otherwise it's an overlay.
    const onBlue = S.clockpos === 'blueprint' && W.L && W.L.blue;
    hud.className = (S.showclock && !onBlue ? '' : 'hidden ') + (S.clockpos === 'blueprint' ? 'tl' : S.clockpos);
    hud.style.setProperty('--hud-scale', W.clamp(S.clocksize, 25, 300) / 100);
    if (!S.showclock || onBlue) return;
    const d = env.date, st = env.st, detail = S.infodetail;
    const key = [d.getHours(), d.getMinutes(), S.use24h, detail, phaseLabel(env), env.weather, env.foliage ? env.foliage.name : ''].join('|');
    if (key === last) return;
    last = key;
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
    const wx = { clear: 'Clear', mist: 'Mist', rain: 'Rain' }[env.weather];
    const illum = Math.round((1 - Math.cos(env.phase * Math.PI * 2)) / 2 * 100);
    info.textContent = [`${phaseLabel(env)}, ${night ? 'sunrise' : 'sunset'} in ${dur(next - h)}`, wx, env.foliage && env.foliage.name, `${W.phaseName(env.phase)} ${illum}%`].filter(Boolean).join('  ·  ');
  }

  return { update, reset: () => { last = ''; } };
})();
