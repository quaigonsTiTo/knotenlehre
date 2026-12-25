// Was ist als Nächstes dran, und wann sitzen die Knoten voraussichtlich?
import {
  probeEintragen,
  status,
  stufe2Geschafft,
  type Ereignis,
  type Uebung,
  type Verlauf,
} from './lernstand';
import { tagVon } from './zeit';

export interface Eintrag {
  id: string;
  verlauf: Verlauf;
}

export interface Aufgabe {
  id: string;
  uebung: Exclude<Uebung, 'legen'>;
}

/** Nächste Übung für einen Knoten: ansehen, am Bildschirm legen, am Tau knüpfen, Proben. null, wenn heute nichts ansteht. */
export function naechsteUebung(v: Verlauf, heute: number): Aufgabe['uebung'] | null {
  if (v.stufe2 !== null) return v.faellig !== null && v.faellig <= heute ? 'probe' : null;
  if (!v.vorfuehrungen && !v.runde && !v.gefuehrt) return 'vorfuehrung';
  return v.gefuehrt ? 'mitmachen' : 'gefuehrt';
}

/** Zuerst fällige Proben, die am längsten überfällige vorn. Danach neue Knoten in der empfohlenen Reihenfolge. */
export function anstehend(eintraege: Eintrag[], heute: number): Aufgabe[] {
  const alle = eintraege.flatMap(({ id, verlauf }) => {
    const uebung = naechsteUebung(verlauf, heute);
    return uebung ? [{ id, uebung, faellig: uebung === 'probe' ? verlauf.faellig! : Infinity }] : [];
  });
  return alle.sort((a, b) => (a.faellig === b.faellig ? 0 : a.faellig - b.faellig)).map(({ id, uebung }) => ({ id, uebung }));
}

/** Lost einen Knoten fürs freie Üben am Bildschirm. Dafür genügt es, ihn einmal geführt gelegt zu haben. Fällige und fehlerhafte kommen häufiger dran. */
export function losen(eintraege: Eintrag[], heute: number, zufall = Math.random): string | null {
  const topf = eintraege
    .filter(({ verlauf }) => verlauf.gefuehrt || verlauf.stufe2 !== null)
    .map(({ id, verlauf: v }) => ({
      id,
      gewicht: (v.faellig !== null && v.faellig <= heute ? 3 : 1) * (v.legenOffen || v.letzteProbe === false ? 2 : 1),
    }));
  let rest = zufall() * topf.reduce((a, b) => a + b.gewicht, 0);
  for (const k of topf) if ((rest -= k.gewicht) < 0) return k.id;
  return topf.at(-1)?.id ?? null;
}

// ---------- Prognose ----------

export type Prognose =
  /** Noch keine Woche geübt */
  | { art: 'frueh' }
  /** Zwei Wochen nicht geübt */
  | { art: 'pause' }
  /** Zuletzt nur am Bildschirm geübt. Ob ein Knoten sitzt, zeigt erst das Tau. */
  | { art: 'ohneTau' }
  | { art: 'fertig' }
  | {
      art: 'termin';
      /** null: im betrachteten Zeitraum nicht erreicht */
      tag: number | null;
      /** Zusätzliche Übungen pro Woche, damit es bis zum Törn reicht. null: reicht rechnerisch nicht mehr */
      fehlen?: number | null;
    };

const FENSTER = 14;
const HORIZONT = 240;
const DURCHLAEUFE = 101;

interface Tempo {
  /** Übungstage je Kalendertag */
  tage: number;
  /** Durchgänge je Übungstag */
  durchgaenge: number;
  fehlerquote: number;
}

/** Zufallszahlen mit festem Startwert, damit dieselbe Vorgeschichte dieselbe Prognose ergibt */
const wuerfel = (saat: number) => () => {
  saat = (saat + 0x6d2b79f5) | 0;
  let t = Math.imul(saat ^ (saat >>> 15), 1 | saat);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Spielt den Lernplan Tag für Tag nach vorn und gibt den Tag zurück, an dem alle Knoten sitzen (mittlerer Wert). */
function hochrechnen(eintraege: Eintrag[], heute: number, tempo: Tempo): number | null {
  const tage: number[] = [];
  for (let lauf = 0; lauf < DURCHLAEUFE; lauf++) {
    const zufall = wuerfel(lauf + 1);
    const v = eintraege.map(({ id, verlauf }) => ({ id, verlauf: structuredClone(verlauf) }));
    let tag = heute + 1;
    for (; tag <= heute + HORIZONT; tag++) {
      if (zufall() >= tempo.tage) continue;
      const anzahl = Math.floor(tempo.durchgaenge) + (zufall() < tempo.durchgaenge % 1 ? 1 : 0);
      for (let n = 0; n < anzahl; n++) {
        const naechste = anstehend(v, tag)[0];
        if (!naechste) break;
        const ziel = v.find((k) => k.id === naechste.id)!.verlauf;
        if (naechste.uebung === 'probe') probeEintragen(ziel, tag, zufall() >= tempo.fehlerquote);
        else stufe2Geschafft(ziel, tag);
      }
      if (v.every((k) => status(k.verlauf) === 'Sitzt')) break;
    }
    tage.push(tag);
  }
  const mitte = tage.sort((a, b) => a - b)[DURCHLAEUFE >> 1];
  return mitte > heute + HORIZONT ? null : mitte;
}

export function prognose(eintraege: Eintrag[], ereignisse: Ereignis[], heute: number, toern: number | null): Prognose {
  if (eintraege.every((k) => status(k.verlauf) === 'Sitzt')) return { art: 'fertig' };
  const geuebt = ereignisse.map((e) => ({ ...e, tag: tagVon(new Date(e.zeit)) }));
  if (!geuebt.length) return { art: 'frueh' };
  if (heute - Math.max(...geuebt.map((e) => e.tag)) >= FENSTER) return { art: 'pause' };
  const erster = Math.min(...geuebt.map((e) => e.tag));
  if (heute - erster < 7) return { art: 'frueh' };

  const fenster = Math.min(FENSTER, heute - erster + 1);
  const zuletzt = geuebt.filter((e) => e.tag > heute - fenster);
  const uebungstage = new Set(zuletzt.map((e) => e.tag)).size;
  if (!zuletzt.some((e) => e.uebung === 'probe' || e.uebung === 'mitmachen')) return { art: 'ohneTau' };
  const proben = zuletzt.filter((e) => e.uebung === 'probe');
  const durchgaenge = proben.length + zuletzt.filter((e) => e.uebung === 'gefuehrt').length;
  const tempo: Tempo = {
    tage: uebungstage / fenster,
    durchgaenge: Math.max(1, durchgaenge / uebungstage),
    // Bei wenigen Proben zieht die Schätzung zu 20 Prozent Fehlversuchen
    fehlerquote: (proben.filter((e) => !e.gelungen).length + 1) / (proben.length + 5),
  };
  const tag = hochrechnen(eintraege, heute, tempo);
  if (toern === null || (tag !== null && tag <= toern)) return { art: 'termin', tag };
  for (let mehr = 1; tempo.tage + (mehr - 1) / 7 < 1; mehr++) {
    const versuch = hochrechnen(eintraege, heute, { ...tempo, tage: Math.min(1, tempo.tage + mehr / 7) });
    if (versuch !== null && versuch <= toern) return { art: 'termin', tag, fehlen: mehr };
  }
  return { art: 'termin', tag, fehlen: null };
}

