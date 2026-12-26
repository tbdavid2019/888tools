import type { Plugin } from 'vue';
import { createImeGuard, isImeComposing } from '@/utils/ime';

export const ALLOWED_WIKI_ORIGINS = new Set([
  'https://wiki.david888.com',
  'http://localhost:8787',
  'http://127.0.0.1:8787',
]);

export const SUITE_APPS = [
  { id: 'wiki', name: '888wiki', url: 'https://wiki.david888.com', badge: 'W' },
  { id: 'keep', name: '888keep', url: 'https://keep.david888.com', badge: 'K' },
  { id: 'ssh', name: '888CloudSSH', url: 'https://ssh.david888.com', badge: 'S' },
  { id: 'tools', name: '888tools', url: 'https://tool.david888.com', badge: 'T' },
  { id: '2fa', name: '8882fa', url: 'https://2fa.david888.com', badge: '2' },
  { id: 'passwd', name: '888PassWD', url: 'https://passwd.david888.com', badge: 'P' },
  { id: 'box', name: '888box', url: 'https://box.david888.com', badge: 'B' },
] as const;

export const SUITE_SERVICES = [
  { id: '2md', name: '2MD', url: 'https://2md.david888.com', badge: '2M' },
  { id: 'news', name: '888news', url: 'https://news2.david888.com', badge: 'AI' },
  { id: 'stockbot', name: 'StockBot', url: 'https://bot.david888.com', badge: 'ST' },
  { id: 'stockquant', name: 'StockQuant', url: 'https://stockdata.david888.com', badge: 'SQ' },
  { id: 'storepulse', name: 'Store Pulse', url: 'https://storepulse.david888.com', badge: 'SP' },
  { id: 'font', name: 'Font Workbench', url: 'https://font.david888.com', badge: 'FN' },
  { id: 'webtalk', name: 'WebTalk 333', url: 'https://webtalk.david888.com', badge: 'WT' },
  { id: 'a2a', name: '888a2a-lite', url: 'https://a2a.david888.com', badge: 'A2' },
  { id: 'podcast', name: 'Daily Podcast', url: 'https://podcast.david888.com', badge: 'PC' },
  { id: 'qimen', name: '奇門遁甲', url: 'https://qi.david888.com', badge: 'QI' },
  { id: 'ip', name: '888ip', url: 'https://ip.david888.com', badge: 'IP' },
] as const;

export function isAllowedWikiOrigin(origin: string): boolean {
  return ALLOWED_WIKI_ORIGINS.has(origin);
}

export function isWikiEmbedMode(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.get('embed') === '1' && params.get('origin') === 'wiki';
}

function applyInputToFirstEditableField(text: string): boolean {
  const fields = Array.from(
    document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(
      'textarea:not([readonly]):not([disabled]), input[type="text"]:not([readonly]):not([disabled])',
    ),
  );
  const target = fields[0];
  if (!target) return false;
  target.value = text;
  target.dispatchEvent(new Event('input', { bubbles: true }));
  target.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function extractCurrentToolOutput(): string {
  const selection = window.getSelection?.()?.toString().trim();
  if (selection) return selection;

  const readonlyFields = Array.from(
    document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea[readonly], input[readonly]'),
  );
  for (let i = readonlyFields.length - 1; i >= 0; i -= 1) {
    const val = readonlyFields[i].value.trim();
    if (val) return val;
  }

  const codeBlocks = Array.from(document.querySelectorAll<HTMLElement>('pre code, pre'));
  for (let i = codeBlocks.length - 1; i >= 0; i -= 1) {
    const val = (codeBlocks[i].textContent || '').trim();
    if (val) return val;
  }

  const textareas = Array.from(document.querySelectorAll<HTMLTextAreaElement>('textarea'));
  if (textareas.length >= 2) {
    const lastVal = textareas[textareas.length - 1].value.trim();
    if (lastVal) return lastVal;
  }
  return '';
}

function mountWikiReturnBar(): void {
  if (document.getElementById('suite-wiki-return-bar')) return;

  const bar = document.createElement('div');
  bar.id = 'suite-wiki-return-bar';
  Object.assign(bar.style, {
    position: 'fixed',
    bottom: '14px',
    right: '14px',
    zIndex: '9999',
    display: 'flex',
    gap: '8px',
  });

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '↩ 回填至 888wiki';
  Object.assign(btn.style, {
    cursor: 'pointer',
    padding: '8px 14px',
    borderRadius: '999px',
    fontSize: '13px',
    fontWeight: '600',
    border: '1px solid rgba(99,102,241,0.5)',
    background: '#4f46e5',
    color: '#ffffff',
    boxShadow: '0 6px 20px rgba(79,70,229,0.35)',
  });

  btn.addEventListener('click', () => {
    const output = extractCurrentToolOutput();
    if (!output) {
      btn.textContent = '⚠️ 請先產生結果或選取文字';
      setTimeout(() => {
        btn.textContent = '↩ 回填至 888wiki';
      }, 2000);
      return;
    }
    window.parent?.postMessage({ type: '888tools:result', text: output }, 'https://wiki.david888.com');
    btn.textContent = '✓ 已回填至 888wiki';
    setTimeout(() => {
      btn.textContent = '↩ 回填至 888wiki';
    }, 1800);
  });

  bar.appendChild(btn);
  document.body.appendChild(bar);
}

function mountSuiteSwitcher(): void {
  if (document.getElementById('suite-switcher-root')) return;

  const root = document.createElement('div');
  root.id = 'suite-switcher-root';
  Object.assign(root.style, {
    position: 'fixed',
    bottom: '16px',
    left: '16px',
    zIndex: '9990',
  });

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.textContent = '⊞ 888';
  trigger.title = '切換 888 生產力套件';
  Object.assign(trigger.style, {
    cursor: 'pointer',
    padding: '6px 11px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: '600',
    border: '1px solid rgba(148,163,184,0.38)',
    background: 'rgba(24,24,27,0.88)',
    color: '#f4f4f5',
    backdropFilter: 'blur(10px)',
    boxShadow: '0 4px 14px rgba(0,0,0,0.18)',
  });

  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  Object.assign(menu.style, {
    display: 'none',
    position: 'absolute',
    bottom: '40px',
    left: '0',
    width: '248px',
    maxHeight: 'min(62vh, 420px)',
    overflowY: 'auto',
    padding: '8px',
    borderRadius: '14px',
    border: '1px solid rgba(148,163,184,0.32)',
    background: 'rgba(24,24,27,0.96)',
    color: '#f4f4f5',
    backdropFilter: 'blur(14px)',
    boxShadow: '0 14px 36px rgba(0,0,0,0.3)',
  });

  const appendSectionLabel = (text: string, hasDivider = false): void => {
    const heading = document.createElement('div');
    heading.textContent = text;
    Object.assign(heading.style, {
      padding: hasDivider ? '8px 8px 4px' : '4px 8px 6px',
      marginTop: hasDivider ? '6px' : '0',
      borderTop: hasDivider ? '1px solid rgba(148,163,184,0.22)' : 'none',
      fontSize: '10px',
      fontWeight: '700',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: '#a1a1aa',
    });
    menu.appendChild(heading);
  };

  const appendAppLinks = (
    items: ReadonlyArray<{ id: string; name: string; url: string; badge: string }>,
  ): void => {
    for (const app of items) {
      const link = document.createElement('a');
      link.href = app.url;
      link.target = app.id === 'tools' ? '_self' : '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('role', 'menuitem');
      Object.assign(link.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '9px',
        padding: '6px 9px',
        borderRadius: '8px',
        textDecoration: 'none',
        color: 'inherit',
        fontSize: '13px',
        opacity: app.id === 'tools' ? '0.68' : '1',
      });

      const badge = document.createElement('span');
      badge.textContent = app.badge;
      Object.assign(badge.style, {
        width: '24px',
        height: '22px',
        borderRadius: '6px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '10px',
        fontWeight: '700',
        background: 'rgba(148,163,184,0.22)',
        flexShrink: '0',
      });

      const nameEl = document.createElement('span');
      nameEl.textContent = app.name;
      nameEl.style.fontWeight = '600';
      link.append(badge, nameEl);
      menu.appendChild(link);
    }
  };

  appendSectionLabel('888 生產力套件', false);
  appendAppLinks(SUITE_APPS);
  appendSectionLabel('其他線上服務', true);
  appendAppLinks(SUITE_SERVICES);

  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  const setOpen = (next: boolean): void => {
    menu.style.display = next ? 'block' : 'none';
    trigger.setAttribute('aria-expanded', String(next));
  };

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    setOpen(menu.style.display !== 'block');
  });
  const isMenuOpen = (): boolean => menu.style.display === 'block';
  const imeGuard = createImeGuard();
  document.addEventListener('compositionstart', () => imeGuard.onCompositionStart(), true);
  document.addEventListener('compositionend', () => imeGuard.onCompositionEnd(), true);
  document.addEventListener('click', (event) => {
    if (!root.contains(event.target as Node)) {
      setOpen(false);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (!isMenuOpen() || event.key !== 'Escape') {
      return;
    }
    if (isImeComposing(event) || imeGuard.shouldIgnoreKeydown(event)) {
      return;
    }
    setOpen(false);
  });

  root.append(menu, trigger);
  document.body.appendChild(root);
}

export const suiteBridgePlugin: Plugin = {
  install() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const embed = isWikiEmbedMode(window.location.search);
    if (embed) {
      window.addEventListener('message', (event) => {
        if (!isAllowedWikiOrigin(event.origin)) return;
        const data = event.data as { type?: string; text?: string } | null;
        if (data?.type === '888tools:input' && typeof data.text === 'string') {
          setTimeout(() => {
            applyInputToFirstEditableField(data.text as string);
          }, 150);
        }
      });
      setTimeout(() => mountWikiReturnBar(), 250);
    } else {
      setTimeout(() => mountSuiteSwitcher(), 250);
    }
  },
};
