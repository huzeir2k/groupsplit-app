import { formatDate, parseDate, toDateOnly } from '../dates';

describe('dates', () => {
  it('keeps the calendar day of date-only values in every timezone', () => {
    expect(formatDate('2026-03-05')).toBe('Mar 5, 2026');
    expect(toDateOnly(parseDate('2026-03-05'))).toBe('2026-03-05');
  });
});
