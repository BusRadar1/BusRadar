import type { Vehicle } from './vehicle';

/** Name of the query parameter that carries the selection, for example `?lines=8,122`. */
export const LINES_PARAM = 'lines';

/**
 * Whether a line is a tram.
 *
 * The live ZTM API carries no route type, so the number is all there is to go on: Gdańsk numbers
 * its trams below 100 (today 2-12) and its buses from 100 up. Lines with a letter are buses - M32
 * is a metropolitan bus and T8 a tram-replacement bus, confirmed against the ZTM timetables.
 *
 * Worth replacing with the real `route_type` once the GTFS routes are imported (#60 brings in the
 * stops); until then a new tram numbered 100 or above would land among the buses.
 */
export function isTram(line: string): boolean {
  const number = lineNumber(line);
  return number !== null && number < 100;
}

/** The numeric value of a line name, or `null` for a name that is not a plain number. */
function lineNumber(line: string): number | null {
  return /^\d+$/.test(line) ? Number(line) : null;
}

/**
 * Orders line names as a passenger reads them: by number, so 9 comes before 122, and names with a
 * letter last, in alphabetical order.
 */
export function compareLines(a: string, b: string): number {
  const first = lineNumber(a);
  const second = lineNumber(b);

  if (first !== null && second !== null) {
    return first - second;
  }
  if (first === null && second === null) {
    return a.localeCompare(b, 'pl');
  }
  return first === null ? 1 : -1;
}

/** The lines of the given vehicles, each once, in reading order. */
export function linesOf(vehicles: readonly Vehicle[]): string[] {
  return [...new Set(vehicles.map((vehicle) => vehicle.line))].sort(compareLines);
}

export interface LineGroups {
  readonly trams: readonly string[];
  readonly buses: readonly string[];
}

/** Splits lines into the two groups the filter shows, each in reading order. */
export function groupLines(lines: readonly string[]): LineGroups {
  const sorted = [...lines].sort(compareLines);
  return {
    trams: sorted.filter(isTram),
    buses: sorted.filter((line) => !isTram(line)),
  };
}

/**
 * The vehicles that the map should show. An empty selection means no filter, so every vehicle
 * passes - that is what "clear" leaves behind.
 */
export function filterVehicles(
  vehicles: readonly Vehicle[],
  selected: readonly string[],
): readonly Vehicle[] {
  if (selected.length === 0) {
    return vehicles;
  }
  const wanted = new Set(selected);
  return vehicles.filter((vehicle) => wanted.has(vehicle.line));
}

/**
 * Reads the selection out of the query parameter. Anything the app did not write is tolerated: a
 * shared link may be edited by hand, so blanks are dropped and duplicates collapse.
 */
export function parseLines(value: string | null): string[] {
  if (!value) {
    return [];
  }
  const lines = value
    .split(',')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return [...new Set(lines)].sort(compareLines);
}

/** The value for the query parameter, or `null` when nothing is selected, which drops the param. */
export function formatLines(lines: readonly string[]): string | null {
  return lines.length === 0 ? null : [...lines].sort(compareLines).join(',');
}

/** Whether two selections hold the same lines. Both are kept sorted, so order is comparable. */
export function sameLines(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((line, index) => line === b[index]);
}
