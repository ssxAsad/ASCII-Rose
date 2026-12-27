/**
 * @fileoverview Interactive HUD bindings, keyboard shortcuts, Fullscreen API,
 * and automatic idle fading for uninterrupted pure-black fullscreen viewing.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.ui = App.ui || {};

  function bindControls(dom, animState, uiCfg, logger) {
    const { canvas, controls, rebloomBtn, pauseBtn, fullscreenBtn, scrub, phaseLabel } = dom;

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

    function wakeHud() {
      // HUD stays hidden intentionally; controls remain active via keyboard & click.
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
    canvas.addEventListener("click", handleRebloom);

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
      wakeHud();
    });
    scrub.addEventListener("change", () => {
      animState.state.scrubbing = false;
    });

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" && e.target !== scrub) {
        e.preventDefault();
        animState.togglePause();
        syncPauseLabel();
        wakeHud();
      } else if (e.key === "r" || e.key === "R") {
        handleRebloom();
        wakeHud();
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "d" || e.key === "D") {
        const enabled = animState.toggleDebug();
        logger?.info(`Debug overlay ${enabled ? "enabled" : "disabled"}.`);
      }
    });

    window.addEventListener("mousemove", wakeHud, { passive: true });
    window.addEventListener("touchstart", wakeHud, { passive: true });
    controls.addEventListener("mouseenter", wakeHud);

    syncPauseLabel();
    syncFullscreenButton();
    syncPhase();
    wakeHud();

    return { syncPhase, syncPauseLabel };
  }

  App.ui.controls = Object.freeze({ bindControls });
})();
