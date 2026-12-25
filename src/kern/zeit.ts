// Der Lernplan rechnet in ganzen Kalendertagen, damit Uhrzeit und Sommerzeit keine Rolle spielen.

const TAG = 86_400_000;

/** Laufende Nummer des Kalendertags in der Zeitzone des Geräts */
export const tagVon = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / TAG);

/** Liest „2027-05-29“. Gibt null zurück, wenn es kein gültiges Datum ist. */
export function tagAus(text: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '');
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(ms).toISOString().slice(0, 10) === text ? ms / TAG : null;
}

export function tagText(tag: number, heute?: number): string {
  if (tag === heute) return 'heute';
  if (heute !== undefined && tag === heute + 1) return 'morgen';
  const jahr = heute !== undefined && new Date(heute * TAG).getUTCFullYear() !== new Date(tag * TAG).getUTCFullYear();
  return new Intl.DateTimeFormat('de-DE', {
    day: 'numeric',
    month: 'long',
    year: jahr ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
    .format(tag * TAG)
    .replace(/ /g, '\u00a0');
}
