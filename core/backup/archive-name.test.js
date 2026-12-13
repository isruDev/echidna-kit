import { describe, it, expect } from 'vitest';
import { backupArchiveName, isBackupArchiveName, isIntervalDue } from './archive-name.js';

describe('archive names', () => {
  it('stamps names in UTC so they sort by time', () => {
    expect(backupArchiveName('ednahub', new Date('2026-12-10T15:05:12.900Z'))).toBe('ednahub_20261210T150512Z.zip');
    expect(isBackupArchiveName('ednahub', 'ednahub_20261210T150512Z.zip')).toBe(true);
    expect(isBackupArchiveName('ednahub', 'other_20261210T150512Z.zip')).toBe(false);
    expect(isBackupArchiveName('ednahub', 'ednahub_20261210T150512Z.zip.crswap')).toBe(false);
  });

  it('tells when an interval policy is due', () => {
    const now = new Date('2026-12-31T00:00:00Z');
    expect(isIntervalDue(null, now, 30)).toBe(true);
    expect(isIntervalDue('2026-12-01T00:00:00Z', now, 30)).toBe(true);
    expect(isIntervalDue('2026-12-01T00:00:01Z', now, 30)).toBe(false);
  });
});
