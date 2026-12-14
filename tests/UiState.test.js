import { describe, expect, it } from 'vitest';
import {
  isMobileDrawerHidden,
  shouldRestoreMissionCamera
} from '../src/ui/UiState.js';

describe('UI state decisions', () => {
  it('hides the drawer only on mobile while closed', () => {
    expect(isMobileDrawerHidden(800, false)).toBe(true);
    expect(isMobileDrawerHidden(900, false)).toBe(true);
    expect(isMobileDrawerHidden(800, true)).toBe(false);
    expect(isMobileDrawerHidden(901, false)).toBe(false);
  });

  it('restores the mission camera from instrument or probe views', () => {
    expect(
      shouldRestoreMissionCamera({
        instrumentLocked: true,
        probeTargeted: false
      })
    ).toBe(true);
    expect(
      shouldRestoreMissionCamera({
        instrumentLocked: false,
        probeTargeted: true
      })
    ).toBe(true);
    expect(
      shouldRestoreMissionCamera({
        instrumentLocked: false,
        probeTargeted: false
      })
    ).toBe(false);
  });
});
