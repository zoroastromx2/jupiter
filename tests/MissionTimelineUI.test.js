import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissionTimelineUI } from '../src/ui/MissionTimelineUI.js';
import { MISSIONS } from '../src/data/HistoricalMissions.js';
import { J2000_EPOCH_MS, MS_PER_DAY } from '../src/math/AstroScale.js';

function createFakeElement() {
  const children = [];
  return {
    children,
    className: '',
    textContent: '',
    title: '',
    hidden: false,
    value: '',
    dataset: {},
    style: { setProperty: vi.fn() },
    classList: { toggle: vi.fn() },
    listeners: {},
    addEventListener(type, listener) {
      this.listeners[type] = listener;
    },
    setAttribute: vi.fn(),
    removeAttribute: vi.fn(),
    appendChild(child) {
      children.push(child);
      return child;
    },
    replaceChildren() {
      children.length = 0;
    },
    remove: vi.fn()
  };
}

function createRoot() {
  const elements = new Map();
  const root = createFakeElement();
  root.querySelector = (selector) => {
    if (!elements.has(selector)) elements.set(selector, createFakeElement());
    return elements.get(selector);
  };
  return { root, elements };
}

function daysFor(mission) {
  return (Date.parse(mission.timestamp) - J2000_EPOCH_MS) / MS_PER_DAY;
}

describe('MissionTimelineUI state', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: () => createFakeElement()
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds the active mission and responds to scrubbing', () => {
    const { root } = createRoot();
    const onScrub = vi.fn();
    const juno = MISSIONS.JUPITER.juno;
    const ui = new MissionTimelineUI(root, { onScrub });

    ui.setLanguage('en');
    ui.setMission(juno, daysFor(juno));

    expect(root.hidden).toBe(false);
    expect(ui.markerButtons).toHaveLength(3);
    expect(ui.stepButtons).toHaveLength(3);
    expect(root.querySelector('#mission-timeline-title').textContent).toBe(
      juno.name
    );
    expect(root.querySelector('#mission-timeline-status').textContent).toBe(
      '50%'
    );

    const scrubber = root.querySelector('#mission-scrubber');
    scrubber.listeners.pointerdown();
    scrubber.value = '250';
    scrubber.listeners.input();
    expect(onScrub).toHaveBeenCalledWith(0.25);

    ui.sync(daysFor(juno));
    expect(scrubber.value).toBe('250');

    scrubber.listeners.pointerup();
    ui.sync(daysFor(juno));
    expect(scrubber.value).toBe('500');
  });

  it('localizes rebuilt milestone titles and clears the DOM', () => {
    const { root } = createRoot();
    const juno = MISSIONS.JUPITER.juno;
    const ui = new MissionTimelineUI(root, {});

    ui.setLanguage('en');
    ui.setMission(juno, daysFor(juno));
    ui.setLanguage('es');

    const firstStep = ui.stepButtons[0];
    expect(firstStep.children.at(-1).textContent).toBe(
      'Sobrevuelo del Polo Norte: Ciclones circumpolares y auroras'
    );

    ui.setMission(null);

    expect(root.hidden).toBe(true);
    expect(ui.markerButtons).toHaveLength(0);
    expect(ui.stepButtons).toHaveLength(0);
    expect(root.querySelector('#mission-timeline-markers').children).toHaveLength(
      0
    );
  });
});
