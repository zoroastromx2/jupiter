export const MOBILE_BREAKPOINT = 900;

export function isMobileDrawerHidden(viewportWidth, isOpen) {
  return viewportWidth <= MOBILE_BREAKPOINT && !isOpen;
}

export function shouldRestoreMissionCamera({
  instrumentLocked,
  probeTargeted
}) {
  return Boolean(instrumentLocked || probeTargeted);
}
