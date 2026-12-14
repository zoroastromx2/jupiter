import * as THREE from 'three';

/**
 * Place a surface camera mount at the subsolar point and aim it along the
 * local horizon toward the Jupiter-facing direction.
 */
export function orientSurfaceMount({
  mesh,
  sunDirection,
  mount,
  target,
  radius
}) {
  const worldQuaternion = new THREE.Quaternion();
  const inverseWorldQuaternion = new THREE.Quaternion();
  const localSunDirection = new THREE.Vector3();
  const surfaceAimDirection = new THREE.Vector3();

  mesh.updateWorldMatrix(true, false);
  mesh.getWorldQuaternion(worldQuaternion);
  inverseWorldQuaternion.copy(worldQuaternion).invert();
  localSunDirection
    .copy(sunDirection)
    .applyQuaternion(inverseWorldQuaternion)
    .normalize();

  mount.position.copy(localSunDirection).multiplyScalar(radius);

  surfaceAimDirection.set(0, 0, 1);
  surfaceAimDirection.addScaledVector(
    localSunDirection,
    -localSunDirection.z
  );
  if (surfaceAimDirection.lengthSq() < 1e-4) {
    surfaceAimDirection.set(0, 1, 0);
  }
  surfaceAimDirection
    .normalize()
    .addScaledVector(localSunDirection, 0.05)
    .normalize();

  target.position
    .copy(mount.position)
    .addScaledVector(surfaceAimDirection, 3.0);
}
