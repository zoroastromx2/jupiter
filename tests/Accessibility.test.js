import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

describe('HUD live regions', () => {
  it('keeps the continuously updating clock and mission readout out of live regions', () => {
    expect(html).not.toMatch(/<div class="clock glass"[^>]*aria-live/);
    expect(html).not.toMatch(/<div class="mission-timeline-readout"[^>]*aria-live/);
  });

  it('provides a dedicated status region for user actions', () => {
    const statusRegion = html.match(/<div id="a11y-status"[^>]*>/)?.[0] ?? '';

    expect(statusRegion).toContain('aria-live="polite"');
    expect(statusRegion).toContain('aria-atomic="true"');
    expect(html).toContain(
      'id="hud-status" class="status-pill" aria-live="polite"'
    );
  });
});

describe('mobile drawer accessibility', () => {
  it('hides the collapsed drawer with visibility, not only opacity', () => {
    const mobileRule = css.indexOf('/* Canvas-first mobile drawer');
    const openRule = css.indexOf(
      'body.mobile-drawer-open .hud-grid',
      mobileRule
    );
    const closedRule = css.slice(mobileRule, openRule);

    expect(closedRule).toContain('visibility: hidden');
    expect(css.slice(openRule)).toContain('visibility: visible');
  });
});

describe('target selection semantics', () => {
  it('exposes aria-pressed on every target row', () => {
    const rows =
      html.match(
        /<button class="target-row[^"]*"[^>]*aria-pressed="(?:true|false)">/g
      ) ?? [];

    expect(rows).toHaveLength(5);
  });
});
