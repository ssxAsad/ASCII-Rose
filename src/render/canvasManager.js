/**
 * @fileoverview Manages crisp fullscreen high-DPI canvas sizing using the layout
 * viewport (window.innerWidth/innerHeight — never visualViewport, which shrinks
 * during mobile pinch-zoom and makes the canvas blurry/broken). Also holds
 * native vector-sharp zoom and pan state.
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
      baseOffsetX: 0,
      baseOffsetY: 0,
      baseCellW: 1,
      baseCellH: 1,
      zoom: 1,
      panX: 0,
      panY: 0,
      offsetX: 0,
      offsetY: 0,
      cellW: 1,
      cellH: 1,
    };

    function updateTransform() {
      const cx = metrics.viewW * 0.5;
      const cy = metrics.viewH * 0.5;
      metrics.cellW = metrics.baseCellW * metrics.zoom;
      metrics.cellH = metrics.baseCellH * metrics.zoom;
      metrics.offsetX = cx + (metrics.baseOffsetX - cx) * metrics.zoom + metrics.panX;
      metrics.offsetY = cy + (metrics.baseOffsetY - cy) * metrics.zoom + metrics.panY;
    }

    function clampPan() {
      const maxPanX = metrics.viewW * 0.55 * metrics.zoom;
      const maxPanY = metrics.viewH * 0.55 * metrics.zoom;
      if (metrics.panX < -maxPanX) metrics.panX = -maxPanX;
      if (metrics.panX > maxPanX) metrics.panX = maxPanX;
      if (metrics.panY < -maxPanY) metrics.panY = -maxPanY;
      if (metrics.panY > maxPanY) metrics.panY = maxPanY;
    }

    function setView(zoom, panX, panY) {
      metrics.zoom = Math.max(1.0, Math.min(5.0, zoom));
      metrics.panX = metrics.zoom <= 1.01 ? 0 : panX;
      metrics.panY = metrics.zoom <= 1.01 ? 0 : panY;
      clampPan();
      updateTransform();
    }

    function resetView() {
      metrics.zoom = 1.0;
      metrics.panX = 0;
      metrics.panY = 0;
      updateTransform();
    }

    function zoomAt(factor, focalX, focalY) {
      const oldZoom = metrics.zoom;
      const newZoom = Math.max(1.0, Math.min(5.0, oldZoom * factor));
      if (Math.abs(newZoom - oldZoom) < 0.0005) return;
      const ratio = newZoom / oldZoom;
      const cx = metrics.viewW * 0.5;
      const cy = metrics.viewH * 0.5;
      const relX = focalX - cx - metrics.panX;
      const relY = focalY - cy - metrics.panY;
      metrics.zoom = newZoom;
      metrics.panX = focalX - cx - relX * ratio;
      metrics.panY = focalY - cy - relY * ratio;
      if (newZoom <= 1.01) {
        metrics.panX = 0;
        metrics.panY = 0;
      }
      clampPan();
      updateTransform();
    }

    function resize() {
      // ALWAYS use layout viewport so pinch-zoom on phone never shrinks/breaks the canvas
      const viewW = Math.max(1, window.innerWidth);
      const viewH = Math.max(1, window.innerHeight);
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
      metrics.baseOffsetX = (viewW - roseW) * 0.5;
      metrics.baseOffsetY = (viewH - roseH) * 0.5;
      metrics.baseCellW = roseW / gridCfg.cols;
      metrics.baseCellH = roseH / gridCfg.rows;
      clampPan();
      updateTransform();

      logger?.debug("Viewport resized", {
        view: `${viewW}x${viewH}`,
        dpr,
        rose: `${Math.round(roseW)}x${Math.round(roseH)}`,
        cell: `${metrics.baseCellW.toFixed(2)}x${metrics.baseCellH.toFixed(2)}`,
      });

      return metrics;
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
      setView,
      resetView,
      zoomAt,
    };
  }

  App.render.canvasManager = Object.freeze({ createCanvasManager });
})();
