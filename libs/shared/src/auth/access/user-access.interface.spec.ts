import { isAccessSnapshotCurrent } from './user-access.interface';

describe('isAccessSnapshotCurrent', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const fresh = '2026-12-17T11:59:00.000Z';
  const stale = '2026-12-17T11:00:00.000Z';

  it('accepts a version 0 snapshot without an epoch key', () => {
    expect(isAccessSnapshotCurrent({ version: 0, updatedAt: fresh }, null, now)).toBe(true);
  });

  it('accepts a version 0 snapshot when the persisted epoch is 0', () => {
    expect(isAccessSnapshotCurrent({ version: 0, updatedAt: fresh }, '0', now)).toBe(true);
  });

  it('rejects a version 0 snapshot when the persisted epoch is newer', () => {
    expect(isAccessSnapshotCurrent({ version: 0, updatedAt: fresh }, '1', now)).toBe(false);
  });

  it('rejects a versioned snapshot when the epoch key is missing', () => {
    expect(isAccessSnapshotCurrent({ version: 3, updatedAt: fresh }, null, now)).toBe(false);
  });

  it('accepts an unversioned legacy snapshot only while fresh', () => {
    expect(isAccessSnapshotCurrent({ updatedAt: fresh }, null, now)).toBe(true);
    expect(isAccessSnapshotCurrent({ updatedAt: stale }, null, now)).toBe(false);
  });

  it('rejects an unversioned legacy snapshot against an explicit epoch', () => {
    expect(isAccessSnapshotCurrent({ updatedAt: fresh }, '0', now)).toBe(false);
  });

  it('rejects malformed epoch values', () => {
    expect(isAccessSnapshotCurrent({ version: 0, updatedAt: fresh }, 'not-a-number', now)).toBe(
      false,
    );
    expect(isAccessSnapshotCurrent({ version: 0, updatedAt: fresh }, '-1', now)).toBe(false);
  });
});
