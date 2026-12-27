/**
 * @fileoverview Centralized configuration for the fullscreen ARUNIMA blooming ASCII rose.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});

  App.config = Object.freeze({
    // Grid geometry matching sampled reference data (92 x 102)
    grid: Object.freeze({
      cols: 92,
      rows: 102,
      name: "ARUNIMA",
      foliageName: "LOVEYOU",
      centerX: 41.0,
      centerY: 34.5,
      stemBaseY: 96.0,
      looseRadius: 34,
      looseLeftX: 9,
      looseRightX: 78,
    }),

    // Animation timings & breathing parameters
    animation: Object.freeze({
      bloomDurationSec: 8.2,
      revealWindow: 0.09,
      revealLead: 0.005,
      maxDtSec: 0.05,
      breatheSpeed: 2.0,
      breatheAmp: 0.045,
      shimmerSpeed: 2.8,
    }),

    // CRT phosphor rendering, bloom halo & scanline tuning (PC & iPhone OLED matched)
    render: Object.freeze({
      background: "#000000",
      maxDpr: 3.0,
      preferDisplayP3: false, // keep srgb so sampled RGB values match PC accurately on iPhone
      viewportFitWidth: 0.92,
      viewportFitHeight: 0.88,
      fontScale: 1.2,
      minFontPx: 4.5,
      fontFamily: '700 {size}px ui-monospace, SFMono-Regular, Menlo, Consolas, "Courier New", monospace',
      // Exact rich original CRT phosphor gains
      greenGain: Object.freeze({ r: 0.90, g: 1.18, b: 0.94 }),
      crimsonGain: Object.freeze({ r: 1.16, g: 0.92, b: 0.92 }),
      // Pure single-hue glow RGBs rendered BEHIND the letters (source-over)
      glowCrimsonRgb: "232,16,32",
      glowEmeraldRgb: "18,214,84",
      bloomLumThreshold: 0.34,
      scanlineSpacing: 3,
      scanlineAlpha: 0.08,
    }),

    // Ambient floating ember sparkles
    sparks: Object.freeze({
      count: 48,
      greenEvery: 5,
      crossEvery: 3,
      minVy: -0.012,
      vyRange: -0.025,
      vxRange: 0.01,
      minSize: 0.5,
      sizeRange: 1.1,
      minSpeed: 1.4,
      speedRange: 2.4,
      minAppear: 0.18,
      appearRange: 0.70,
    }),

    // HUD & interaction settings
    ui: Object.freeze({
      idleFadeMs: 2800,
      scrubMax: 1000,
    }),

    // Logging / debug defaults (toggle overlay at runtime with 'D' key)
    debug: Object.freeze({
      enabledByDefault: false,
      logLevel: "info",
      fpsSampleWindow: 24,
    }),
  });
})();
