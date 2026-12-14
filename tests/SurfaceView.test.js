import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { orientSurfaceMount } from '../src/core/SurfaceView.js';

function createBody() {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshBasicMaterial()
  );
  mesh.rotation.set(0.3, 0.7, -0.2);
  mesh.position.set(2, 1, -3);
  const mount = new THREE.Object3D();
  const target = new THREE.Object3D();
  mesh.add(mount, target);
  mesh.updateMatrixWorld(true);
  return { mesh, mount, target };
}

describe('surface view orientation', () => {
  it('puts the mount on the subsolar point and aims three radii ahead', () => {
    const { mesh, mount, target } = createBody();

    orientSurfaceMount({
      mesh,
      sunDirection: new THREE.Vector3(0, 0, 1).normalize(),
      mount,
      target,
      radius: 1.05
    });

    expect(mount.position.length()).toBeCloseTo(1.05, 6);
    expect(target.position.distanceTo(mount.position)).toBeCloseTo(3, 6);
    expect(mount.position.toArray().every(Number.isFinite)).toBe(true);
    expect(target.position.toArray().every(Number.isFinite)).toBe(true);
  });

  it('falls back to the local up when the sun is along the aim axis', () => {
    const { mesh, mount, target } = createBody();
    mesh.rotation.set(0, 0, 0);
    mesh.updateMatrixWorld(true);

    orientSurfaceMount({
      mesh,
      sunDirection: new THREE.Vector3(0, 0, 1),
      mount,
      target,
      radius: 1.02
    });

    expect(mount.position.length()).toBeCloseTo(1.02, 6);
    expect(target.position.distanceTo(mount.position)).toBeCloseTo(3, 6);
  });
});
