import { describe, it, expect, vi, afterEach } from 'vitest';
import { registerServiceWorker } from './register-sw.js';
import * as ui from './index.js';

afterEach(() => {
  document.body.replaceChildren();
});

/**
 * Builds a fake waiting worker that records posted messages.
 *
 * @returns {EventTarget & { state: string, postMessage: ReturnType<typeof vi.fn> }} The fake worker.
 */
function fakeWorker() {
  return Object.assign(new EventTarget(), { state: 'installed', postMessage: vi.fn() });
}

/**
 * Builds a fake ServiceWorkerContainer whose register resolves a fake registration.
 *
 * @param {object} parts - Fake state.
 * @param {object|null} parts.controller - The page's current controller, or null.
 * @param {object|null} parts.waiting - Worker already waiting at load, or null.
 * @returns {EventTarget & { controller: object|null, register: ReturnType<typeof vi.fn> }} The fake container.
 */
function fakeContainer(parts) {
  const registration = Object.assign(new EventTarget(), { waiting: parts.waiting, installing: null });
  return Object.assign(new EventTarget(), {
    controller: parts.controller,
    register: vi.fn().mockResolvedValue(registration),
  });
}

describe('registerServiceWorker', () => {
  it('is exported from ui/index.js', () => {
    expect(ui.registerServiceWorker).toBe(registerServiceWorker);
  });

  it('returns null when service workers are unavailable', async () => {
    expect(await registerServiceWorker({ url: '/app/v1/sw.js', scope: '/app/v1/', container: null })).toBeNull();
  });

  it('registers the worker with the given url and scope', async () => {
    const container = fakeContainer({ controller: null, waiting: null });
    const registration = await registerServiceWorker({ url: '/app/v1/sw.js', scope: '/app/v1/', container, reload: vi.fn() });
    expect(container.register).toHaveBeenCalledWith('/app/v1/sw.js', { scope: '/app/v1/' });
    expect(registration).toBe(await container.register.mock.results[0].value);
  });

  it('never reloads on the first install (no controller at load)', async () => {
    const container = fakeContainer({ controller: null, waiting: null });
    const reload = vi.fn();
    await registerServiceWorker({ url: '/app/v1/sw.js', scope: '/app/v1/', container, reload });
    container.controller = {};
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();
    expect(document.querySelector('.update-banner')).toBeNull();
  });

  it('shows the banner for a waiting worker, activates it on tap, then reloads exactly once', async () => {
    const waiting = fakeWorker();
    const container = fakeContainer({ controller: {}, waiting });
    const reload = vi.fn();
    await registerServiceWorker({ url: '/app/v1/sw.js', scope: '/app/v1/', container, reload });
    const button = document.querySelector('.update-banner button');
    expect(reload).not.toHaveBeenCalled();
    button.click();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not loop: repeated controllerchange events reload once', async () => {
    const container = fakeContainer({ controller: {}, waiting: null });
    const reload = vi.fn();
    await registerServiceWorker({ url: '/app/v1/sw.js', scope: '/app/v1/', container, reload });
    container.dispatchEvent(new Event('controllerchange'));
    container.dispatchEvent(new Event('controllerchange'));
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
