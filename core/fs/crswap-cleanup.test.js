import { describe, it, expect } from 'vitest';
import { createMemoryFolder } from './memory-folder.js';
import { removeOrphanSwapFiles, sweepOrphanSwapFiles, isSwapFileName } from './crswap-cleanup.js';

describe('removeOrphanSwapFiles', () => {
  it('removes every .crswap file, recursively by default, and nothing else', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('records/used_ids.csv', 'h\n');
    control.writeText('records/used_ids.csv.crswap', 'h\n1\n');
    control.writeText('config/app_state.json.crswap', '{');
    control.writeText('notes.crswap.txt', 'keep');
    expect(await removeOrphanSwapFiles(root)).toEqual(['config/app_state.json.crswap', 'records/used_ids.csv.crswap']);
    expect(control.snapshot()).toEqual({ 'notes.crswap.txt': 'keep', 'records/used_ids.csv': 'h\n' });
  });

  it('stays at the top level when recursive is false', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.crswap', 'x');
    control.writeText('d/b.crswap', 'y');
    expect(await removeOrphanSwapFiles(root, { recursive: false })).toEqual(['a.crswap']);
    expect(control.exists('d/b.crswap')).toBe(true);
  });

  it('keeps sweeping after one removal fails and reports it', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.crswap', '1');
    control.writeText('b.crswap', '2');
    control.failNext('a.crswap', 'removeEntry', 'NoModificationAllowedError');
    expect(await sweepOrphanSwapFiles(root)).toEqual({ removed: ['b.crswap'], failed: ['a.crswap'] });
    expect(control.exists('a.crswap')).toBe(true);
    expect(control.exists('b.crswap')).toBe(false);
  });

  it('recognizes swap file names', () => {
    expect(isSwapFileName('a.csv.crswap')).toBe(true);
    expect(isSwapFileName('a.csv')).toBe(false);
  });
});
