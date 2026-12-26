import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CSelect from './c-select.vue';

describe('cSelect IME guard', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(20_000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function mountSelect() {
    return mount(CSelect, {
      attachTo: document.body,
      props: {
        searchable: true,
        options: ['測試 Alpha', '測試 Beta', 'Gamma'],
      },
      global: {
        stubs: {
          'c-label': { template: '<div><slot /></div>' },
          'icon-mdi-chevron-down': { template: '<span />' },
        },
      },
    });
  }

  it('ignores Enter, ArrowDown/ArrowUp, and Escape during IME composition and Safari post-composition window', async () => {
    const wrapper = mountSelect();

    await wrapper.get('.c-select-input').trigger('click');
    await wrapper.vm.$nextTick();

    const searchInput = wrapper.get('input.search-input');
    const selectInput = wrapper.get('.c-select-input');

    // Move focus to index 1 first so we can verify composition input does not reset focusIndex.
    await selectInput.trigger('keydown', { key: 'ArrowDown' });
    expect(wrapper.findAll('.c-select-dropdown-option')[1].classes()).toContain('hover');

    // Start IME composition.
    await searchInput.trigger('compositionstart');
    (searchInput.element as HTMLInputElement).value = '測試';
    await searchInput.trigger('input');
    // focusIndex should remain 1 while composing.
    expect(wrapper.findAll('.c-select-dropdown-option')[1].classes()).toContain('hover');

    // ArrowDown and Enter during composition must be ignored.
    await searchInput.trigger('keydown', { key: 'ArrowDown', isComposing: true });
    expect(wrapper.findAll('.c-select-dropdown-option')[1].classes()).toContain('hover');

    await searchInput.trigger('keydown', { key: 'Enter', isComposing: true });
    expect(wrapper.emitted('update:value')).toBeUndefined();
    expect(wrapper.find('input.search-input').exists()).toBe(true);

    // keyCode === 229 must also be ignored.
    await searchInput.trigger('keydown', { key: 'Enter', isComposing: false, keyCode: 229 });
    expect(wrapper.emitted('update:value')).toBeUndefined();

    // Escape during composition must not close the dropdown.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
    expect(wrapper.find('input.search-input').exists()).toBe(true);

    // Safari fires compositionend then immediately dispatches keydown(Enter).
    await searchInput.trigger('compositionend');
    await wrapper.vm.$nextTick();
    // On compositionend, focusIndex resets to 0.
    expect(wrapper.findAll('.c-select-dropdown-option')[0].classes()).toContain('hover');

    vi.advanceTimersByTime(10);
    await searchInput.trigger('keydown', { key: 'Enter', isComposing: false, keyCode: 13 });
    expect(wrapper.emitted('update:value')).toBeUndefined();
    expect(wrapper.find('input.search-input').exists()).toBe(true);

    // Subsequent intentional Enter selects the option because the Safari window was consumed.
    await searchInput.trigger('keydown', { key: 'Enter', isComposing: false, keyCode: 13 });
    expect(wrapper.emitted('update:value')?.[0]).toEqual(['測試 Alpha']);

    wrapper.unmount();
  });

  it('ignores Safari Escape right after compositionend and allows the next Escape to close', async () => {
    const wrapper = mountSelect();

    await wrapper.get('.c-select-input').trigger('click');
    await wrapper.vm.$nextTick();

    const searchInput = wrapper.get('input.search-input');
    await searchInput.trigger('compositionstart');
    await searchInput.trigger('compositionend');

    vi.advanceTimersByTime(10);
    const safariEsc = new KeyboardEvent('keydown', { key: 'Escape', isComposing: false, bubbles: true });
    searchInput.element.dispatchEvent(safariEsc);
    await wrapper.vm.$nextTick();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
    // Still open!
    expect(wrapper.find('input.search-input').exists()).toBe(true);

    // Second Escape closes the dropdown.
    const realEsc = new KeyboardEvent('keydown', { key: 'Escape', isComposing: false, bubbles: true });
    searchInput.element.dispatchEvent(realEsc);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('input.search-input').exists()).toBe(false);

    wrapper.unmount();
  });
});
