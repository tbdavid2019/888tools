// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAllowedWikiOrigin, isWikiEmbedMode, SUITE_APPS, SUITE_SERVICES, suiteBridgePlugin } from './suite-bridge.plugin';

describe('888tools suite-bridge plugin', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('validates allowed 888wiki origins strictly', () => {
    expect(isAllowedWikiOrigin('https://wiki.david888.com')).toBe(true);
    expect(isAllowedWikiOrigin('https://evil.example.com')).toBe(false);
  });

  it('detects wiki embed query mode accurately', () => {
    expect(isWikiEmbedMode('?embed=1&origin=wiki')).toBe(true);
    expect(isWikiEmbedMode('?embed=1')).toBe(false);
    expect(isWikiEmbedMode('')).toBe(false);
    expect(SUITE_APPS).toHaveLength(7);
    expect(SUITE_SERVICES).toHaveLength(11);
  });

  it('ignores Escape during IME composition and Safari post-composition window when closing suite switcher', () => {
    vi.useFakeTimers();
    vi.setSystemTime(50_000);

    suiteBridgePlugin.install!({} as any);
    vi.advanceTimersByTime(300);

    const root = document.getElementById('suite-switcher-root')!;
    const trigger = root.querySelector('button')!;
    const menu = root.querySelector<HTMLElement>('[role="menu"]')!;

    trigger.click();
    expect(menu.style.display).toBe('block');

    // Escape during active composition must keep menu open
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));
    expect(menu.style.display).toBe('block');

    // Safari post-compositionend Escape within 100ms must keep menu open
    document.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    document.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    vi.advanceTimersByTime(10);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: false, bubbles: true }));
    expect(menu.style.display).toBe('block');

    // Next intentional Escape closes the menu
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: false, bubbles: true }));
    expect(menu.style.display).toBe('none');
  });
});
