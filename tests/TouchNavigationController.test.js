import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TouchNavigationController } from '../src/input/TouchNavigationController.js';

function createHarness(state = {}) {
  const listeners = {};
  const canvas = {
    addEventListener(type, listener) {
      listeners[type] = listener;
    },
    removeEventListener() {}
  };
  const camera = { fov: 32 };
  const cameraController = {
    camera,
    isSurfaceLocked: false,
    isInstrumentLocked: false,
    surfaceLookYaw: 0,
    surfaceLookPitch: 0,
    cancelTransition: vi.fn(),
    setInstrumentFov: vi.fn((fov) => {
      camera.fov = fov;
    }),
    setSurfaceLook: vi.fn((yaw, pitch) => {
      cameraController.surfaceLookYaw = yaw;
      cameraController.surfaceLookPitch = pitch;
    }),
    ...state
  };
  const callbacks = {
    onDoubleTapOrbital: vi.fn(),
    onDoubleTapSurface: vi.fn(),
    onDoubleTapInstrument: vi.fn(),
    onInstrumentZoom: vi.fn(),
    onSurfaceLook: vi.fn()
  };
  const controller = new TouchNavigationController(
    canvas,
    cameraController,
    callbacks
  );

  return { controller, listeners, cameraController, callbacks };
}

function pointer(type, id, x, y, time) {
  return {
    pointerType: 'touch',
    pointerId: id,
    clientX: x,
    clientY: y,
    timeStamp: time
  };
}

describe('TouchNavigationController state', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { innerWidth: 390, innerHeight: 844 });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('recognizes a double tap on the canvas', () => {
    const { listeners, callbacks } = createHarness();

    listeners.pointerdown(pointer('touch', 1, 100, 100, 1000));
    listeners.pointerup(pointer('touch', 1, 100, 100, 1100));
    listeners.pointerdown(pointer('touch', 1, 100, 100, 1200));
    listeners.pointerup(pointer('touch', 1, 100, 100, 1300));

    expect(callbacks.onDoubleTapOrbital).toHaveBeenCalledTimes(1);
  });

  it('converts a two-finger pinch into instrument FOV', () => {
    const { listeners, cameraController, callbacks } = createHarness({
      isInstrumentLocked: true
    });

    listeners.pointerdown(pointer('touch', 1, 100, 300, 2000));
    listeners.pointerdown(pointer('touch', 2, 300, 300, 2000));
    listeners.pointermove(pointer('touch', 2, 500, 300, 2100));

    expect(cameraController.setInstrumentFov).toHaveBeenCalledWith(16);
    expect(callbacks.onInstrumentZoom).toHaveBeenCalled();
  });

  it('uses a one-finger drag for surface look', () => {
    const { listeners, cameraController, callbacks } = createHarness({
      isSurfaceLocked: true
    });

    listeners.pointerdown(pointer('touch', 1, 100, 100, 3000));
    listeners.pointermove(pointer('touch', 1, 140, 130, 3100));

    expect(cameraController.setSurfaceLook).toHaveBeenCalled();
    expect(callbacks.onSurfaceLook).toHaveBeenCalled();
  });
});
