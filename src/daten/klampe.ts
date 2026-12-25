// Entwurf: Klampe belegen. Noch nicht vom Kapitän freigegeben und deshalb nicht im Katalog der App eingetragen.
import { gleichmaessig, glatt, type Kurve, type Punkt } from '../kern/kurve';
import type { Knoten } from './typen';

const linie = (p: number[][]) => glatt(p as Punkt[]);

/** Bis zum Beginn der letzten Schräge. Jeder neue Törn liegt weiter außen auf dem Horn. */
const ACHTEN = [
  [3.6, -3.4, 0.1], [2.6, -2.55, 0.1], [0.5, -1.7, 0], [-0.9, -1.2, -0.1], [-1.42, -0.6, -0.42], [-1.5, 0, -0.5],
  [-1.42, 0.6, -0.38], [-0.9, 1.1, -0.05], [0, 1.25, 0.05], [0.9, 1.1, -0.05], [1.42, 0.6, -0.38], [1.5, 0, -0.5],
  [1.45, -0.55, -0.35], [1.05, -0.8, 0.1], [0.45, -0.5, 0.48], [0, -0.22, 0.52], [-0.6, 0.2, 0.5], [-1.25, 0.72, 0.4],
  [-1.8, 0.85, 0.1], [-2.02, 0.5, -0.35], [-2.05, 0, -0.5], [-2.02, -0.5, -0.35], [-1.75, -0.9, 0.1], [-1.2, -0.85, 0.42],
  [-0.5, -0.52, 0.82], [0, -0.22, 0.95], [0.6, 0.18, 0.88], [1.25, 0.72, 0.45], [1.8, 0.85, 0.1], [2.02, 0.5, -0.35],
  [2.05, 0, -0.5], [2.02, -0.5, -0.35], [1.75, -0.9, 0.15], [1.2, -0.78, 0.62],
];
/** Der Kopfschlag: erst das Auge in der Luft, dann vor der Spitze des Horns, darübergeschoben und angezogen */
const KOPFSCHLAG = [
  [[0.4, -0.05, 1.6], [-0.8, 0.7, 2.1], [-2.1, 1.2, 2.2], [-3.3, 1.2, 1.9], [-3.95, 0.5, 1.6], [-3.95, -0.5, 1.3], [-3.3, -1.1, 1.3], [-2.3, -0.6, 1.5], [-1.4, 0.1, 1.6], [-0.5, 0.9, 1.7], [0.4, 1.8, 1.6], [1.2, 2.6, 1.3]],
  [[0.4, -0.05, 1.6], [-0.8, 0.7, 1.9], [-2.2, 1.2, 1.5], [-3.4, 1.1, 0.5], [-4, 0.5, -0.4], [-4, -0.5, -0.4], [-3.4, -1.1, 0.4], [-2.3, -0.9, 1.1], [-1.2, -0.2, 1.35], [-0.3, 0.6, 1.4], [0.6, 1.5, 1.2], [1.4, 2.3, 1]],
  [[0.45, 0, 1.5], [-0.5, 0.55, 1.6], [-1.6, 1.1, 1.2], [-2.6, 1.1, 0.4], [-3.05, 0.5, -0.4], [-3.05, -0.5, -0.4], [-2.7, -1, 0.2], [-1.6, -0.85, 0.85], [-0.7, -0.3, 1], [0.2, 0.4, 1], [1.1, 1.3, 0.9], [1.9, 2.1, 0.7]],
  [[0.45, -0.05, 1.38], [-0.4, 0.45, 1.4], [-1.4, 0.95, 0.95], [-2.25, 0.95, 0.2], [-2.55, 0.5, -0.36], [-2.55, -0.5, -0.36], [-2.25, -0.95, 0.2], [-1.4, -0.72, 0.85], [-0.6, -0.15, 0.95], [0.3, 0.45, 0.9], [1.3, 1.15, 0.9], [2.1, 1.75, 0.7]],
];

const bilder = KOPFSCHLAG.map((k) => linie([...ACHTEN, ...k]));
/** Nummer des Punktes, der einem Stützpunkt am nächsten liegt */
const nahe = (p: Kurve, [x, y, z]: number[]) =>
  p.reduce((b, q, i) => (Math.hypot(q[0] - x, q[1] - y, q[2] - z) < Math.hypot(p[b][0] - x, p[b][1] - y, p[b][2] - z) ? i : b), 0);
/** Alle Zwischenbilder brauchen gleich viele Punkte: Der Anfang bleibt liegen, der Rest wird gleich fein geteilt */
const AB = nahe(bilder[0], ACHTEN[31]);
const REST = bilder[0].length - AB - 1;
const festziehen = bilder.map((p) => {
  const rest = p.slice(AB);
  const laenge = rest.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - rest[i][0], q[1] - rest[i][1], q[2] - rest[i][2]), 0);
  return [...bilder[0].slice(0, AB), ...gleichmaessig(rest, laenge / REST)];
});
const kurve = festziehen[0];

/** Zum Legen mit dem Finger: derselbe Weg wie in der Vorführung, flach ausgebreitet und in der Mitte weiter auseinander */
const GEZEICHNET = [
  [3.6, -3.2, 0], [2.4, -2.6, 0], [0.6, -2.1, 0], [-0.7, -1.7, 0], [-1.33, -1, -0.2], [-1.45, 0, -0.6],
  [-1.33, 1, -0.2], [-0.8, 1.55, 0], [0, 1.7, 0], [0.8, 1.55, 0], [1.33, 1, -0.2], [1.45, 0, -0.6],
  [1.3, -0.75, -0.3], [0.85, -0.95, 0.2], [0.4, -0.7, 0.5], [0, -0.36, 0.5], [-0.7, 0.24, 0.5], [-1.4, 0.82, 0.5],
  [-1.9, 1.08, 0.2], [-2.18, 0.7, -0.3], [-2.25, 0, -0.6], [-2.18, -0.75, -0.2], [-1.9, -1.12, 0.3], [-1.4, -0.95, 0.9],
  [-0.7, -0.75, 1], [0, -0.36, 1], [0.7, 0.24, 1], [1.4, 0.82, 0.9], [1.9, 1.08, 0.3], [2.18, 0.7, -0.3],
  [2.25, 0, -0.6], [2.18, -0.7, -0.3], [1.9, -1.02, 0.5], [1.4, -0.75, 1.8], [0.7, -0.24, 2], [0, 0.36, 2],
  [-0.7, 0.92, 2], [-1.5, 1.45, 1.6], [-2.25, 1.6, 0.8], [-2.8, 1.05, 0], [-2.98, 0.2, -0.6], [-2.95, -0.35, -0.5],
  [-2.65, -0.68, 0.5], [-2.2, -0.66, 1.4], [-1.4, -0.38, 1.5], [-0.7, 0, 1.5], [0, 0.36, 1.5], [0.7, 0.92, 1.5],
  [1.25, 1.5, 1.5], [1.9, 2.05, 1.5], [2.5, 2.6, 1.5],
];
const gezeichnet = linie(GEZEICHNET);

export const klampe: Knoten = {
  id: 'klampe',
  fassung: 1,
  bauteil: 'klampe',
  ausschnitt: { breite: 7.4, hoehe: 6.9, mitteY: -0.35 },
  raumblick: { ausschnitt: { breite: 9, hoehe: 7, mitteY: 0.1 }, neig: -0.6 },
  richtig: 'Die Klampe ist belegt, und der Kopfschlag sitzt.',
  zweck: 'Hält Festmacher, Muringleine und Landleine sicher und lässt sich jederzeit wieder lösen.',
  aufgaben: [],
  schritte: [
    {
      text: 'Die Leine zuerst um das Horn führen, das von der Last weiter entfernt ist.',
      kurz: 'Zuerst um das Horn, das von der Last weiter entfernt ist.',
    },
    { text: 'In gleicher Richtung weiter um das andere Horn legen.', kurz: 'In gleicher Richtung weiter um das andere Horn.' },
    {
      text: 'Schräg über die Mitte zum gegenüberliegenden Horn führen und darunter herumlegen. Mindestens zwei Kreuzungen, bei Wind oder über Nacht mehr.',
      kurz: 'Achten legen: schräg über die Mitte, dann unter das andere Horn. Mindestens zwei Kreuzungen.',
    },
    {
      text: 'Die Leine zu einem Auge drehen, sodass das lose Ende unten liegt.',
      kurz: 'Für den Kopfschlag ein Auge drehen. Das lose Ende liegt unten.',
    },
    { text: 'Das Auge über das Horn legen und anziehen.', kurz: 'Das Auge über das Horn legen und anziehen.' },
  ],
  merkhilfe: '',
  pruefen: ['Das lose Ende liegt parallel zur vorherigen Schräge und nicht quer dazu.'],
  loesen: ['Kopfschlag abheben.', 'Die Achten zurücknehmen.', 'Den ersten Törn bis zuletzt auf der Klampe lassen.'],
  loesenHinweis: 'Über den ersten Törn lässt sich der Zug dosiert nachgeben.',
  fehler: [],
  fehlerfassungen: [],
  ersteKreuzung: '',
  kurve,
  grenzen: [5, nahe(kurve, ACHTEN[8]), nahe(kurve, ACHTEN[13]), nahe(kurve, ACHTEN[32]), kurve.length - 1],
  festziehen,
  legevorlage: {
    kurve: gezeichnet,
    grenzen: [5, nahe(gezeichnet, GEZEICHNET[8]), nahe(gezeichnet, GEZEICHNET[13]), nahe(gezeichnet, GEZEICHNET[31]), gezeichnet.length - 1],
    schritte: [
      'Zuerst um das Horn fern der Last.',
      'Weiter um das andere Horn.',
      'Schräg über die Mitte, dann ums Horn.',
      'Kopfschlag: unter der Schräge durch.',
    ],
  },
};
