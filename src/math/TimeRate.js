import { SECONDS_PER_DAY } from './AstroScale.js';

export { SECONDS_PER_DAY };

export function advanceSimulationDays(deltaSeconds, rate) {
  return (deltaSeconds * rate) / SECONDS_PER_DAY;
}
