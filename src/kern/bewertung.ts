// Bewertet einen gelegten Knoten nach seiner Struktur: wo sich das Tau kreuzt und was oben liegt.
import { gespiegelt, kreuzungen, type Kreuzung, type Kurve } from './kurve';

/** Ab dieser Zahl von Kreuzungen dauert die Rechnung zu lange (sie verdoppelt sich mit jeder). */
export const MAX_KREUZUNGEN = 15;

/**
 * Zustandssumme nach Turaev für offene Diagramme. Das Ergebnis bleibt gleich, solange man das Tau nur
 * verschiebt, ohne einen Abschnitt über oder unter das lose Ende zu heben. Das feste Ende liegt außen.
 */
export function struktur(p: Kurve, kr: Kreuzung[]): string | null {
  const n = kr.length;
  if (n > MAX_KREUZUNGEN) return null;

  // Reihenfolge, in der die Kurve ihre Kreuzungen durchläuft
  const folge: [stelle: number, kreuzung: number, durchgang: 0 | 1][] = [];
  kr.forEach((c, k) => folge.push([c.s, k, 0], [c.e, k, 1]));
  folge.sort((a, b) => a[0] - b[0]);
  const platz: [number, number][] = kr.map(() => [0, 0]);
  folge.forEach(([, k, d], m) => (platz[k][d] = m));

  // Hilfsstrahl vom losen Ende nach unten hinaus, mit Vorzeichen gezählte Schnitte je Bogen
  const ende = p[p.length - 1];
  const strahl: number[] = Array(2 * n + 1).fill(0);
  for (let i = 0; i < p.length - 2; i++) {
    const a = p[i];
    const b = p[i + 1];
    if (a[0] <= ende[0] === b[0] <= ende[0]) continue;
    const f = (ende[0] - a[0]) / (b[0] - a[0]);
    if (a[1] + (b[1] - a[1]) * f < ende[1]) {
      let m = 0;
      while (m < 2 * n && folge[m][0] < i + f) m++;
      strahl[m] += b[0] > a[0] ? 1 : -1;
    }
  }
  const strahlSumme = strahl.reduce((a, b) => a + b, 0);

  // Bogen m beginnt bei 2m und endet bei 2m + 1. Jede Kreuzung lässt sich auf zwei Arten auflösen.
  let windung = 0;
  const aufloesung = kr.map((c, k) => {
    const [a, b] = platz[k];
    const vorzeichen = c.sinn * (c.oben ? -1 : 1);
    windung += vorzeichen;
    const [ein1, aus1, ein2, aus2] = [2 * a + 1, 2 * a + 2, 2 * b + 1, 2 * b + 2];
    const mitRichtung = [
      [ein1, aus2],
      [ein2, aus1],
    ];
    const gegenRichtung = [
      [ein1, ein2],
      [aus1, aus2],
    ];
    return vorzeichen > 0 ? [mitRichtung, gegenRichtung] : [gegenRichtung, mitRichtung];
  });

  const summe = new Map<string, number>();
  const verbunden = new Int32Array(4 * n + 2);
  const besucht = new Uint8Array(2 * n + 1);
  for (let zustand = 0; zustand < 1 << n; zustand++) {
    let grad = 0;
    for (let k = 0; k < n; k++) {
      const wahl = (zustand >> k) & 1;
      grad += wahl ? -1 : 1;
      for (const [u, v] of aufloesung[k][wahl]) {
        verbunden[u] = v;
        verbunden[v] = u;
      }
    }
    besucht.fill(0);
    let schnitte = 0;
    for (let ort = 0; ; ) {
      const m = ort >> 1;
      besucht[m] = 1;
      schnitte += ort & 1 ? -strahl[m] : strahl[m];
      const hinaus = ort ^ 1;
      if (hinaus === 4 * n + 1) break;
      ort = verbunden[hinaus];
    }
    let ringe = 0;
    for (let m = 0; m <= 2 * n; m++) {
      if (besucht[m]) continue;
      ringe++;
      let q = 2 * m;
      do {
        besucht[q >> 1] = 1;
        q = verbunden[q ^ 1];
      } while (!besucht[q >> 1]);
    }
    let faktor = ringe & 1 ? -1 : 1;
    for (let r = 0; r <= ringe; r++) {
      const glied = `${grad + 2 * ringe - 4 * r - 3 * windung},${schnitte - strahlSumme}`;
      summe.set(glied, (summe.get(glied) ?? 0) + faktor * (windung & 1 ? -1 : 1));
      faktor = (faktor * (ringe - r)) / (r + 1);
    }
  }
  return [...summe]
    .filter(([, wert]) => wert)
    .map(([glied, wert]) => `${wert}:${glied}`)
    .sort()
    .join(' ');
}

export type Urteil =
  | { art: 'richtig'; spiegelbild: boolean }
  /** Der Weg stimmt, aber an diesen Kreuzungen sind oben und unten vertauscht */
  | { art: 'vertauscht'; stellen: number[] }
  /** Entspricht einer bekannten Fehlerfassung */
  | { art: 'fehler'; name: string }
  | { art: 'unfertig'; anzahl: number }
  | { art: 'zuviel' }
  | { art: 'falsch' }
  /** Benannter Fehler mit eigener Rückmeldung, dazu die Stellen im Bild */
  | { art: 'hinweis'; text: string; stellen: number[] };

export interface Vorlage {
  kurve: Kurve;
  fehler: { name: string; kurve: Kurve }[];
}

const von = (p: Kurve) => struktur(p, kreuzungen(p));

function* auswahl(n: number, anzahl: number, ab = 0): Generator<number[]> {
  if (!anzahl) {
    yield [];
    return;
  }
  for (let i = ab; i <= n - anzahl; i++) for (const rest of auswahl(n, anzahl - 1, i + 1)) yield [i, ...rest];
}

/** Baut die Prüfung für einen Knoten aus einer Leine. */
export function pruefer(vorlage: Vorlage) {
  const { kurve } = vorlage;
  const kreuzungszahl = kreuzungen(kurve).length;
  // Von hinten betrachtet bleibt es derselbe Knoten, seitenverkehrt entsteht das Spiegelbild
  const richtig = new Set([von(kurve), von(gespiegelt(kurve, -1, -1))]);
  const spiegel = new Set([von(gespiegelt(kurve, -1, 1)), von(gespiegelt(kurve, 1, -1))]);
  const bekannt = new Map<string | null, string>();
  for (const f of vorlage.fehler)
    for (const x of [1, -1] as const) for (const z of [1, -1] as const) bekannt.set(von(gespiegelt(f.kurve, x, z)), f.name);

  const passt = (p: Kurve, kr: Kreuzung[]) => {
    const s = struktur(p, kr);
    return richtig.has(s) || spiegel.has(s);
  };

  return (p: Kurve, kr: Kreuzung[]): Urteil => {
    const s = struktur(p, kr);
    if (s === null) return { art: 'zuviel' };
    if (richtig.has(s)) return { art: 'richtig', spiegelbild: false };
    if (spiegel.has(s)) return { art: 'richtig', spiegelbild: true };
    const n = kr.length;
    const name = bekannt.get(s);
    if (name) return { art: 'fehler', name };
    if (n < kreuzungszahl - 1) return { art: 'unfertig', anzahl: n };
    // Reicht es, eine bis drei Kreuzungen zu tauschen? Bei vielen Kreuzungen wird die Suche zu teuer
    const grenze = n > 11 ? 0 : n > 9 ? 1 : 3;
    for (let anzahl = 1; anzahl <= grenze; anzahl++)
      for (const stellen of auswahl(n, anzahl)) {
        const getauscht = kr.map((c, k) => (stellen.includes(k) ? { ...c, oben: !c.oben } : c));
        if (passt(p, getauscht)) return { art: 'vertauscht', stellen };
      }
    return { art: 'falsch' };
  };
}
