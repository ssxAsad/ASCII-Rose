/**
 * @fileoverview Manages crisp fullscreen high-DPI canvas sizing (matched to exact
 * CSS pixels so iOS Safari never stretches the bitmap), pre-rendered soft glow
 * sprites, and cached CRT scanline pattern.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.render = App.render || {};

  function buildRadialGlowSprite(rgbCsv) {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const gctx = c.getContext("2d");
    const mid = size * 0.5;
    // Pure single-hue soft radial falloff (renders identically on PC & iPhone OLED)
    const grad = gctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
    grad.addColorStop(0.0, `rgba(${rgbCsv}, 0.85)`);
    grad.addColorStop(0.32, `rgba(${rgbCsv}, 0.40)`);
    grad.addColorStop(0.65, `rgba(${rgbCsv}, 0.11)`);
    grad.addColorStop(1.0, `rgba(${rgbCsv}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function buildScanlinePattern(targetCtx, spacing, alpha) {
    const tile = document.createElement("canvas");
    tile.width = 1;
    tile.height = Math.max(2, spacing);
    const tctx = tile.getContext("2d");
    tctx.fillStyle = `rgba(0,0,0,${alpha})`;
    tctx.fillRect(0, 0, 1, 1);
    return targetCtx.createPattern(tile, "repeat");
  }

  function createCanvasManager(canvas, gridCfg, renderCfg, logger) {
    // Plain sRGB alpha:false context avoids iOS WebKit P3/premultiplied color-shift bugs
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context.");
    }

    const redGlowSprite = buildRadialGlowSprite(renderCfg.glowCrimsonRgb || "228,14,32");
    const greenGlowSprite = buildRadialGlowSprite(renderCfg.glowEmeraldRgb || "18,210,82");
    const scanPattern = buildScanlinePattern(ctx, renderCfg.scanlineSpacing, renderCfg.scanlineAlpha);

    const metrics = {
      dpr: 1,
      viewW: 1,
      viewH: 1,
      roseW: 1,
      roseH: 1,
      offsetX: 0,
      offsetY: 0,
      cellW: 1,
      cellH: 1,
    };

    function resize() {
      // Exact CSS pixels synced with backing store -> zero iOS Safari stretching blur!
      const vv = window.visualViewport;
      const viewW = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
      const viewH = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, renderCfg.maxDpr);

      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      canvas.width = Math.max(1, Math.round(viewW * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));

      const gridAspect = gridCfg.cols / gridCfg.rows;
      const maxW = viewW * renderCfg.viewportFitWidth;
      const maxH = viewH * renderCfg.viewportFitHeight;
      let roseW = maxW;
      let roseH = roseW / gridAspect;
      if (roseH > maxH) {
        roseH = maxH;
        roseW = roseH * gridAspect;
      }

      metrics.dpr = dpr;
      metrics.viewW = viewW;
      metrics.viewH = viewH;
      metrics.roseW = roseW;
      metrics.roseH = roseH;
      metrics.offsetX = (viewW - roseW) * 0.5;
      metrics.offsetY = (viewH - roseH) * 0.5;
      metrics.cellW = roseW / gridCfg.cols;
      metrics.cellH = roseH / gridCfg.rows;

      logger?.debug("Viewport resized", {
        view: `${viewW}x${viewH}`,
        dpr,
        rose: `${Math.round(roseW)}x${Math.round(roseH)}`,
        cell: `${metrics.cellW.toFixed(2)}x${metrics.cellH.toFixed(2)}`,
      });

      return metrics;
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", resize);
    }
    resize();

    return {
      canvas,
      ctx,
      colorSpace: "srgb",
      redGlowSprite,
      greenGlowSprite,
      scanPattern,
      metrics,
      resize,
    };
  }

  App.render.canvasManager = Object.freeze({ createCanvasManager });
})();
