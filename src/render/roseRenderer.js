/**
 * @fileoverview Cross-platform crisp CRT phosphor renderer.
 * Draws the soft glow halo BEHIND the letters using direct pre-rendered radial
 * sprites (pure source-over, NO offscreen canvas blending, NO ctx.filter),
 * keeping letters razor-sharp and colors identical on PC & iPhone OLED!
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.render = App.render || {};

  function createRoseRenderer(canvasMgr, cells, particles, cfg, math) {
    const { ctx, colorSpace, redGlowSprite, greenGlowSprite, scanPattern, metrics } = canvasMgr;
    const { grid, animation, render: rCfg } = cfg;
    const { clamp, easeOutCubic } = math;

    // Pass 1: Soft radial glow halo drawn DIRECTLY on #000000 BEHIND the letters.
    // Pure source-over avoids ALL iOS WebKit screen/lighter gamma & clipping bugs!
    function drawGlowBehind(progress, time, breathe) {
      const { offsetX, offsetY, cellW, cellH } = metrics;
      const lead = animation.revealLead;
      const win = animation.revealWindow;
      const glowSize = cellW * 4.4;
      const halfGlow = glowSize * 0.5;
      const thresh = rCfg.bloomLumThreshold;

      // Very gentle ambient backdrop glow radiating from the heart of the bloom
      if (progress > 0.42) {
        const bloomAmt = clamp((progress - 0.42) / 0.50, 0, 1);
        const cx = offsetX + (grid.centerX + 0.5) * cellW;
        const cy = offsetY + (grid.centerY + 0.5) * cellH;
        const auraR = cellW * 38;
        ctx.globalAlpha = 0.20 * bloomAmt * breathe;
        ctx.drawImage(redGlowSprite, cx - auraR, cy - auraR, auraR * 2, auraR * 2);
      }

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (c.lum <= thresh || progress < c.reveal - lead) continue;

        const local = clamp((progress - (c.reveal - lead)) / win, 0, 1);
        const e = easeOutCubic(local);
        const alpha = Math.min(0.28, (c.lum - 0.28) * 0.34 * e * breathe);
        if (alpha < 0.02) continue;

        const driftY = c.isLoose ? Math.sin(time * 1.6 + c.sparkSeed * 12) * 0.9 : 0;
        const driftX = c.isLoose ? Math.cos(time * 1.2 + c.sparkSeed * 9) * 0.5 : 0;
        const px = offsetX + (c.x + 0.5 + driftX) * cellW;
        const py = offsetY + (c.y + 0.5 + driftY) * cellH;

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          c.isGreen ? greenGlowSprite : redGlowSprite,
          px - halfGlow,
          py - halfGlow,
          glowSize,
          glowSize
        );
      }
      ctx.globalAlpha = 1;
    }

    // Pass 2: Razor-sharp phosphor glyphs drawn ON TOP of the glow (never blurred!)
    function drawCrispCells(progress, time, breathe) {
      const { offsetX, offsetY, cellW, cellH } = metrics;
      const fontPx = Math.max(rCfg.minFontPx, cellW * rCfg.fontScale);
      // Use slightly lighter weight on tiny portrait phone cells so strokes stay crisp
      const weight = cellW < 6 ? 600 : 700;
      ctx.font = `${weight} ${fontPx.toFixed(2)}px ui-monospace, SFMono-Regular, Menlo, Consolas, "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const lead = animation.revealLead;
      const win = animation.revealWindow;
      const gGain = rCfg.greenGain;
      const cGain = rCfg.crimsonGain;
      let litCount = 0;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (progress < c.reveal - lead) continue;

        litCount++;
        const local = clamp((progress - (c.reveal - lead)) / win, 0, 1);
        const e = easeOutCubic(local);
        const flare = local < 1 ? 1 + (1 - local) * 0.45 : 1;
        const shimmer = 0.92 + 0.08 * Math.sin(time * animation.shimmerSpeed + c.sparkSeed * 18);
        const gain = e * flare * shimmer * breathe;

        const driftY = c.isLoose ? Math.sin(time * 1.6 + c.sparkSeed * 12) * 0.9 : 0;
        const driftX = c.isLoose ? Math.cos(time * 1.2 + c.sparkSeed * 9) * 0.5 : 0;

        const px = offsetX + (c.x + 0.5 + driftX) * cellW;
        const py = offsetY + (c.y + 0.5 + driftY) * cellH;

        const gm = c.isGreen ? gGain : cGain;
        const rr = Math.min(255, Math.round(c.r * gain * gm.r));
        const gg = Math.min(255, Math.round(c.g * gain * gm.g));
        const bb = Math.min(255, Math.round(c.b * gain * gm.b));

        ctx.globalAlpha = 0.22 + 0.78 * e;
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.fillText(c.ch, px, py);
      }
      ctx.globalAlpha = 1;
      return litCount;
    }

    function drawAmbientSparks(progress, time) {
      const { viewW, viewH, cellW } = metrics;
      const scale = Math.max(0.75, Math.min(2.1, cellW / 4.2));
      const sparks = particles.sparks;

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        if (progress < s.appear) continue;

        const vis = Math.min(1, (progress - s.appear) / 0.25);
        const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * s.speed + s.phase), 2);
        const alpha = vis * twinkle * 0.85;
        if (alpha < 0.03) continue;

        const sx = (s.x / grid.cols) * viewW;
        const sy = (s.y / grid.rows) * viewH;
        const sz = s.size * scale;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.isGreen ? "rgb(36,228,102)" : "rgb(255,44,52)";
        if (s.isCross) {
          const len = sz * 2.4;
          ctx.fillRect(sx - len, sy - 0.5, len * 2, 1);
          ctx.fillRect(sx - 0.5, sy - len, 1, len * 2);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, sz * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawScanlines() {
      // Skip scanlines on tiny phone cells (< 6px) so strokes never get sliced & blurred!
      if (!scanPattern || metrics.cellH < 6.0) return;
      ctx.fillStyle = scanPattern;
      ctx.fillRect(0, 0, metrics.viewW, metrics.viewH);
    }

    function drawDebugOverlay(animState, litCount, telemetrySnap) {
      const lines = [
        `ARUNIMA DEBUG  (D to toggle)`,
        `FPS: ${telemetrySnap.fps}  |  Frame: ${telemetrySnap.avgFrameMs.toFixed(2)} ms`,
        `Cells: ${litCount} / ${cells.length}  |  CS: ${colorSpace}`,
        `Phase: ${animState.getPhaseLabel()} (${Math.round(animState.state.progress * 100)}%)`,
        `Zoom: ${metrics.zoom.toFixed(2)}x  |  Cell: ${metrics.cellW.toFixed(2)}px`,
        `Viewport: ${metrics.viewW}x${metrics.viewH} @ ${metrics.dpr.toFixed(2)}x`,
      ];

      ctx.save();
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(14, 14, 260, lines.length * 16 + 14);
      ctx.strokeStyle = "rgba(255, 60, 72, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(14.5, 14.5, 259, lines.length * 16 + 13);

      ctx.fillStyle = "rgba(255, 195, 198, 0.92)";
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], 24, 22 + i * 16);
      }
      ctx.restore();
    }

    function render(animState, time, telemetrySnap) {
      const { dpr, viewW, viewH } = metrics;
      const progress = animState.state.progress;
      // Smoothly ramp in breathing centered around 1.0 (zero brightness drop!)
      const bt = clamp((progress - 0.90) / 0.10, 0, 1);
      const breatheWeight = bt * bt * (3 - 2 * bt);
      const breathe = 1.0 + breatheWeight * animation.breatheAmp * Math.sin(time * animation.breatheSpeed);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = rCfg.background;
      ctx.fillRect(0, 0, viewW, viewH);

      // Glow BEHIND letters -> razor-sharp glyphs + true unchanged ruby/emerald colors!
      drawGlowBehind(progress, time, breathe);
      const litCount = drawCrispCells(progress, time, breathe);
      drawAmbientSparks(progress, time);
      drawScanlines();

      if (animState.state.debugEnabled && telemetrySnap) {
        drawDebugOverlay(animState, litCount, telemetrySnap);
      }

      return litCount;
    }

    return { render };
  }

  App.render.roseRenderer = Object.freeze({ createRoseRenderer });
})();
