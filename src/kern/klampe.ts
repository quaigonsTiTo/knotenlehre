// Klampe von oben gesehen: Hörner links und rechts auf der x-Achse, Fuß in der Mitte, Last rechts unten.
import type { Urteil } from './bewertung';
import { kreuzungen, type Kreuzung, type Kurve } from './kurve';

/** Halbe Länge der Klampe und halbe Breite des Fußes */
export const HORN = 3.4;
export const FUSS = 0.9;

/** Stellen, an denen das Tau die Klampe quert. Über dem Fuß geht das nur oben. */
function querungen(p: Kurve, liegtOben?: (i: number, j: number) => boolean): Kreuzung[] {
  const aus: Kreuzung[] = [];
  for (let j = 0; j < p.length - 1; j++) {
    const [a, b] = [p[j], p[j + 1]];
    if (a[1] <= 0 === b[1] <= 0) continue;
    const u = a[1] / (a[1] - b[1]);
    const x = a[0] + (b[0] - a[0]) * u;
    if (Math.abs(x) > HORN) continue;
    const oben = Math.abs(x) < FUSS || (liegtOben ? liegtOben(-1, j) : a[2] + (b[2] - a[2]) * u > 0);
    aus.push({
      i: -1,
      j,
      s: -1,
      e: j + u,
      x,
      y: 0,
      sinn: b[1] > a[1] ? 1 : -1,
      cos: (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]),
      oben,
      horn: true,
    });
  }
  return aus;
}

/** Bereich des Fußes. Dort bleibt das Bild frei: keine Schilder und keine Farbe am Tau, nur an den Hörnern. */
export const imFuss = (x: number, y: number) => Math.abs(x) < FUSS && Math.abs(y) < FUSS;

/** Über dem Fuß kann das Tau nur oben laufen. Dort gibt es nichts zu entscheiden. */
export const ueberDemFuss = (c: Kreuzung) => !!c.horn && Math.abs(c.x) < FUSS;

/** Kreuzungen des Taus mit sich selbst und mit dem Bauteil, in der Reihenfolge des Legens */
export const alleKreuzungen = (p: Kurve, bauteil?: 'klampe', liegtOben?: (i: number, j: number) => boolean) =>
  bauteil ? [...kreuzungen(p, liegtOben), ...querungen(p, liegtOben)].sort((a, b) => a.e - b.e) : kreuzungen(p, liegtOben);

export const KLAMPENTEXT = {
  offen: 'Die Klampe ist noch nicht fertig belegt.',
  nah: 'Die Leine läuft zuerst um das nähere Horn. Beginne am Horn, das weiter von der Last entfernt ist.',
  horn: 'Führe die Leine zuerst unter dem hinteren Horn durch.',
  rund: 'Führe die Leine in gleicher Richtung weiter unter das andere Horn.',
  acht: 'Ab hier stimmt die Acht nicht. Führe die Leine schräg über die Mitte, dann unter das gegenüberliegende Horn.',
  darunter: 'Hier läuft die Leine unter einem früheren Törn durch. Das gehört nur zum Kopfschlag.',
  wenig: 'Es fehlen Kreuzungen. Lege mindestens zwei, bevor der Kopfschlag kommt.',
  kopf: 'Der Kopfschlag fehlt. Das lose Ende muss unter der letzten Schräge durchlaufen.',
} as const;

/**
 * Prüft die Reihenfolge der Hörner und den Kopfschlag. Liegt das lose Ende zusätzlich unter früheren Törns,
 * gilt das als richtig, bis der Kapitän etwas anderes festlegt.
 */
export function pruefeKlampe(alle: Kreuzung[], gespiegelt = false): Urteil {
  const nein = (text: keyof typeof KLAMPENTEXT, ...c: (Kreuzung | undefined)[]): Urteil => ({
    art: 'hinweis',
    text: KLAMPENTEXT[text],
    stellen: c.filter((x) => !!x).map((x) => alle.indexOf(x)),
  });

  // Folge der Querungen. Hin und zurück an gleicher Stelle hebt sich auf
  type Querung = { wo: 'oben' | 'hinten' | 'vorn'; auf: boolean; x: number; c: Kreuzung };
  const weg: Querung[] = [];
  for (const c of alle) {
    if (!c.horn) continue;
    const x = gespiegelt ? -c.x : c.x;
    // Das hintere Horn ist von der Last weiter entfernt
    const wo = c.oben ? 'oben' : x < 0 ? 'hinten' : 'vorn';
    const auf = c.sinn > 0;
    const letzte = weg.at(-1);
    if (letzte?.wo === wo && letzte.auf !== auf) weg.pop();
    else weg.push({ wo, auf, x, c });
  }

  const [erste, zweite] = weg;
  if (!erste) return nein('offen');
  if (erste.wo === 'vorn') return nein('nah', erste.c);
  if (erste.wo !== 'hinten' || !erste.auf) return nein('horn', erste.c);
  if (!zweite) return nein('offen');
  if (zweite.wo !== 'vorn' || zweite.auf) return nein('rund', zweite.c);
  // Danach abwechselnd schräg über die Mitte und unter das gegenüberliegende Horn
  for (let i = 2; i < weg.length; i++) {
    const soll = i % 2 === 0 ? 'oben' : i % 4 === 3 ? 'hinten' : 'vorn';
    const q = weg[i];
    if (q.wo !== soll || q.auf !== (i % 2 === 0) || (soll === 'oben' && Math.abs(q.x) > 2)) return nein('acht', q.c);
  }
  if (weg.at(-1)!.wo !== 'oben') return nein('offen');

  // Das letzte Stück ist das lose Ende des Kopfschlags. Es liegt unter der vorletzten Schräge, sonst liegt Späteres oben.
  const abschnitt = (stelle: number) => weg.filter((q) => q.c.e < stelle).length;
  const letzter = weg.length - 1;
  const schraegen = weg.filter((q) => q.wo === 'oben').length;
  let darunter = 0;
  let darueber: Kreuzung | undefined;
  for (const c of alle) {
    if (c.horn) continue;
    const a = abschnitt(c.s);
    const b = abschnitt(c.e);
    if (a === b) continue;
    if ((a === letzter - 2 || a === letzter - 1) && b >= letzter) {
      if (c.oben) darueber ??= c;
      else darunter++;
    } else if (!c.oben && b < letzter) return nein('darunter', c);
  }
  if (!darunter && schraegen < 3) return nein('wenig');
  if (darueber || darunter % 2 === 0) return nein('kopf', darueber);
  return schraegen < 4 ? nein('wenig') : { art: 'richtig', spiegelbild: false };
}
