/**
 * @fileoverview Application bootstrap / composition root for the fullscreen ARUNIMA rose.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  const cfg = App.config;
  const math = App.utils.math;
  const { createLogger, createTelemetry } = App.utils.logger;
  const logger = createLogger("main", cfg.debug.logLevel);

  function collectDom() {
    const ids = {
      canvas: "rose",
      controls: "controls",
      rebloomBtn: "rebloomBtn",
      pauseBtn: "pauseBtn",
      fullscreenBtn: "fullscreenBtn",
      scrub: "scrub",
      phaseLabel: "phaseLabel",
      hint: "hint",
    };

    const dom = {};
    for (const [key, id] of Object.entries(ids)) {
      const el = document.getElementById(id);
      if (!el && key !== "hint") {
        throw new Error(`Missing required DOM element #${id}`);
      }
      dom[key] = el;
    }
    return dom;
  }

  function showFatalError(err) {
    logger.error("Fatal initialization error:", err);
    const el = document.createElement("pre");
    el.style.cssText =
      "position:fixed;inset:20px;color:#ff8a80;background:#110002;padding:16px;" +
      "font:13px/1.5 ui-monospace,monospace;border:1px solid #ff5252;overflow:auto;z-index:9999;";
    el.textContent = `ARUNIMA failed to start:\n${err.message || err}`;
    document.body.appendChild(el);
  }

  function bootstrap() {
    const dom = collectDom();
    const { cells, stats: cellStats } = App.core.roseParser.parseRoseCells(
      App.data.roseSprite,
      cfg.grid,
      createLogger("parser", cfg.debug.logLevel)
    );

    const particles = App.core.particleSystem.createParticleSystem(cfg.sparks, cfg.grid);
    const animState = App.core.animationState.createAnimationState(cfg.animation, math);
    const canvasMgr = App.render.canvasManager.createCanvasManager(
      dom.canvas,
      cfg.grid,
      cfg.render,
      createLogger("canvas", cfg.debug.logLevel)
    );
    const renderer = App.render.roseRenderer.createRoseRenderer(
      canvasMgr,
      cells,
      particles,
      cfg,
      math
    );
    const ui = App.ui.controls.bindControls(
      dom,
      animState,
      cfg.ui,
      createLogger("ui", cfg.debug.logLevel),
      canvasMgr
    );
    const telemetry = createTelemetry(cfg.debug.fpsSampleWindow);

    window.addEventListener("resize", () => canvasMgr.resize());

    let lastTs = performance.now();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) lastTs = performance.now();
    });

    let lastLitCount = 0;

    // Runtime inspection API for browser DevTools debugging
    App.debug = Object.freeze({
      cellStats,
      stats: () => ({
        ...telemetry.snapshot(),
        litCount: lastLitCount,
        totalCells: cells.length,
        progress: Number(animState.state.progress.toFixed(4)),
        phase: animState.getPhaseLabel(),
        paused: animState.state.paused,
      }),
      setProgress: (v) => {
        animState.setProgress(v);
        ui.syncPhase();
      },
      rebloom: () => {
        animState.restart();
        ui.syncPauseLabel();
        ui.syncPhase();
      },
      toggleDebug: () => animState.toggleDebug(),
    });

    function frame(now) {
      const frameStart = performance.now();
      const dt = Math.min(cfg.animation.maxDtSec, Math.max(0, (now - lastTs) * 0.001));
      lastTs = now;
      const time = now * 0.001;

      if (animState.advance(dt)) {
        ui.syncPhase();
      }
      particles.update(dt, animState.state.paused);
      lastLitCount = renderer.render(animState, time, telemetry.snapshot());

      telemetry.recordFrame(performance.now() - frameStart);
      requestAnimationFrame(frame);
    }

    logger.info("Initialized fullscreen CRT phosphor rose. Press D for debug HUD.");
    requestAnimationFrame(frame);
  }

  try {
    bootstrap();
  } catch (err) {
    showFatalError(err);
  }
})();
