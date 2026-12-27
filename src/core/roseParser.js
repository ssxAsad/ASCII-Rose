/**
 * @fileoverview Decodes the packed base64 rose sprite into normalized cell records
 * with precomputed bloom reveal order, foliage classification, and loose-petal flags.
 */
(() => {
  "use strict";

  const App = (window.ArunimaApp = window.ArunimaApp || {});
  App.core = App.core || {};

  function decodeBase64(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * @param {object} sprite - App.data.roseSprite
   * @param {object} gridCfg - App.config.grid
   * @param {object} logger - Scoped logger instance
   * @returns {{ cells: Array<object>, stats: object }}
   */
  function parseRoseCells(sprite, gridCfg, logger) {
    if (!sprite || typeof sprite.payload !== "string") {
      throw new Error("Invalid rose sprite payload: expected base64 string.");
    }

    const raw = decodeBase64(sprite.payload);
    const stride = sprite.stride || 5;

    if (raw.length % stride !== 0) {
      throw new Error(`Corrupt sprite length (${raw.length}): not divisible by stride ${stride}.`);
    }

    const { centerX, centerY, stemBaseY, name, foliageName, looseRadius, looseLeftX, looseRightX } = gridCfg;
    const greenText = foliageName || name;
    const cells = [];
    let greenCount = 0;
    let petalCount = 0;
    let looseCount = 0;

    for (let i = 0; i < raw.length; i += stride) {
      const x = raw[i];
      const y = raw[i + 1];
      const r = raw[i + 2];
      const g = raw[i + 3];
      const b = raw[i + 4];

      const isGreen = g > r * 1.15 && g > 28;
      // Include dark-emerald shadow cells at the bottom stem/leaves for reveal timing
      // without changing visual color grading (design stays 100% identical!)
      const isFoliageTiming = isGreen || (y >= 62 && g >= r && g >= b);
      const lum = Math.max(r, g, b) / 255;
      const dx = x - centerX;
      const dy = y - centerY;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const isLoose = !isFoliageTiming && (dist > looseRadius || x < looseLeftX || x > looseRightX);

      let reveal;
      if (isFoliageTiming) {
        // Strictly build from the very bottom (y=96) upward along the stem,
        // sweeping leaves smoothly outward as the stem reaches each node
        const stemProgress = Math.max(0, Math.min(1, (stemBaseY - y) / (stemBaseY - 44)));
        const leafOut = Math.min(1, Math.abs(x - 46) / 40) * 0.10;
        reveal = 0.015 + stemProgress * 0.46 + leafOut;
        if (isGreen) greenCount++;
        else petalCount++;
      } else if (isLoose) {
        // Loose floating crimson petals drift in softly near the end
        reveal = 0.80 + ((x * 7 + y * 13) % 100) / 620;
        looseCount++;
      } else {
        // Rose head rises smoothly off the top of the stem and unfurls outward
        const heightUp = Math.max(0, Math.min(1, (68 - y) / 60));
        const radial = Math.min(1, dist / looseRadius);
        const spiralTwist = ((angle + Math.PI) / (2 * Math.PI)) * 0.04;
        reveal = 0.44 + heightUp * 0.24 + radial * 0.20 + spiralTwist;
        petalCount++;
      }

      const glyphWord = isFoliageTiming ? greenText : name;
      const ch = glyphWord[(x + Math.floor(y * 0.5)) % glyphWord.length];
      const sparkSeed = ((x * 73 + y * 151) % 1000) / 1000;

      cells.push({ x, y, r, g, b, lum, isGreen, isLoose, ch, reveal, sparkSeed });
    }

    const stats = { total: cells.length, greenCount, petalCount, looseCount };
    if (sprite.expectedCells && cells.length !== sprite.expectedCells) {
      logger?.warn(`Cell count mismatch: parsed ${cells.length}, expected ${sprite.expectedCells}`);
    } else {
      logger?.info(`Parsed ${cells.length} cells (${petalCount} petals, ${greenCount} foliage, ${looseCount} loose).`);
    }

    return { cells, stats };
  }

  App.core.roseParser = Object.freeze({ parseRoseCells });
})();
