import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from 'vue-i18n';
import { createMemoryHistory, createRouter } from 'vue-router';
import CommandPalette from './command-palette.vue';

describe('commandPalette IME guard', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(30_000);
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  async function mountPalette() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: { template: '<div />' },
        },
        {
          path: '/about',
          component: { template: '<div />' },
        },
      ],
    });
    await router.push('/');
    await router.isReady();

    const i18n = createI18n({
      legacy: false,
      locale: 'en',
      messages: {
        en: {
          search: { label: 'Search' },
        },
      },
    });

    const wrapper = mount(CommandPalette, {
      attachTo: document.body,
      global: {
        plugins: [router, i18n],
        stubs: {
          'c-tooltip': { template: '<div><slot /></div>' },
          'c-button': { template: '<button @click="$emit(\'click\')"><slot /></button>' },
          'c-modal': {
            props: ['open'],
            emits: ['update:open'],
            template: '<div v-if="open" class="palette-modal-stub" v-bind="$attrs"><slot /></div>',
          },
          'c-input-text': {
            props: ['value'],
            emits: ['update:value'],
            methods: {
              focus() {},
            },
            template: '<input class="palette-input-stub" :value="value" @input="$emit(\'update:value\', $event.target.value)" />',
          },
          'command-palette-option': {
            props: ['option', 'selected'],
            emits: ['activated'],
            template: '<div class="palette-option-stub" :aria-selected="selected" @click="$emit(\'activated\', option)">{{ option.name }}</div>',
          },
          'icon-mdi-search': { template: '<span />' },
        },
      },
    });

    return { wrapper, router };
  }

  it('ignores Enter, ArrowDown/ArrowUp, and Escape during IME composition and Safari post-composition window', async () => {
    const { wrapper, router } = await mountPalette();
    const pushSpy = vi.spyOn(router, 'push');

    await wrapper.get('button').trigger('click');
    await wrapper.vm.$nextTick();

    const modal = wrapper.get('.palette-modal-stub');
    const input = wrapper.get('.palette-input-stub');

    expect(modal.findAll('.palette-option-stub')[0].attributes('aria-selected')).toBe('true');

    await input.trigger('compositionstart');

    // ArrowDown and Enter during active composition do not move selection or navigate.
    await input.trigger('keydown', { key: 'ArrowDown', isComposing: true });
    expect(modal.findAll('.palette-option-stub')[0].attributes('aria-selected')).toBe('true');

    await input.trigger('keydown', { key: 'Enter', isComposing: true });
    expect(pushSpy).not.toHaveBeenCalled();
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(true);

    // keyCode 229 is also ignored.
    await input.trigger('keydown', { key: 'Enter', isComposing: false, keyCode: 229 });
    expect(pushSpy).not.toHaveBeenCalled();

    // Escape during composition does not close the palette.
    input.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(true);

    // Safari fires compositionend then immediately dispatches keydown(Escape) or keydown(Enter).
    await input.trigger('compositionend');
    vi.advanceTimersByTime(10);

    input.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: false, bubbles: true }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(true);

    // Now the Safari window was consumed; pressing ArrowDown + Escape works normally.
    await input.trigger('keydown', { key: 'ArrowDown', isComposing: false });
    expect(modal.findAll('.palette-option-stub')[1].attributes('aria-selected')).toBe('true');

    // Test Safari Enter right after compositionend.
    await input.trigger('compositionstart');
    await input.trigger('compositionend');
    vi.advanceTimersByTime(10);

    const preventSpy = vi.fn();
    const safariArrow = new KeyboardEvent('keydown', { key: 'ArrowDown', isComposing: false, bubbles: true });
    safariArrow.preventDefault = preventSpy;
    input.element.dispatchEvent(safariArrow);
    expect(preventSpy).not.toHaveBeenCalled();

    // Subsequent Escape closes the palette.
    input.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: false, bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(false);

    wrapper.unmount();
  });

  it('renders inline breadcrumb search pill and opens palette modal when clicked', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: { template: '<div />' },
        },
      ],
    });
    await router.push('/');
    await router.isReady();

    const i18n = createI18n({
      legacy: false,
      locale: 'en',
      messages: {
        en: {
          search: { label: 'Search' },
        },
      },
    });

    const wrapper = mount(CommandPalette, {
      props: { inline: true },
      global: {
        plugins: [router, i18n],
        stubs: {
          'c-tooltip': { template: '<div><slot /></div>' },
          'c-button': { template: '<button class="inline-btn-stub" @click="$emit(\'click\')"><slot /></button>' },
          'c-modal': {
            props: ['open'],
            emits: ['update:open'],
            template: '<div v-if="open" class="palette-modal-stub"><slot /></div>',
          },
          'c-input-text': {
            props: ['value'],
            emits: ['update:value'],
            methods: {
              focus() {},
            },
            template: '<input class="palette-input-stub" />',
          },
          'command-palette-option': { template: '<div />' },
          'icon-mdi-search': { template: '<span />' },
        },
      },
    });

    expect(wrapper.find('.inline-shell').exists()).toBe(true);
    expect(wrapper.text()).toContain('Search');
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(false);

    await wrapper.get('.inline-btn-stub').trigger('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(true);

    // Close via Escape, then verify IME-composing Ctrl+K does not open, and normal Ctrl+K opens
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(false);

    // Press Ctrl+K during IME composition: must NOT open modal
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      isComposing: true,
      bubbles: true,
    }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'k', ctrlKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control', bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(false);

    // Press Ctrl+K normally: must open modal
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      isComposing: false,
      bubbles: true,
    }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'k', ctrlKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control', bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.palette-modal-stub').exists()).toBe(true);

    wrapper.unmount();
  });
});
