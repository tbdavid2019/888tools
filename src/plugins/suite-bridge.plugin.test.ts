import { describe, expect, it } from 'vitest';
import { isAllowedWikiOrigin, isWikiEmbedMode, SUITE_APPS, SUITE_SERVICES } from './suite-bridge.plugin';

describe('888tools suite-bridge plugin', () => {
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
});
