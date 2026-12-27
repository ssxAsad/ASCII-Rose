/**
 * @fileoverview Structured console logger & lightweight frame telemetry tracker.
 * Designed for quick browser DevTools inspection and the optional on-screen HUD (D key).
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.utils = App.utils || {};

  const LEVEL_PRIORITY = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

  function createLogger(namespace, levelName = "info") {
    const minLevel = LEVEL_PRIORITY[levelName] ?? LEVEL_PRIORITY.info;
    const prefix = `[Arunima:${namespace}]`;

    function emit(level, method, args) {
      if (LEVEL_PRIORITY[level] < minLevel) return;
      // eslint-disable-next-line no-console
      (console[method] || console.log).call(console, prefix, ...args);
    }

    return {
      debug: (...args) => emit("debug", "debug", args),
      info: (...args) => emit("info", "info", args),
      warn: (...args) => emit("warn", "warn", args),
      error: (...args) => emit("error", "error", args),
    };
  }

  function createTelemetry(sampleWindow = 24) {
    const samples = new Float32Array(sampleWindow);
    let cursor = 0;
    let filled = 0;
    let lastFrameMs = 0;
    let avgFrameMs = 0;
    let fps = 0;

    function recordFrame(frameMs) {
      lastFrameMs = frameMs;
      samples[cursor] = frameMs;
      cursor = (cursor + 1) % sampleWindow;
      if (filled < sampleWindow) filled++;

      let sum = 0;
      for (let i = 0; i < filled; i++) sum += samples[i];
      avgFrameMs = sum / filled;
      fps = avgFrameMs > 0 ? Math.min(240, 1000 / avgFrameMs) : 0;
    }

    function snapshot() {
      return {
        fps: Math.round(fps),
        lastFrameMs: Number(lastFrameMs.toFixed(2)),
        avgFrameMs: Number(avgFrameMs.toFixed(2)),
      };
    }

    return { recordFrame, snapshot };
  }

  App.utils.logger = Object.freeze({ createLogger, createTelemetry });
})();
