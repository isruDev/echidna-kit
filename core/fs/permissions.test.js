import { describe, it, expect } from 'vitest';
import { createMemoryFolder } from './memory-folder.js';
import { permissionState, requestReadWrite } from './permissions.js';

describe('permissions', () => {
  it('reads and requests readwrite permission', async () => {
    const { root, control } = createMemoryFolder();
    expect(await permissionState(root)).toBe('granted');
    control.setPermission('prompt', { grantOnRequest: true });
    expect(await permissionState(root)).toBe('prompt');
    expect(await requestReadWrite(root)).toBe('granted');
  });

  it('treats a handle without the permission API as granted (OPFS in some engines)', async () => {
    expect(await permissionState({ kind: 'directory', name: 'opfs' })).toBe('granted');
    expect(await requestReadWrite({ kind: 'directory', name: 'opfs' })).toBe('granted');
  });
});
