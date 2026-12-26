// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  createImeGuard,
  DEFAULT_IME_POST_COMPOSITION_WINDOW_MS,
  isImeComposing,
  isPostCompositionGuardedKey,
  isWithinPostCompositionWindow,
  useImeComposition,
} from './ime';

describe('ime utils', () => {
  describe('isImeComposing', () => {
    it('detects event.isComposing, keyCode 229, and explicit composing state', () => {
      expect(isImeComposing({ key: 'Enter', isComposing: true, keyCode: 13 })).toBe(true);
      expect(isImeComposing({ key: 'Process', isComposing: false, keyCode: 229 })).toBe(true);
      expect(isImeComposing({ key: 'Process', isComposing: false, keyCode: 0 })).toBe(true);
      expect(isImeComposing({ key: 'Enter', isComposing: false, keyCode: 229 })).toBe(true);
      expect(isImeComposing({ key: 'Enter', isComposing: false, which: 229 })).toBe(true);
      expect(isImeComposing({ key: 'Enter', isComposing: false, keyCode: 13 }, true)).toBe(true);

      expect(isImeComposing({ key: 'Enter', isComposing: false, keyCode: 13 })).toBe(false);
      expect(isImeComposing(null)).toBe(false);
      expect(isImeComposing(undefined)).toBe(false);
    });
  });

  describe('isPostCompositionGuardedKey & isWithinPostCompositionWindow', () => {
    it('matches Enter, Escape, ArrowUp, and ArrowDown only', () => {
      expect(isPostCompositionGuardedKey('Enter')).toBe(true);
      expect(isPostCompositionGuardedKey('Escape')).toBe(true);
      expect(isPostCompositionGuardedKey('ArrowUp')).toBe(true);
      expect(isPostCompositionGuardedKey('ArrowDown')).toBe(true);
      expect(isPostCompositionGuardedKey('a')).toBe(false);
      expect(isPostCompositionGuardedKey(' ')).toBe(false);
      expect(isPostCompositionGuardedKey(undefined)).toBe(false);
    });

    it('checks whether current timestamp falls within the grace window', () => {
      expect(isWithinPostCompositionWindow(null, 1000)).toBe(false);
      expect(isWithinPostCompositionWindow(1000, 1000)).toBe(true);
      expect(isWithinPostCompositionWindow(1000, 1000 + DEFAULT_IME_POST_COMPOSITION_WINDOW_MS - 1)).toBe(true);
      expect(isWithinPostCompositionWindow(1000, 1000 + DEFAULT_IME_POST_COMPOSITION_WINDOW_MS)).toBe(false);
      expect(isWithinPostCompositionWindow(1000, 999)).toBe(false);
    });
  });

  describe('createImeGuard', () => {
    it('ignores keydown events during active composition and clears on compositionend', () => {
      const now = 1000;
      const guard = createImeGuard({
        now: () => now,
      });

      expect(guard.isComposing()).toBe(false);
      expect(guard.shouldIgnoreKeydown({ key: 'Enter', isComposing: false, keyCode: 13 })).toBe(false);

      guard.onCompositionStart();
      expect(guard.isComposing()).toBe(true);
      expect(guard.shouldIgnoreKeydown({ key: 'Enter', isComposing: false, keyCode: 13 })).toBe(true);
      expect(guard.shouldIgnoreKeydown({ key: 'ArrowDown', isComposing: false, keyCode: 40 })).toBe(true);
      expect(guard.shouldIgnoreKeydown({ key: 'Escape', isComposing: false, keyCode: 27 })).toBe(true);

      guard.onCompositionEnd();
      expect(guard.isComposing()).toBe(false);
    });

    it.each([
      'Enter',
      'Escape',
      'ArrowUp',
      'ArrowDown',
    ] as const)(
      'guards Safari post-compositionend %s within 100ms and consumes the window once',
      (key) => {
        let now = 2000;
        const guard = createImeGuard({
          now: () => now,
        });

        guard.onCompositionStart();
        guard.onCompositionEnd();

        now += 15;
        expect(guard.isJustEndedComposition({ key })).toBe(true);
        expect(guard.shouldIgnoreKeydown({ key, isComposing: false })).toBe(true);

        // Window has been consumed; immediate intentional press works normally.
        now += 5;
        expect(guard.isJustEndedComposition({ key })).toBe(false);
        expect(guard.shouldIgnoreKeydown({ key, isComposing: false })).toBe(false);
      },
    );

    it('does not block non-guarded keys right after compositionend and stops guarding after 100ms', () => {
      let now = 3000;
      const guard = createImeGuard({
        now: () => now,
      });

      guard.onCompositionStart();
      guard.onCompositionEnd();

      now += 10;
      expect(guard.shouldIgnoreKeydown({ key: 'a', isComposing: false })).toBe(false);

      now += DEFAULT_IME_POST_COMPOSITION_WINDOW_MS;
      expect(guard.shouldIgnoreKeydown({ key: 'Enter', isComposing: false })).toBe(false);
      expect(guard.shouldIgnoreKeydown({ key: 'Escape', isComposing: false })).toBe(false);
    });

    it('memoizes decisions per DOM KeyboardEvent instance across bubbling handlers', () => {
      let now = 4000;
      const guard = createImeGuard({
        now: () => now,
      });

      guard.onCompositionStart();
      guard.onCompositionEnd();
      now += 10;

      const safariEscape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      // Same DOM Event seen by both element keydown and window magic-keys listener.
      expect(guard.shouldIgnoreKeydown(safariEscape)).toBe(true);
      expect(guard.shouldIgnoreKeydown(safariEscape)).toBe(true);

      // Next distinct Escape KeyboardEvent works immediately because the window was consumed.
      const secondEscape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      expect(guard.shouldIgnoreKeydown(secondEscape)).toBe(false);
    });

    it('resets active composition and grace window state', () => {
      const guard = createImeGuard({
        now: () => 5000,
      });
      guard.onCompositionStart();
      guard.onCompositionEnd();
      expect(guard.isJustEndedComposition({ key: 'Enter' })).toBe(true);

      guard.reset();
      expect(guard.isComposing()).toBe(false);
      expect(guard.isJustEndedComposition({ key: 'Enter' })).toBe(false);
      expect(guard.shouldIgnoreKeydown({ key: 'Enter' })).toBe(false);
    });
  });

  describe('useImeComposition', () => {
    it('provides reactive isComposing ref and fake-timer compatible Safari window', () => {
      vi.useFakeTimers();
      vi.setSystemTime(10_000);

      try {
        const ime = useImeComposition();
        expect(ime.isComposing.value).toBe(false);

        ime.onCompositionStart();
        expect(ime.isComposing.value).toBe(true);

        ime.onCompositionEnd();
        expect(ime.isComposing.value).toBe(false);

        vi.advanceTimersByTime(20);
        expect(ime.shouldIgnoreKeydown({ key: 'Enter', isComposing: false })).toBe(true);
        // Consumed after first trailing Enter.
        expect(ime.shouldIgnoreKeydown({ key: 'Enter', isComposing: false })).toBe(false);

        ime.onCompositionStart();
        ime.onCompositionEnd();
        vi.advanceTimersByTime(DEFAULT_IME_POST_COMPOSITION_WINDOW_MS);
        expect(ime.shouldIgnoreKeydown({ key: 'ArrowDown', isComposing: false })).toBe(false);
      }
      finally {
        vi.useRealTimers();
      }
    });
  });
});
