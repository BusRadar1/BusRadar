import {
  compareLines,
  filterVehicles,
  formatLines,
  groupLines,
  isTram,
  linesOf,
  parseLines,
  sameLines,
} from './line-filter';
import type { Vehicle } from './vehicle';

function vehicle(line: string, vehicleId: number): Vehicle {
  return {
    vehicleId,
    vehicleCode: String(2000 + vehicleId),
    line,
    headsign: 'Brama Wyżynna',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 20,
    delaySeconds: 35,
    readAt: '2026-11-08T17:16:32Z',
  };
}

// Lines taken from a real response: trams, ordinary buses, a night bus and two lettered lines.
const FLEET = [
  vehicle('122', 1),
  vehicle('8', 2),
  vehicle('M32', 3),
  vehicle('10', 4),
  vehicle('122', 5),
  vehicle('T8', 6),
  vehicle('2', 7),
];

describe('line filter', () => {
  describe('isTram', () => {
    it('should count lines below 100 as trams', () => {
      expect(['2', '8', '10', '12'].every(isTram)).toBe(true);
    });

    it('should count lines from 100 up and lettered lines as buses', () => {
      // T8 is a tram-replacement bus and M32 a metropolitan bus, not trams.
      expect(['100', '122', '911', 'M32', 'T8'].some(isTram)).toBe(false);
    });
  });

  describe('compareLines', () => {
    it('should order lines by number, not as text', () => {
      expect(['122', '9', '10', '2'].sort(compareLines)).toEqual(['2', '9', '10', '122']);
    });

    it('should put lettered lines after the numbered ones', () => {
      expect(['T8', '199', 'M32'].sort(compareLines)).toEqual(['199', 'M32', 'T8']);
    });
  });

  describe('linesOf', () => {
    it('should list each line of the fleet once, in reading order', () => {
      expect(linesOf(FLEET)).toEqual(['2', '8', '10', '122', 'M32', 'T8']);
    });
  });

  describe('groupLines', () => {
    it('should split the lines into trams and buses', () => {
      expect(groupLines(linesOf(FLEET))).toEqual({
        trams: ['2', '8', '10'],
        buses: ['122', 'M32', 'T8'],
      });
    });
  });

  describe('filterVehicles', () => {
    it('should keep only the vehicles of the selected lines', () => {
      const shown = filterVehicles(FLEET, ['122', '8']);

      expect(shown.map((v) => v.vehicleId)).toEqual([1, 2, 5]);
    });

    it('should show every vehicle when nothing is selected', () => {
      expect(filterVehicles(FLEET, [])).toBe(FLEET);
    });

    it('should show nothing when the selected line is not out', () => {
      expect(filterVehicles(FLEET, ['999'])).toEqual([]);
    });
  });

  describe('the query parameter', () => {
    it('should read a selection out of the parameter', () => {
      expect(parseLines('8,122')).toEqual(['8', '122']);
    });

    it('should read a hand-edited parameter without choking on it', () => {
      expect(parseLines(' 122 ,,8,8 ')).toEqual(['8', '122']);
    });

    it('should read a missing or empty parameter as no filter', () => {
      expect(parseLines(null)).toEqual([]);
      expect(parseLines('')).toEqual([]);
    });

    it('should write the lines in reading order', () => {
      expect(formatLines(['122', '8'])).toBe('8,122');
    });

    it('should write nothing for an empty selection, which drops the parameter', () => {
      expect(formatLines([])).toBeNull();
    });

    it('should survive a round trip through the URL', () => {
      const lines = ['8', '122', 'M32'];

      expect(parseLines(formatLines(lines))).toEqual(lines);
    });
  });

  describe('sameLines', () => {
    it('should compare the contents, not the arrays', () => {
      expect(sameLines(['8', '122'], ['8', '122'])).toBe(true);
      expect(sameLines(['8'], ['8', '122'])).toBe(false);
      expect(sameLines(['8'], ['122'])).toBe(false);
    });
  });
});
