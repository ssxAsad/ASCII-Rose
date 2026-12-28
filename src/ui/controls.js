/**
 * @fileoverview Interactive controls + native vector-sharp pinch-to-zoom & pan
 * for the fullscreen ARUNIMA rose (HUD stays cleanly hidden).
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.ui = App.ui || {};

  function bindControls(dom, animState, uiCfg, logger, canvasMgr) {
    const { canvas, rebloomBtn, pauseBtn, fullscreenBtn, scrub, phaseLabel } = dom;

    function syncPauseLabel() {
      pauseBtn.textContent = animState.state.paused ? "Play" : "Pause";
      pauseBtn.setAttribute("aria-label", animState.state.paused ? "Play animation" : "Pause animation");
    }

    function syncPhase() {
      const pct = Math.round(animState.state.progress * 100);
      phaseLabel.textContent = `ARUNIMA · ${animState.getPhaseLabel()} ${pct}%`;
      if (!animState.state.scrubbing) {
        scrub.value = String(Math.round(animState.state.progress * uiCfg.scrubMax));
      }
    }

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(
          document.documentElement
        );
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      }
    }

    function syncFullscreenButton() {
      const isFs = Boolean(document.fullscreenElement);
      fullscreenBtn.textContent = isFs ? "Exit" : "Full";
      fullscreenBtn.setAttribute("aria-label", isFs ? "Exit fullscreen" : "Enter fullscreen");
    }

    function handleRebloom() {
      animState.restart();
      syncPauseLabel();
      syncPhase();
      logger?.debug("Rebloom triggered");
    }

    rebloomBtn.addEventListener("click", handleRebloom);

    pauseBtn.addEventListener("click", () => {
      animState.togglePause();
      syncPauseLabel();
    });

    fullscreenBtn.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", syncFullscreenButton);

    scrub.addEventListener("input", () => {
      animState.state.scrubbing = true;
      animState.setProgress(parseInt(scrub.value, 10) / uiCfg.scrubMax);
      syncPhase();
    });
    scrub.addEventListener("change", () => {
      animState.state.scrubbing = false;
    });

    // Native vector-sharp pinch-to-zoom, drag-pan & double-tap reset
    let lastPinchDist = 0;
    let lastPinchMidX = 0;
    let lastPinchMidY = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let didMoveOrPinch = false;
    let lastTapTime = 0;
    let isMouseDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    function getTouchDistance(t1, t2) {
      return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }

    if (canvasMgr) {
      canvas.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) {
          pointerDownX = e.touches[0].clientX;
          pointerDownY = e.touches[0].clientY;
          lastDragX = pointerDownX;
          lastDragY = pointerDownY;
          didMoveOrPinch = false;
          lastPinchDist = 0;
        } else if (e.touches.length >= 2) {
          e.preventDefault();
          didMoveOrPinch = true;
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          lastPinchDist = getTouchDistance(t1, t2);
          lastPinchMidX = (t1.clientX + t2.clientX) * 0.5;
          lastPinchMidY = (t1.clientY + t2.clientY) * 0.5;
        }
      }, { passive: false });

      canvas.addEventListener("touchmove", (e) => {
        e.preventDefault();
        if (e.touches.length >= 2) {
          didMoveOrPinch = true;
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          const dist = getTouchDistance(t1, t2);
          const midX = (t1.clientX + t2.clientX) * 0.5;
          const midY = (t1.clientY + t2.clientY) * 0.5;
          if (lastPinchDist > 4) {
            canvasMgr.zoomAt(dist / lastPinchDist, midX, midY);
          }
          canvasMgr.setView(
            canvasMgr.metrics.zoom,
            canvasMgr.metrics.panX + (midX - lastPinchMidX),
            canvasMgr.metrics.panY + (midY - lastPinchMidY)
          );
          lastPinchDist = dist;
          lastPinchMidX = midX;
          lastPinchMidY = midY;
        } else if (e.touches.length === 1) {
          const x = e.touches[0].clientX;
          const y = e.touches[0].clientY;
          if (Math.hypot(x - pointerDownX, y - pointerDownY) > 8) {
            didMoveOrPinch = true;
          }
          if (canvasMgr.metrics.zoom > 1.01) {
            canvasMgr.setView(
              canvasMgr.metrics.zoom,
              canvasMgr.metrics.panX + (x - lastDragX),
              canvasMgr.metrics.panY + (y - lastDragY)
            );
          }
          lastDragX = x;
          lastDragY = y;
        }
      }, { passive: false });

      canvas.addEventListener("touchend", (e) => {
        if (e.touches.length < 2) lastPinchDist = 0;
        if (e.touches.length === 1) {
          lastDragX = e.touches[0].clientX;
          lastDragY = e.touches[0].clientY;
        }
        if (e.touches.length === 0 && !didMoveOrPinch) {
          const now = Date.now();
          if (now - lastTapTime < 280) {
            canvasMgr.resetView();
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            if (canvasMgr.metrics.zoom <= 1.02) {
              handleRebloom();
            }
          }
        }
      }, { passive: true });

      canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const factor = Math.exp(-e.deltaY * 0.0016);
        canvasMgr.zoomAt(factor, e.clientX, e.clientY);
      }, { passive: false });

      canvas.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        isMouseDragging = true;
        didMoveOrPinch = false;
        pointerDownX = lastDragX = e.clientX;
        pointerDownY = lastDragY = e.clientY;
      });

      window.addEventListener("mousemove", (e) => {
        if (!isMouseDragging) return;
        if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) {
          didMoveOrPinch = true;
        }
        if (canvasMgr.metrics.zoom > 1.01) {
          canvasMgr.setView(
            canvasMgr.metrics.zoom,
            canvasMgr.metrics.panX + (e.clientX - lastDragX),
            canvasMgr.metrics.panY + (e.clientY - lastDragY)
          );
        }
        lastDragX = e.clientX;
        lastDragY = e.clientY;
      });

      window.addEventListener("mouseup", () => {
        if (!isMouseDragging) return;
        isMouseDragging = false;
        if (!didMoveOrPinch) {
          handleRebloom();
        }
      });

      canvas.addEventListener("dblclick", () => {
        canvasMgr.resetView();
      });
    } else {
      canvas.addEventListener("click", handleRebloom);
    }

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" && e.target !== scrub) {
        e.preventDefault();
        animState.togglePause();
        syncPauseLabel();
      } else if (e.key === "r" || e.key === "R") {
        handleRebloom();
      } else if (e.key === "0" && canvasMgr) {
        canvasMgr.resetView();
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "d" || e.key === "D") {
        const enabled = animState.toggleDebug();
        logger?.info(`Debug overlay ${enabled ? "enabled" : "disabled"}.`);
      }
    });

    syncPauseLabel();
    syncFullscreenButton();
    syncPhase();

    return { syncPhase, syncPauseLabel };
  }

  App.ui.controls = Object.freeze({ bindControls });
})();
