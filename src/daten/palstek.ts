import { gestaucht, glatt, type Kurve, type Punkt } from '../kern/kurve';
import type { Knoten } from './typen';
import zwischenbilder from './palstek-festziehen.json' with { type: 'json' };

const weg = (punkte: number[][]) => gestaucht(glatt(punkte as Punkt[]));

/** Stützpunkte bei einem Seilradius von 0,2 */
const PALSTEK = [
  [0.9, 7, 0], [0.9, 5.6, 0], [0.9, 4.6, 0], [0.9, 3.6, 0], [0.9, 2.7, -0.1], [0.75, 1.3, 0], [-0.1, 0.35, 0],
  [-1.2, 0.5, 0], [-1.75, 1.5, 0], [-1.25, 2.45, 0], [-0.1, 2.75, 0.05], [0.9, 2.75, 0.42], [1.9, 2.3, 0.3],
  [2.55, 1, 0], [2.75, -1, 0], [2.3, -3.2, 0], [0.9, -4.5, 0], [-0.9, -4.5, 0], [-2.2, -3.2, 0], [-2.1, -1.6, 0],
  [-1.3, -0.5, -0.3], [-0.85, 0.4, -0.5], [-0.65, 1.4, 0], [-0.5, 2.6, 0.5], [-0.1, 3.6, 0.1], [0.9, 4.15, -0.5],
  [1.75, 3.95, -0.1], [1.6, 3.45, 0.4], [0.9, 3.35, 0.55], [0.35, 3.1, 0.7], [0.15, 2.5, 0.6], [0.1, 1.5, 0],
  [0.05, 0.4, -0.5], [0.1, -0.6, -0.1], [0.1, -1.7, 0],
];

/** Das lose Ende läuft andersherum um das feste Ende und landet außerhalb des großen Auges. */
const ENDE_AUSSEN = [
  ...PALSTEK.slice(0, 22),
  [-0.3, 1.4, 0], [-0.2, 2.6, 0.5], [0.2, 3.3, 0.55], [0.9, 3.4, 0.5], [1.75, 3.6, 0], [1.6, 4.15, -0.4],
  [0.9, 4.25, -0.5], [-0.3, 4.1, 0], [-1, 3.4, 0.4], [-1.05, 2.5, 0.6], [-1.1, 1.5, 0], [-1.45, 0.55, -0.5],
  [-2, 0, -0.2], [-3, -0.6, 0],
];

/** Wie der Palstek, aber beim kleinen Auge liegt der Teil zum losen Ende unten statt oben. */
const AUGE_VERKEHRT = PALSTEK.map(([x, y, z], i) => [x, y, i === 4 ? 0.42 : i === 11 ? -0.15 : i === 12 ? -0.05 : z]);

const aussen = weg(ENDE_AUSSEN);

export const palstek: Knoten = {
  id: 'palstek',
  fassung: 1,
  zweck: 'Ein festes Auge, das sich nicht zuzieht. Für den Festmacher am Poller und die Schot am Vorsegel.',
  aufgaben: [
    {
      frage: 'Ein festes Auge soll über den Poller.',
      bild: 'poller',
      falsch: ['kreuzknoten', 'achtknoten', 'schotstek', 'stopperstek'],
    },
    {
      frage: 'Die Schot soll ans Vorsegel.',
      bild: 'vorsegel',
      falsch: ['achtknoten', 'kreuzknoten', 'webeleinstek', 'stopperstek'],
    },
  ],
  schritte: [
    {
      text: 'Ein kleines Auge legen. Der Teil zum losen Ende liegt oben.',
      kurz: 'Kleines Auge legen, der Teil zum losen Ende liegt oben.',
      merk: 'Das kleine Auge ist der Teich, das feste Ende der Baum.',
    },
    {
      text: 'Von unten durch das kleine Auge nach oben stecken.',
      kurz: 'Von unten durch das kleine Auge stecken.',
      merk: 'Die Schlange kommt aus dem Teich.',
    },
    {
      text: 'Hinter dem festen Ende herumführen.',
      kurz: 'Hinter dem festen Ende herumführen.',
      merk: 'Die Schlange kriecht um den Baum.',
    },
    {
      text: 'Von oben durch das kleine Auge zurückstecken.',
      kurz: 'Von oben durch das kleine Auge zurückstecken.',
      merk: 'Die Schlange taucht wieder in den Teich.',
    },
    {
      text: 'Loses Ende und den Teil daneben festhalten, am festen Ende ziehen.',
      kurz: 'Festhalten und am festen Ende ziehen.',
    },
  ],
  merkhilfe: 'Die Schlange kommt aus dem Teich, kriecht um den Baum und taucht wieder in den Teich.',
  pruefen: [
    'Das lose Ende liegt im großen Auge.',
    'Im kleinen Auge laufen zwei Leinenteile nebeneinander.',
    'Ich ziehe am großen Auge, und seine Größe bleibt gleich.',
    'Ich habe den Knoten ohne Hilfe geknüpft und wieder gelöst.',
  ],
  loesen: [
    'Leine entlasten.',
    'Die Bucht um das feste Ende nach hinten knicken.',
    'Den Knoten aufschieben und das lose Ende herausziehen.',
  ],
  loesenHinweis: 'Unter Zug lässt sich der Palstek weder stecken noch lösen.',
  fehler: [
    {
      titel: 'Kleines Auge falsch herum',
      text: 'Der Teil zum losen Ende liegt unten statt oben. Dann zerfällt der Knoten.',
      kurve: weg(AUGE_VERKEHRT),
    },
    {
      titel: 'Loses Ende außen',
      text: 'Das Ende ist andersherum um das feste Ende gelaufen und liegt außerhalb des großen Auges.',
      kurve: aussen,
    },
    {
      titel: 'Loses Ende zu kurz',
      text: 'Lass genug Ende stehen. Ohne Zug kann sich ein Palstek lockern, deshalb schaust du regelmäßig nach.',
    },
  ],
  fehlerfassungen: [
    {
      name: 'aussen',
      kurve: aussen,
      rueckmeldung: 'Fast. Das lose Ende liegt außerhalb des großen Auges. Führe es andersherum um das feste Ende.',
      vergleich: 'Hier liegt das lose Ende außerhalb des großen Auges. Führe es andersherum um das feste Ende.',
    },
  ],
  ersteKreuzung: 'Das kleine Auge liegt falsch herum. So zerfällt der Knoten.',
  kurve: weg(PALSTEK),
  grenzen: [12, 140, 163, 181, 213],
  festziehen: (zwischenbilder as Kurve[]).map(gestaucht),
};
