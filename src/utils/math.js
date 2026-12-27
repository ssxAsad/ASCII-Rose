/**
 * @fileoverview Pure mathematical & easing helpers.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.utils = App.utils || {};

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    const u = 1 - clamp(t, 0, 1);
    return 1 - u * u * u;
  }

  function safeRatio(num, den, fallback = 0) {
    return den > 0 ? num / den : fallback;
  }

  App.utils.math = Object.freeze({
    clamp,
    lerp,
    easeOutCubic,
    safeRatio,
  });
})();
