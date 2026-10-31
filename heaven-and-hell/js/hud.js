// Clock overlay: the time and one quiet date line. Its colors follow the realm it sits over: dark gold on
// heaven's bright sky, warm white on hell's dark one.
W.HUD = (() => {
  const $ = id => document.getElementById(id);
  let last = '';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function fmt(hour) {
    let h = Math.floor(hour), m = Math.floor((hour - h) * 60);
    const mm = String(m).padStart(2, '0');
    if (W.S.use24h) return `${String(h).padStart(2, '0')}:${mm}`;
    const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    return `${h}:${mm}<small>${ap}</small>`;
  }

  function greeting(d) {
    const m = d.getMonth(), day = d.getDate();
    if (m === 0 && day === 1) return 'Happy New Year';
    if (m === 9 && day === 31) return 'Happy Halloween';
    if (m === 11 && (day === 24 || day === 25)) return 'Merry Christmas';
    return '';
  }

  function update(env) {
    const S = W.S, hud = $('hud');
    const onLeft = S.clockpos === 'tl' || S.clockpos === 'bl' || S.clockpos === 'lc';
    const realm = onLeft !== S.flip ? 'heaven' : 'hell';
    hud.className = `${S.showclock ? '' : 'hidden '}${S.clockpos} ${realm}`;
    hud.style.setProperty('--hud-scale', W.clamp(S.clocksize, 25, 300) / 100);
    if (!S.showclock) return;
    const d = env.date;
    const key = [d.getHours(), d.getMinutes(), d.getDate(), S.use24h, S.showdate].join('|');
    if (key === last) return;
    last = key;
    $('time').innerHTML = fmt(env.h);
    const g = greeting(d), date = `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
    $('date').textContent = g ? `${g}  ·  ${date}` : date;
    $('date').style.display = S.showdate ? '' : 'none';
  }

  return { update, reset: () => { last = ''; } };
})();
