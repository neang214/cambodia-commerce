import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOpenAt, likePattern } from '../../src/lib/geo';
import { normalizePhone, pageResult, phnomPenhDay, phoneSchema, slugify } from '../../src/lib/http';

// 2026-11-30 is a Monday (ISO day 1). Times are given in UTC; Phnom Penh is UTC+7.
const at = (localIso: string) => new Date(new Date(`${localIso}Z`).getTime() - 7 * 3600_000);
const monday9to17 = [{ dayOfWeek: 1, openMinute: 9 * 60, closeMinute: 17 * 60 }];

test('isOpenAt uses Phnom Penh local time', () => {
  assert.equal(isOpenAt(monday9to17, [], at('2026-11-30T08:59:00')), false);
  assert.equal(isOpenAt(monday9to17, [], at('2026-11-30T09:00:00')), true);
  assert.equal(isOpenAt(monday9to17, [], at('2026-11-30T17:00:00')), false);
  assert.equal(isOpenAt(monday9to17, [], at('2026-12-01T10:00:00')), false); // Tuesday
});

test('isOpenAt handles shifts that run past midnight', () => {
  const night = [{ dayOfWeek: 1, openMinute: 20 * 60, closeMinute: 2 * 60 }];
  assert.equal(isOpenAt(night, [], at('2026-11-30T23:00:00')), true);
  assert.equal(isOpenAt(night, [], at('2026-12-01T01:30:00')), true);
  assert.equal(isOpenAt(night, [], at('2026-12-01T02:00:00')), false);
});

test('isOpenAt respects special closures and special hours', () => {
  const closed = [{ date: new Date('2026-11-30T00:00:00Z'), isClosed: true, openMinute: null, closeMinute: null }];
  assert.equal(isOpenAt(monday9to17, closed, at('2026-11-30T10:00:00')), false);
  const short = [{ date: new Date('2026-11-30T00:00:00Z'), isClosed: false, openMinute: 9 * 60, closeMinute: 12 * 60 }];
  assert.equal(isOpenAt(monday9to17, short, at('2026-11-30T13:00:00')), false);
});

test('likePattern escapes SQL wildcards', () => {
  assert.equal(likePattern('50%_off\\'), '%50\\%\\_off\\\\%');
});

test('normalizePhone turns local Cambodian numbers into E.164', () => {
  assert.equal(normalizePhone('012 345 678'), '+85512345678');
  assert.equal(normalizePhone('855-12-345-678'), '+85512345678');
  assert.equal(normalizePhone('00855 12 345678'), '+85512345678');
  assert.equal(normalizePhone('+855 012 345 678'), '+85512345678');
  assert.equal(phoneSchema.safeParse('hello').success, false);
});

test('slugify keeps Latin and Khmer letters', () => {
  assert.equal(slugify('  Coca-Cola 330ml!! '), 'coca-cola-330ml');
  assert.equal(slugify('ទឹកដោះគោ'), 'ទឹកដោះគោ');
  assert.equal(slugify('***'), 'item');
});

test('pageResult returns a cursor only when there are more rows', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(pageResult(rows, 2), { data: rows.slice(0, 2), nextCursor: 'b' });
  assert.deepEqual(pageResult(rows, 3), { data: rows, nextCursor: null });
});

test('phnomPenhDay rolls over at 17:00 UTC', () => {
  assert.equal(phnomPenhDay(new Date('2026-11-30T16:59:00Z')), '2026-11-30');
  assert.equal(phnomPenhDay(new Date('2026-11-30T17:00:00Z')), '2026-12-01');
});
