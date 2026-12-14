import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CONSTANTS } from '../src/math/AstroScale.js';
import { JupiterSimulator } from '../src/core/JupiterSimulator.js';
import {
  SECONDS_PER_DAY,
  advanceSimulationDays
} from '../src/math/TimeRate.js';

describe('simulation time rate', () => {
  it('advances one simulated second per real second at rate 1', () => {
    expect(SECONDS_PER_DAY).toBe(86400);
    expect(advanceSimulationDays(1, 1)).toBeCloseTo(1 / 86400, 12);
    expect(advanceSimulationDays(3600, 1)).toBeCloseTo(1 / 24, 12);
    expect(advanceSimulationDays(86400, 1)).toBeCloseTo(1, 12);
  });

  it('derives Jupiter spin from elapsed days without a separate rotation speed', () => {
    const scene = new THREE.Scene();
    const assets = {
      jupiterColor: null,
      jupiterNormal: null,
      jupiterClouds: null
    };
    const jupiter = new JupiterSimulator(scene, assets);

    jupiter.update(CONSTANTS.JUPITER.ROTATION_PERIOD_DAYS / 2);
    expect(jupiter.spinGroup.rotation.y).toBeCloseTo(Math.PI, 6);

    jupiter.update(CONSTANTS.JUPITER.ROTATION_PERIOD_DAYS);
    expect(jupiter.spinGroup.rotation.y).toBeCloseTo(0, 6);

    jupiter.update(advanceSimulationDays(10, 1));
    const tenSecondDegrees = THREE.MathUtils.radToDeg(jupiter.spinGroup.rotation.y);
    expect(tenSecondDegrees).toBeGreaterThan(0.09);
    expect(tenSecondDegrees).toBeLessThan(0.11);
  });
});
