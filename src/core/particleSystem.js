/**
 * @fileoverview Ambient floating red & emerald CRT ember sparkles.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.core = App.core || {};

  function createParticleSystem(sparkCfg, gridCfg) {
    const sparks = Array.from({ length: sparkCfg.count }, (_, i) => ({
      x: Math.random() * gridCfg.cols,
      y: Math.random() * gridCfg.rows,
      vy: sparkCfg.minVy + Math.random() * sparkCfg.vyRange,
      vx: (Math.random() - 0.5) * sparkCfg.vxRange,
      size: sparkCfg.minSize + Math.random() * sparkCfg.sizeRange,
      phase: Math.random() * Math.PI * 2,
      speed: sparkCfg.minSpeed + Math.random() * sparkCfg.speedRange,
      isGreen: i % sparkCfg.greenEvery === 0,
      isCross: i % sparkCfg.crossEvery === 0,
      appear: sparkCfg.minAppear + Math.random() * sparkCfg.appearRange,
    }));

    function update(dt, paused) {
      if (paused) return;
      const frameScale = dt * 60;
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.y += s.vy * frameScale;
        s.x += s.vx * frameScale;
        if (s.y < -2) {
          s.y = gridCfg.rows + 1;
          s.x = Math.random() * gridCfg.cols;
        } else if (s.x < -2) {
          s.x = gridCfg.cols + 1;
        } else if (s.x > gridCfg.cols + 2) {
          s.x = -1;
        }
      }
    }

    return { sparks, update };
  }

  App.core.particleSystem = Object.freeze({ createParticleSystem });
})();
