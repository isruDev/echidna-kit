import { describe, it, expect, vi } from 'vitest';
import { installGlobalHandlers } from './global-handlers.js';
import { createBus } from '../events/index.js';
import { BackupError } from './echidna-error.js';

describe('installGlobalHandlers', () => {
  it('turns window error and unhandledrejection into error.raised until uninstalled', () => {
    const target = new EventTarget();
    const bus = createBus();
    const raised = vi.fn();
    bus.on('error.raised', raised);
    const uninstall = installGlobalHandlers(target, bus);

    target.dispatchEvent(Object.assign(new Event('error'), { error: new BackupError('BACKUP_TARGET_UNAVAILABLE') }));
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'oops' }));
    expect(raised.mock.calls[0][0]).toMatchObject({ code: 'BACKUP_TARGET_UNAVAILABLE', source: 'global' });
    expect(raised.mock.calls[1][0]).toMatchObject({ code: 'UNEXPECTED', source: 'global' });

    uninstall();
    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('late') }));
    expect(raised).toHaveBeenCalledTimes(2);
  });
});
