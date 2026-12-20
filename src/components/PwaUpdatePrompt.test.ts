import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PwaUpdatePrompt from './PwaUpdatePrompt.vue';

const { registerSW, updateSW } = vi.hoisted(() => ({
  registerSW: vi.fn(),
  updateSW: vi.fn(async () => {}),
}));

vi.mock('virtual:pwa-register', () => ({ registerSW }));

describe('pwaUpdatePrompt', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  function mountPrompt(isHomePage = true, isNotFound = false) {
    registerSW.mockReturnValue(updateSW);
    const wrapper = mount(PwaUpdatePrompt, {
      props: { isHomePage, isNotFound },
      global: {
        plugins: [
          createPinia(),
        ],
        mocks: {
          $t: (key: string) => key,
        },
        stubs: {
          'n-button': { template: '<button @click="$emit(\'click\')"><slot /></button>' },
        },
      },
    });
    expect(wrapper.find('.pwa-version-control').exists()).toBe(false);
    const options = registerSW.mock.calls[0][0];
    return { wrapper, options };
  }

  it('keeps a pending update available when page data has been edited on a tool route', async () => {
    const { wrapper, options } = mountPrompt(false, false);
    const input = document.createElement('input');
    document.body.append(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(false);

    options.onNeedRefresh();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(true);
    expect(updateSW).not.toHaveBeenCalled();

    await wrapper.find('.pwa-update-prompt').findAll('button')[0].trigger('click');
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(false);
    expect(updateSW).not.toHaveBeenCalled();

    options.onNeedRefresh();
    await wrapper.vm.$nextTick();
    await wrapper.find('.pwa-update-prompt').findAll('button')[1].trigger('click');
    expect(updateSW).toHaveBeenCalledOnce();
    expect(updateSW).toHaveBeenCalledWith(true);
    input.remove();
    wrapper.unmount();
  });

  it('does not lock homepage auto-update when typing in global search inputs', async () => {
    const { wrapper, options } = mountPrompt(true, false);
    const input = document.createElement('input');
    document.body.append(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.blur();

    options.onNeedRefresh();
    await flushPromises();
    expect(updateSW).toHaveBeenCalledOnce();
    expect(updateSW).toHaveBeenCalledWith(true);
    input.remove();
    wrapper.unmount();
  });

  it('activates a new version automatically when there are no edits in progress', () => {
    const { wrapper, options } = mountPrompt();
    options.onNeedRefresh();
    expect(updateSW).toHaveBeenCalledWith(true);
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(false);
    wrapper.unmount();
  });

  it('keeps updates manual after visiting a tool and returning home', async () => {
    const { wrapper, options } = mountPrompt();
    await wrapper.setProps({ isHomePage: false });
    await wrapper.setProps({ isHomePage: true });
    options.onNeedRefresh();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(true);
    expect(updateSW).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('keeps updates manual while on a tool page, even without form edits', async () => {
    window.history.pushState({}, '', '/tools/example');
    const { wrapper, options } = mountPrompt(false);
    options.onNeedRefresh();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(true);
    expect(updateSW).not.toHaveBeenCalled();
    wrapper.unmount();
    window.history.pushState({}, '', '/');
  });

  it('reopens a waiting update after a later online check', async () => {
    const { wrapper, options } = mountPrompt();
    const update = vi.fn(async () => {});
    options.onRegisteredSW('/sw.js', { update, waiting: {} } as ServiceWorkerRegistration);
    await flushPromises();
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(false);

    window.dispatchEvent(new Event('online'));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(true);
    wrapper.unmount();
  });

  it('shows a retryable prompt when applying an update fails', async () => {
    const { wrapper, options } = mountPrompt();
    updateSW.mockRejectedValueOnce(new Error('activation failed'));
    options.onNeedRefresh();
    await flushPromises();

    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(true);
    expect(wrapper.find('.pwa-update-prompt__error').text()).toBe('pwaUpdate.applyFailed');
    await wrapper.find('.pwa-update-prompt').findAll('button')[1].trigger('click');
    await flushPromises();
    expect(updateSW).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('checks the registered worker when the app returns online', async () => {
    const { wrapper, options } = mountPrompt();
    const update = vi.fn(async () => {});
    options.onRegisteredSW('/sw.js', { update });
    await flushPromises();
    expect(update).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('online'));
    await flushPromises();
    expect(update).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('auto-applies a pending update once on 404 NotFound routes to recover from stale SW cache', async () => {
    window.sessionStorage.clear();
    window.history.pushState({}, '', '/image-upscaler/');
    const { wrapper, options } = mountPrompt(false, true);

    options.onNeedRefresh();
    await flushPromises();
    expect(updateSW).toHaveBeenCalledOnce();
    expect(updateSW).toHaveBeenCalledWith(true);

    // Second trigger for the same URL in the same session falls back to manual prompt to prevent reload loops.
    options.onNeedRefresh();
    await wrapper.vm.$nextTick();
    expect(updateSW).toHaveBeenCalledOnce();
    expect(wrapper.find('.pwa-update-prompt').exists()).toBe(true);

    wrapper.unmount();
    window.sessionStorage.clear();
    window.history.pushState({}, '', '/');
  });
});
