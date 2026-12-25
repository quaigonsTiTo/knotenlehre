// Gespeichert wird nur, was geübt wurde. Alle Stände berechnet die App daraus, damit geänderte Regeln rückwirkend gelten.
import { tagVon } from './zeit';

export type Uebung = 'vorfuehrung' | 'mitmachen' | 'gefuehrt' | 'legen' | 'probe';
const UEBUNGEN: readonly string[] = ['vorfuehrung', 'mitmachen', 'gefuehrt', 'legen', 'probe'];

export interface Ereignis {
  /** Zeitpunkt als ISO-Text */
  zeit: string;
  knoten: string;
  uebung: Uebung;
  gelungen: boolean;
  /** Fassung des Knotens, nach der geübt wurde */
  fassung: number;
  /** Mitmachen: 1 volle Hilfe, 2 halbe Hilfe, 3 ohne Hilfe */
  runde?: 1 | 2 | 3;
  /** Legen: nächsten Schritt eingeblendet */
  hilfe?: boolean;
  /** Legen: Knoten zur Aufgabe im ersten Anlauf richtig gewählt */
  wahl?: boolean;
}

export type Status = 'Neu' | 'In Übung' | 'Geschafft' | 'Sitzt';

export const PROBEN = 3;
const MINDESTABSTAND = 7;
/** Tage bis zur nächsten Probe, je nachdem, an wie vielen Tagen seit dem letzten Fehler eine Probe gelang */
const ABSTAENDE = [1, 3, 7, 14];

/** Lernstand eines Knotens. Die Prognose schreibt denselben Verlauf in die Zukunft fort. */
export interface Verlauf {
  vorfuehrungen: number;
  /** Höchste geschaffte Runde beim Mitmachen */
  runde: number;
  gefuehrt: boolean;
  /** Tag, an dem beides geschafft war: geführt gelegt und am Tau geknüpft. Ab dann stehen Proben an. */
  stufe2: number | null;
  /** Tage aller bestandenen Proben */
  bestanden: number[];
  /** Verschiedene Tage mit bestandener Probe seit dem letzten Fehler */
  serie: number[];
  /** Ergebnis der letzten Probe */
  letzteProbe: boolean | null;
  faellig: number | null;
  /** Das letzte Legen am Bildschirm ist misslungen */
  legenOffen: boolean;
  /** Bestandene Proben zählen nicht mehr, weil sich der Handgriff geändert hat */
  geaendert: boolean;
}

export const leererVerlauf = (): Verlauf => ({
  vorfuehrungen: 0,
  runde: 0,
  gefuehrt: false,
  stufe2: null,
  bestanden: [],
  serie: [],
  letzteProbe: null,
  faellig: null,
  legenOffen: false,
  geaendert: false,
});

export function stufe2Geschafft(v: Verlauf, tag: number) {
  if (v.stufe2 !== null) return;
  v.stufe2 = tag;
  if (v.faellig === null) v.faellig = tag + ABSTAENDE[0];
}

export function probeEintragen(v: Verlauf, tag: number, gelungen: boolean) {
  v.letzteProbe = gelungen;
  if (!gelungen) {
    v.serie = [];
    v.faellig = tag + ABSTAENDE[0];
    return;
  }
  // Wer die Probe am Tau besteht, braucht die Stufen davor nicht mehr nachzuholen
  if (v.stufe2 === null) v.stufe2 = tag;
  v.bestanden.push(tag);
  if (!v.serie.includes(tag)) v.serie.push(tag);
  v.faellig = tag + ABSTAENDE[Math.min(v.serie.length, ABSTAENDE.length - 1)];
}

export function verlaufAus(ereignisse: Ereignis[], knoten: string, fassung: number): Verlauf {
  const v = leererVerlauf();
  for (const e of ereignisse) {
    if (e.knoten !== knoten) continue;
    const tag = tagVon(new Date(e.zeit));
    if (e.uebung === 'vorfuehrung') v.vorfuehrungen++;
    else if (e.uebung === 'mitmachen' && e.gelungen) v.runde = Math.max(v.runde, e.runde ?? 1);
    else if (e.uebung === 'gefuehrt' && e.gelungen) v.gefuehrt = true;
    else if (e.uebung === 'legen') v.legenOffen = !e.gelungen;
    else if (e.uebung === 'probe') {
      if (e.fassung < fassung) {
        // Nach einem geänderten Handgriff bleiben die Stufen davor geschafft, die Proben beginnen neu
        if (e.gelungen) {
          v.geaendert = true;
          v.stufe2 ??= tag;
          v.faellig = tag;
        }
      } else {
        v.geaendert = false;
        probeEintragen(v, tag, e.gelungen);
      }
    }
    // Einmal geführt gelegt, dazu ein Durchgang am Tau ohne Bewegtbild
    if (v.runde >= 2 && v.gefuehrt) stufe2Geschafft(v, tag);
  }
  return v;
}

export function status(v: Verlauf): Status {
  if (v.stufe2 === null) return v.gefuehrt || v.runde ? 'In Übung' : 'Neu';
  if (!v.letzteProbe || v.bestanden.length < PROBEN) return 'In Übung';
  const tage = new Set(v.bestanden);
  const spanne = Math.max(...tage) - Math.min(...tage);
  return tage.size >= PROBEN && spanne >= MINDESTABSTAND ? 'Sitzt' : 'Geschafft';
}

// ---------- Sicherungsdatei ----------

const KENNUNG = 'knotenlehre-lernstand';

export const alsSicherung = (ereignisse: Ereignis[]) =>
  JSON.stringify({ art: KENNUNG, version: 1, ereignisse }, null, 1);

const gueltig = (e: unknown): e is Ereignis => {
  if (typeof e !== 'object' || e === null) return false;
  const x = e as Record<string, unknown>;
  return (
    typeof x.zeit === 'string' &&
    !Number.isNaN(Date.parse(x.zeit)) &&
    typeof x.knoten === 'string' &&
    typeof x.uebung === 'string' &&
    UEBUNGEN.includes(x.uebung) &&
    typeof x.gelungen === 'boolean' &&
    typeof x.fassung === 'number'
  );
};

/** Liest eine Sicherung. Gibt null zurück, wenn es keine ist oder ein Eintrag beschädigt ist. */
export function ausSicherung(text: string): Ereignis[] | null {
  try {
    const d = JSON.parse(text) as { art?: unknown; ereignisse?: unknown };
    if (d?.art !== KENNUNG || !Array.isArray(d.ereignisse) || !d.ereignisse.every(gueltig)) return null;
    return d.ereignisse;
  } catch {
    return null;
  }
}

/** Führt zwei Stände zusammen. Gleiche Übungen zählen nur einmal. */
export function zusammengefuehrt(a: Ereignis[], b: Ereignis[]): Ereignis[] {
  const alle = new Map([...a, ...b].map((e) => [`${Date.parse(e.zeit)} ${e.knoten} ${e.uebung}`, e]));
  return [...alle.values()].sort((x, y) => Date.parse(x.zeit) - Date.parse(y.zeit));
}
