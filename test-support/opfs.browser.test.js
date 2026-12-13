import { describe, it, expect } from 'vitest';

describe('browser project', () => {
  it('runs in a secure context with OPFS', async () => {
    expect(window.isSecureContext).toBe(true);
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(`smoke-${crypto.randomUUID()}`, { create: true });
    const file = await dir.getFileHandle('a.txt', { create: true });
    const writable = await file.createWritable();
    await writable.write('hello');
    await writable.close();
    expect(await (await file.getFile()).text()).toBe('hello');
    await root.removeEntry(dir.name, { recursive: true });
  });
});
