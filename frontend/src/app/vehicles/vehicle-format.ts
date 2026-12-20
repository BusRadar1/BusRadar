/** The delay rounded to whole minutes: `+4 min`, `-2 min`, or `punktualnie` below half a minute. */
export function formatDelay(delaySeconds: number): string {
  if (!Number.isFinite(delaySeconds)) {
    return 'brak danych';
  }
  const minutes = Math.round(delaySeconds / 60);
  if (minutes === 0) {
    return 'punktualnie';
  }
  return minutes > 0 ? `+${minutes} min` : `${minutes} min`;
}

/**
 * How long ago the position was read: `zaktualizowano 12 s temu`, from a minute on
 * `zaktualizowano 3 min temu`.
 */
export function formatUpdatedAgo(readAt: string, now: number): string {
  const ageMs = now - Date.parse(readAt);
  if (Number.isNaN(ageMs)) {
    return 'czas aktualizacji nieznany';
  }
  // A position from the future (clocks out of step) is shown as just read.
  const seconds = Math.max(0, Math.round(ageMs / 1000));
  if (seconds < 60) {
    return `zaktualizowano ${seconds} s temu`;
  }
  return `zaktualizowano ${Math.floor(seconds / 60)} min temu`;
}
