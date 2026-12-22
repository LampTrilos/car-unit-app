/* Sunrise / sunset (NOAA-style approximation, ±2 min) */
(function () {
  'use strict';
  var rad = Math.PI / 180;
  function dayOfYear(d) { var s = new Date(d.getFullYear(), 0, 0); return Math.floor((d - s) / 864e5); }
  function calc(date, lat, lon, rising) {
    var N = dayOfYear(date), lngHour = lon / 15;
    var t = N + ((rising ? 6 : 18) - lngHour) / 24;
    var M = 0.9856 * t - 3.289;
    var L = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634; L = (L + 360) % 360;
    var RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad; RA = (RA + 360) % 360;
    RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
    var sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
    var cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
    if (cosH > 1 || cosH < -1) return null;
    var H = rising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad; H /= 15;
    var T = H + RA - 0.06571 * t - 6.622;
    var UT = ((T - lngHour) % 24 + 24) % 24;
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0));
    return new Date(d.getTime() + UT * 3600e3);
  }
  NC.sunTimes = function (lat, lon, date) {
    date = date || new Date();
    return { rise: calc(date, lat, lon, true), set: calc(date, lat, lon, false) };
  };
  /* true if it's dark now. Falls back to 19:00–07:00 without a position. */
  NC.isDark = function (lat, lon) {
    var now = new Date();
    if (lat == null || lon == null) { var h = now.getHours(); return h >= 19 || h < 7; }
    var s = NC.sunTimes(lat, lon, now); if (!s.rise || !s.set) return false;
    var dusk = s.set.getTime() + 15 * 60e3, dawn = s.rise.getTime() - 15 * 60e3;
    return now.getTime() > dusk || now.getTime() < dawn;
  };
})();
