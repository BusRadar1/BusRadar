import { formatDelay, formatUpdatedAgo } from './vehicle-format';

const NOW = Date.parse('2026-11-30T12:00:00Z');

function readSecondsAgo(seconds: number): string {
  return new Date(NOW - seconds * 1000).toISOString();
}

describe('formatDelay', () => {
  it.each([
    [240, '+4 min'],
    [35, '+1 min'],
    [29, 'punktualnie'],
    [0, 'punktualnie'],
    [-29, 'punktualnie'],
    [-120, '-2 min'],
    [3827, '+64 min'],
  ])('should show a delay of %i s as "%s"', (delay, expected) => {
    expect(formatDelay(delay)).toBe(expected);
  });

  it('should not break on a delay that is not a number', () => {
    expect(formatDelay(Number.NaN)).toBe('brak danych');
  });
});

describe('formatUpdatedAgo', () => {
  it.each([
    [0, 'zaktualizowano 0 s temu'],
    [12, 'zaktualizowano 12 s temu'],
    [59, 'zaktualizowano 59 s temu'],
    [60, 'zaktualizowano 1 min temu'],
    [150, 'zaktualizowano 2 min temu'],
  ])('should show a position read %i s ago as "%s"', (seconds, expected) => {
    expect(formatUpdatedAgo(readSecondsAgo(seconds), NOW)).toBe(expected);
  });

  it('should show a position from the future as just read', () => {
    expect(formatUpdatedAgo(readSecondsAgo(-30), NOW)).toBe('zaktualizowano 0 s temu');
  });

  it('should not break on an unreadable readAt', () => {
    expect(formatUpdatedAgo('not a date', NOW)).toBe('czas aktualizacji nieznany');
  });
});
