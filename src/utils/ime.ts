import type { Ref } from 'vue';
import { readonly, ref } from 'vue';

export const DEFAULT_IME_POST_COMPOSITION_WINDOW_MS = 100;

export const DEFAULT_IME_GUARDED_KEYS = [
  'Enter',
  'Escape',
  'ArrowUp',
  'ArrowDown',
] as const;

export interface ImeKeyEventLike {
  key?: string;
  isComposing?: boolean;
  keyCode?: number;
  which?: number;
}

export interface ImeGuardOptions {
  postCompositionWindowMs?: number;
  guardedKeys?: readonly string[];
  now?: () => number;
}

export interface ImeGuard {
  isComposing: () => boolean;
  isJustEndedComposition: (event?: ImeKeyEventLike | null) => boolean;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
  reset: () => void;
  shouldIgnoreKeydown: (event?: ImeKeyEventLike | null) => boolean;
}

export interface UseImeCompositionReturn {
  isComposing: Readonly<Ref<boolean>>;
  isJustEndedComposition: (event?: ImeKeyEventLike | null) => boolean;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
  reset: () => void;
  shouldIgnoreKeydown: (event?: ImeKeyEventLike | null) => boolean;
}

export function isImeComposing(event?: ImeKeyEventLike | null, isComposingState = false): boolean {
  return Boolean(
    isComposingState
    || event?.isComposing
    || event?.keyCode === 229
    || event?.which === 229
    || event?.key === 'Process',
  );
}

export function isPostCompositionGuardedKey(
  key?: string,
  guardedKeys: readonly string[] = DEFAULT_IME_GUARDED_KEYS,
): boolean {
  return typeof key === 'string' && guardedKeys.includes(key);
}

export function isWithinPostCompositionWindow(
  lastCompositionEndAt: number | null,
  now: number,
  windowMs = DEFAULT_IME_POST_COMPOSITION_WINDOW_MS,
): boolean {
  return lastCompositionEndAt !== null
    && now >= lastCompositionEndAt
    && now - lastCompositionEndAt < windowMs;
}

export function createImeGuard(options: ImeGuardOptions = {}): ImeGuard {
  const windowMs = options.postCompositionWindowMs ?? DEFAULT_IME_POST_COMPOSITION_WINDOW_MS;
  const guardedKeys = new Set(options.guardedKeys ?? DEFAULT_IME_GUARDED_KEYS);
  const now = options.now ?? (() => Date.now());

  let composing = false;
  let lastCompositionEndAt: number | null = null;
  const domEventDecisions = new WeakMap<Event, boolean>();

  function isComposing(): boolean {
    return composing;
  }

  function onCompositionStart(): void {
    composing = true;
    lastCompositionEndAt = null;
  }

  function onCompositionEnd(): void {
    composing = false;
    lastCompositionEndAt = now();
  }

  function reset(): void {
    composing = false;
    lastCompositionEndAt = null;
  }

  function isJustEndedComposition(event?: ImeKeyEventLike | null): boolean {
    if (composing || lastCompositionEndAt === null) {
      return false;
    }

    if (!isWithinPostCompositionWindow(lastCompositionEndAt, now(), windowMs)) {
      return false;
    }

    if (event?.key !== undefined && !guardedKeys.has(event.key)) {
      return false;
    }

    return true;
  }

  function evaluateKeydown(event?: ImeKeyEventLike | null): boolean {
    if (isImeComposing(event, composing)) {
      return true;
    }

    if (lastCompositionEndAt === null) {
      return false;
    }

    if (!isWithinPostCompositionWindow(lastCompositionEndAt, now(), windowMs)) {
      lastCompositionEndAt = null;
      return false;
    }

    if (typeof event?.key === 'string' && guardedKeys.has(event.key)) {
      // Safari dispatches a trailing keydown right after compositionend when confirming/canceling IME.
      // Consume the grace window on the first guarded key so subsequent intentional presses work immediately.
      lastCompositionEndAt = null;
      return true;
    }

    return false;
  }

  function shouldIgnoreKeydown(event?: ImeKeyEventLike | null): boolean {
    const isDomEvent = typeof Event !== 'undefined' && event instanceof Event;
    if (isDomEvent && domEventDecisions.has(event)) {
      return domEventDecisions.get(event)!;
    }

    const ignored = evaluateKeydown(event);
    if (isDomEvent) {
      domEventDecisions.set(event, ignored);
    }

    return ignored;
  }

  return {
    isComposing,
    isJustEndedComposition,
    onCompositionStart,
    onCompositionEnd,
    reset,
    shouldIgnoreKeydown,
  };
}

export function useImeComposition(options: ImeGuardOptions = {}): UseImeCompositionReturn {
  const composing = ref(false);
  const guard = createImeGuard(options);

  function onCompositionStart(): void {
    composing.value = true;
    guard.onCompositionStart();
  }

  function onCompositionEnd(): void {
    composing.value = false;
    guard.onCompositionEnd();
  }

  function reset(): void {
    composing.value = false;
    guard.reset();
  }

  return {
    isComposing: readonly(composing),
    isJustEndedComposition: guard.isJustEndedComposition,
    onCompositionStart,
    onCompositionEnd,
    reset,
    shouldIgnoreKeydown: guard.shouldIgnoreKeydown,
  };
}
