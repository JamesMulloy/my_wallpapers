'use strict';

// US Naval Observatory solar coordinates, https://aa.usno.navy.mil/faq/sun_approx
// The epoch is noon UTC. Longitude is positive east, so local solar time
// follows the sun even across midnight, clock changes and the date line.
function solarTwilight(utcMs, latitude, longitude) {
  const rad = Math.PI / 180;
  const days = utcMs / 86400000 - 10957.5;
  const anomaly = (357.529 + .98560028 * days) * rad;
  const mean = (280.459 + .98564736 * days) * rad;
  const ecliptic = mean + rad * (1.915 * Math.sin(anomaly) + .020 * Math.sin(2 * anomaly));
  const tilt = (23.439 - .00000036 * days) * rad;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic));
  const hourAngle = 2 * Math.PI * days + longitude * rad + mean - rightAscension;
  const lat = latitude * rad;
  const sinHeight = Math.sin(lat) * Math.sin(declination)
    + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle);
  const elevation = Math.asin(Math.max(-1, Math.min(1, sinHeight))) / rad;

  // Civil twilight ends at -6 degrees. Center the fade at the apparent
  // horizon (-50 arcminutes), with the same span on the daylight side.
  const horizon = -50 / 60;
  const night = Math.max(0, Math.min(1, .5 + (horizon - elevation) / (2 * (6 + horizon))));
  return night * night * (3 - 2 * night);
}
