import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { MissionSimulator } from '../src/core/MissionSimulator.js';
import { MISSIONS } from '../src/data/HistoricalMissions.js';
import { J2000_EPOCH_MS, MS_PER_DAY } from '../src/math/AstroScale.js';

function createSimulator() {
  return new MissionSimulator(
    new THREE.Scene(),
    {},
    new THREE.PerspectiveCamera(),
    {}
  );
}

function createProbeSource() {
  return new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial()
  );
}

function createFakeElement() {
  return {
    className: '',
    textContent: '',
    style: { setProperty: vi.fn() },
    classList: { toggle: vi.fn() },
    setAttribute: vi.fn(),
    remove: vi.fn()
  };
}

function createSystem() {
  const anchor = new THREE.Group();
  const planetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshBasicMaterial()
  );
  anchor.add(planetMesh);

  return {
    anchor,
    planetMesh,
    radiusEq: 10,
    scaleFactor: 1000,
    moons: {},
    ringsSim: null
  };
}

function createLifecycleSimulator() {
  const scene = new THREE.Scene();
  const system = createSystem();
  scene.add(system.anchor);

  return {
    system,
    simulator: new MissionSimulator(
      scene,
      { JUPITER: system },
      new THREE.PerspectiveCamera(),
      {}
    )
  };
}

function daysFor(mission) {
  return (Date.parse(mission.timestamp) - J2000_EPOCH_MS) / MS_PER_DAY;
}

describe('MissionSimulator playback mapping', () => {
  it('maps the milestone peak time to the computed periapsis parameter', () => {
    const simulator = createSimulator();
    simulator.periapsisU = 0.2;
    simulator.activeMission = { peakT: 0.5 };

    expect(simulator.mapMissionTimeToCurveU(0)).toBe(0);
    expect(simulator.mapMissionTimeToCurveU(0.25)).toBeCloseTo(0.1, 10);
    expect(simulator.mapMissionTimeToCurveU(0.5)).toBeCloseTo(0.2, 10);
    expect(simulator.mapMissionTimeToCurveU(0.75)).toBeCloseTo(0.6, 10);
    expect(simulator.mapMissionTimeToCurveU(1)).toBe(1);
  });

  it('builds a complete probe visual without renderer state', () => {
    const simulator = createSimulator();
    expect(simulator.probeGroup).toBeTruthy();
    expect(simulator.instrumentMount).toBeTruthy();
    expect(simulator.probeModels.pioneer).toBeTruthy();
    expect(simulator.probeModels.voyager1).toBeTruthy();
    expect(simulator.probeModels.voyager2).toBeTruthy();
    expect(simulator.probeModels.galileo).toBeTruthy();
    expect(simulator.probeModels.juno).toBeTruthy();
    expect(simulator.galileoProbeMesh).toBeTruthy();
  });

  it('replaces a fallback probe with a loaded model', () => {
    const simulator = createSimulator();
    const fallback = simulator.probeModels.pioneer;
    expect(fallback.name).toBe('PioneerFallback');

    simulator.activeMission = MISSIONS.JUPITER.pioneer10;
    simulator.refreshProbeVisibility();

    const wrapper = simulator.applyProbeModel(
      'pioneer11',
      createProbeSource()
    );

    expect(wrapper.name).toBe('PioneerModelWrapper');
    expect(wrapper.userData.glb).toBe(true);
    expect(simulator.probeModels.pioneer).toBe(wrapper);
    expect(fallback.parent).toBeNull();
    expect(wrapper.visible).toBe(true);
    expect(wrapper.parent).toBe(simulator.probeVisual);
  });

  it('keeps one wrapper when the same model is applied twice', () => {
    const simulator = createSimulator();
    simulator.activeMission = MISSIONS.JUPITER.pioneer11;

    const source = createProbeSource();
    const first = simulator.applyProbeModel('pioneer11', source);
    const second = simulator.applyProbeModel('pioneer11', source);

    expect(second).toBe(first);
    expect(
      simulator.probeVisual.children.filter(
        (child) => child.name === 'PioneerModelWrapper'
      )
    ).toHaveLength(1);
  });

  it('keeps a loaded model hidden when another mission is active', () => {
    const simulator = createSimulator();
    simulator.activeMission = MISSIONS.JUPITER.juno;
    simulator.refreshProbeVisibility();

    const wrapper = simulator.applyProbeModel(
      'voyager1',
      createProbeSource()
    );

    expect(wrapper.visible).toBe(false);
  });

  it('ignores unknown model keys and empty sources', () => {
    const simulator = createSimulator();
    const source = createProbeSource();

    expect(simulator.applyProbeModel('unknown', source)).toBeNull();
    expect(simulator.applyProbeModel('pioneer11', null)).toBeNull();
  });

  it('maps normalized timeline positions back to days since J2000', () => {
    const simulator = createSimulator();
    simulator.activeMission = MISSIONS.JUPITER.juno;

    const peakDays = simulator.getDaysSinceEpochForU(0.5);
    const northPoleDays = simulator.getDaysSinceEpochForU(0.2);

    expect(peakDays - northPoleDays).toBeCloseTo(2.4 / 24, 10);
  });
});

describe('MissionSimulator mission lifecycle', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: () => createFakeElement() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads a mission into its system and builds path, milestones and probe', () => {
    const { simulator, system } = createLifecycleSimulator();
    const juno = MISSIONS.JUPITER.juno;

    const result = simulator.loadMission('JUPITER', 'juno', daysFor(juno));

    expect(result).toBe(juno);
    expect(simulator.activeMission).toBe(juno);
    expect(simulator.activeKey).toBe('juno');
    expect(simulator.activePlanet).toBe('JUPITER');
    expect(simulator.activeSystem).toBe(system);
    expect(simulator.radiusEq).toBe(10);
    expect(simulator.trajectoryGroup.parent).toBe(system.anchor);
    expect(simulator.pathGroup.children).toHaveLength(
      1 + juno.milestones.length
    );
    expect(simulator.lineGeometry.attributes.position.count).toBe(361);
    expect(simulator.curve).not.toBeNull();
    expect(simulator.currentU).toBeCloseTo(0.5, 5);
    expect(simulator.milestoneBadges).toHaveLength(juno.milestones.length);
    expect(simulator.milestoneBadges[0].element.className).toBe(
      'milestone-badge'
    );
    expect(simulator.probeGroup.visible).toBe(true);
    expect(simulator.probeVisual.visible).toBe(true);
  });

  it('disposes the previous mission and rebuilds for the next one', () => {
    const { simulator, system } = createLifecycleSimulator();
    const juno = MISSIONS.JUPITER.juno;
    const galileo = MISSIONS.JUPITER.galileo;

    simulator.loadMission('JUPITER', 'juno', daysFor(juno));

    const oldLineGeometry = simulator.lineGeometry;
    const oldLineMaterial = simulator.lineMaterial;
    const oldBadge = simulator.milestoneBadges[0];
    const lineDispose = vi.spyOn(oldLineGeometry, 'dispose');
    const lineMaterialDispose = vi.spyOn(oldLineMaterial, 'dispose');
    const badgeGeometryDispose = vi.spyOn(oldBadge.geometry, 'dispose');
    const badgeMaterialDispose = vi.spyOn(oldBadge.material, 'dispose');

    simulator.loadMission('JUPITER', 'galileo', daysFor(galileo));

    expect(lineDispose).toHaveBeenCalled();
    expect(lineMaterialDispose).toHaveBeenCalled();
    expect(badgeGeometryDispose).toHaveBeenCalled();
    expect(badgeMaterialDispose).toHaveBeenCalled();
    expect(oldBadge.element.remove).toHaveBeenCalled();
    expect(simulator.activeMission).toBe(galileo);
    expect(simulator.trajectoryGroup.parent).toBe(system.anchor);
    expect(simulator.pathGroup.children).toHaveLength(
      1 + 1 + galileo.milestones.length
    );
    expect(simulator.probeCurve).not.toBeNull();
    expect(simulator.probeLineGeometry).not.toBeNull();
    expect(simulator.probeLineMaterial).not.toBeNull();
  });

  it('clears all mission state and disposes every path resource', () => {
    const { simulator, system } = createLifecycleSimulator();
    const galileo = MISSIONS.JUPITER.galileo;

    simulator.loadMission('JUPITER', 'galileo', daysFor(galileo));

    const lineGeometry = simulator.lineGeometry;
    const lineMaterial = simulator.lineMaterial;
    const probeLineGeometry = simulator.probeLineGeometry;
    const probeLineMaterial = simulator.probeLineMaterial;
    const badge = simulator.milestoneBadges[0];
    const lineDispose = vi.spyOn(lineGeometry, 'dispose');
    const lineMaterialDispose = vi.spyOn(lineMaterial, 'dispose');
    const probeGeometryDispose = vi.spyOn(probeLineGeometry, 'dispose');
    const probeMaterialDispose = vi.spyOn(probeLineMaterial, 'dispose');
    const badgeGeometryDispose = vi.spyOn(badge.geometry, 'dispose');
    const badgeMaterialDispose = vi.spyOn(badge.material, 'dispose');

    simulator.clearMission();

    expect(lineDispose).toHaveBeenCalled();
    expect(lineMaterialDispose).toHaveBeenCalled();
    expect(probeGeometryDispose).toHaveBeenCalled();
    expect(probeMaterialDispose).toHaveBeenCalled();
    expect(badgeGeometryDispose).toHaveBeenCalled();
    expect(badgeMaterialDispose).toHaveBeenCalled();
    expect(badge.element.remove).toHaveBeenCalled();
    expect(simulator.activeMission).toBeNull();
    expect(simulator.activeSystem).toBeNull();
    expect(simulator.activeKey).toBeNull();
    expect(simulator.activePlanet).toBeNull();
    expect(simulator.curve).toBeNull();
    expect(simulator.probeCurve).toBeNull();
    expect(simulator.lineGeometry).toBeNull();
    expect(simulator.lineMaterial).toBeNull();
    expect(simulator.probeLineGeometry).toBeNull();
    expect(simulator.probeLineMaterial).toBeNull();
    expect(simulator.milestoneBadges).toHaveLength(0);
    expect(simulator.pathGroup.children).toHaveLength(0);
    expect(simulator.trajectoryGroup.parent).toBe(system.anchor);
    expect(simulator.probeGroup.visible).toBe(false);
    expect(simulator.probeVisual.visible).toBe(true);
    expect(simulator.galileoProbeMesh.visible).toBe(false);
    expect(simulator.galileoProbeMesh.userData.active).toBe(false);
    expect(simulator.currentU).toBe(0);
    expect(simulator.instrumentMode).toBe(false);
    expect(() => simulator.clearMission()).not.toThrow();
  });

  it('clears an active mission when the requested one is unavailable', () => {
    const { simulator } = createLifecycleSimulator();
    const juno = MISSIONS.JUPITER.juno;

    simulator.loadMission('JUPITER', 'juno', daysFor(juno));

    expect(simulator.loadMission('SATURN', 'pioneer11')).toBeNull();
    expect(simulator.loadMission('UNKNOWN', 'missing')).toBeNull();
    expect(simulator.activeMission).toBeNull();
    expect(simulator.activeSystem).toBeNull();
    expect(simulator.curve).toBeNull();
    expect(simulator.pathGroup.children).toHaveLength(0);
    expect(simulator.probeGroup.visible).toBe(false);
  });
});
