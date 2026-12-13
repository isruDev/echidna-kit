import { describe, it, expect, vi } from 'vitest';
import { watchForUpdate, requestActivation } from './update-flow.js';

/**
 * Builds a fake worker that can announce state changes.
 *
 * @param {string} state - Initial worker state.
 * @returns {EventTarget & { state: string, postMessage: ReturnType<typeof vi.fn> }} The fake worker.
 */
function fakeWorker(state) {
  const worker = Object.assign(new EventTarget(), { state, postMessage: vi.fn() });
  return worker;
}

/**
 * Builds a fake registration.
 *
 * @param {object} [parts] - Optional waiting and installing workers.
 * @returns {EventTarget & { waiting: unknown, installing: unknown }} The fake registration.
 */
function fakeRegistration(parts = {}) {
  return Object.assign(new EventTarget(), { waiting: null, installing: null, ...parts });
}

describe('watchForUpdate', () => {
  it('reports a worker already waiting when a page controller exists', () => {
    const waiting = fakeWorker('installed');
    const onUpdate = vi.fn();
    watchForUpdate(fakeRegistration({ waiting }), vi.fn().mockReturnValue(true), onUpdate);
    expect(onUpdate).toHaveBeenCalledWith(waiting);
  });

  it('stays quiet on the very first install (no controller yet)', () => {
    const waiting = fakeWorker('installed');
    const onUpdate = vi.fn();
    watchForUpdate(fakeRegistration({ waiting }), vi.fn().mockReturnValue(false), onUpdate);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('reports a worker that finishes installing after an update is found', () => {
    const registration = fakeRegistration();
    const onUpdate = vi.fn();
    watchForUpdate(registration, vi.fn().mockReturnValue(true), onUpdate);
    const installing = fakeWorker('installing');
    registration.installing = installing;
    registration.dispatchEvent(new Event('updatefound'));
    expect(onUpdate).not.toHaveBeenCalled();
    installing.state = 'installed';
    installing.dispatchEvent(new Event('statechange'));
    expect(onUpdate).toHaveBeenCalledWith(installing);
  });
});

describe('requestActivation', () => {
  it('asks the waiting worker to skip waiting', () => {
    const worker = fakeWorker('installed');
    requestActivation(worker);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });
});
