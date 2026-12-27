/**
 * @fileoverview Animation playback state machine (progress, phase, pause, scrub, rebloom).
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.core = App.core || {};

  function createAnimationState(animCfg, math) {
    const state = {
      progress: 0,
      paused: false,
      scrubbing: false,
      debugEnabled: Boolean(App.config.debug.enabledByDefault),
    };

    function advance(dt) {
      if (!state.paused && !state.scrubbing && state.progress < 1) {
        state.progress = math.clamp(state.progress + dt / animCfg.bloomDurationSec, 0, 1);
        return true;
      }
      return false;
    }

    function restart() {
      state.progress = 0;
      state.paused = false;
    }

    function togglePause() {
      if (state.progress >= 1 && state.paused) {
        state.progress = 0;
        state.paused = false;
      } else {
        state.paused = !state.paused;
      }
      return state.paused;
    }

    function setProgress(value) {
      state.progress = math.clamp(value, 0, 1);
    }

    function getPhaseLabel() {
      if (state.progress < 0.28) return "Stem";
      if (state.progress < 0.85) return "Blooming";
      return "Bloomed";
    }

    function toggleDebug() {
      state.debugEnabled = !state.debugEnabled;
      return state.debugEnabled;
    }

    return {
      state,
      advance,
      restart,
      togglePause,
      setProgress,
      getPhaseLabel,
      toggleDebug,
    };
  }

  App.core.animationState = Object.freeze({ createAnimationState });
})();
