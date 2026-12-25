// Alle Sätze, die die App vorliest. Ein Test prüft, dass es zu jedem eine Aufnahme gibt.
import type { Katalogeintrag } from './knoten';
import type { Knoten } from './typen';

export const SATZ = {
  selbstLegen: 'Zuschauen allein täuscht. Leg ihn jetzt selbst.',
  ziehen: 'Zieh irgendwo, das rote Ende folgt der weißen Linie.',
  naechsteOben: 'An der nächsten Kreuzung läuft es oben.',
  naechsteUnten: 'An der nächsten Kreuzung läuft es unten.',
  wegGelegt: 'Der Weg ist gelegt. Stimmen oben und unten an allen Kreuzungen? Dann prüfe.',
  eineStelle: 'Der Weg stimmt. An der weiß eingekreisten Stelle sind oben und unten vertauscht.',
  mehrereStellen: 'Der Weg stimmt. An den weiß eingekreisten Stellen sind oben und unten vertauscht.',
  vertauschtMitLoesung: 'Der Weg stimmt, aber oben und unten waren vertauscht. „Deine Zeichnung“ zeigt, wo.',
  unfertig: 'Der Knoten ist noch nicht fertig.',
  zuviel: 'So viele Kreuzungen kann die App nicht bewerten. Nimm ein Stück zurück und lege es lockerer.',
  zweiterAnlauf: 'Den Knoten zur Aufgabe hast du erst im zweiten Anlauf gewählt.',
  festziehen: 'Zieh ihn jetzt fest.',
  fertigesBild: 'Das Bild zeigt den fertigen Knoten.',
  gleichtDemBild: 'Gleicht dein Knoten dem Bild?',
  endeInnen: 'Das lose Ende liegt innen, und das große Auge zieht sich nicht zu.',
  welcherKnoten: 'Welchen Knoten nimmst du?',
  passtNicht: 'Hier passt er nicht.',
  nochEinmal: 'Wähl noch einmal.',
  hinlegen: 'Leg das Tau danach so hin wie beim Üben: Das feste Ende zeigt vom Körper weg.',
  welchesBild: 'Welches Bild gleicht deinem Knoten?',
  derRichtige: 'Das ist der richtige. Prüf ihn am Tau.',
  bewegungLoesen: 'Die Bewegung zeigt nur, wie sich der Knoten öffnet, nicht das Knicken der Bucht.',
} as const;

/** Was die Runden beim Mitmachen zeigen */
export const HILFE = {
  1: 'Volle Hilfe: Bewegung, Text und Merksatz zu jedem Schritt.',
  2: 'Halbe Hilfe: nur ein Bild und der Merksatz zu jedem Schritt.',
  3: 'Ohne Hilfe: nur das Bild vom fertigen Knoten.',
} as const;

export const ANLEITUNG = {
  titel: 'Acht Knoten bis zum Törn',
  dazu: 'Jeden Knoten lernst du in vier Schritten.',
  schritte: [
    ['Ansehen', 'Die App legt dir den Knoten vor.'],
    ['Am Bildschirm legen', 'Du ziehst das Tau mit dem Finger, die App zeigt dir den Weg.'],
    ['Am Tau knüpfen', 'Jetzt mit echtem Tau. Die Hilfen werden von Runde zu Runde weniger.'],
    ['Frei üben', 'Die App nennt eine Aufgabe, du wählst und legst den Knoten allein. Das geht auch ohne Tau.'],
  ],
  probe: 'Als gelernt gilt ein Knoten, wenn dir drei Proben am echten Tau gelingen.',
} as const;
export const anleitungsschritt = (i: number) => `${ANLEITUNG.schritte[i][0]}. ${ANLEITUNG.schritte[i][1]}`;
export const ALLGEMEIN = [
  ...Object.values(SATZ),
  ...Object.values(HILFE),
  `${ANLEITUNG.titel}. ${ANLEITUNG.dazu}`,
  ...ANLEITUNG.schritte.map((_, i) => anleitungsschritt(i)),
  ANLEITUNG.probe,
];

export const mitSchritt = (k: Knoten, i: number) => `Schritt ${i + 1}. ${k.schritte[i].text}`;
export const nurMerkhilfe = (k: Knoten, i: number) => k.schritte[i].merk ?? mitSchritt(k, i);
export const ohneAnleitung = (name: string) => `Knüpf den ${name} ohne Anleitung.`;
export const ohneHilfeAmTau = (name: string) => `Knüpf den ${name} am Tau, ohne Hilfe.`;
export const istEin = (name: string, spiegelbild: boolean) =>
  spiegelbild ? `Das ist ein ${name}, spiegelbildlich zur Vorführung.` : `Das ist ein ${name}.`;
export const istKein = (name: string) => `Das ist kein ${name}. Verfolge das Tau vom festen Ende aus noch einmal.`;
export const wofuer = (e: Katalogeintrag) => `${e.name}: ${e.wofuer}.`;
export const fehlertext = (f: Knoten['fehler'][number]) => `${f.titel}. ${f.text}`;

/** Alles, was zu einem gebauten Knoten vorgelesen wird */
export const saetzeZu = ({ name, knoten: k }: Katalogeintrag & { knoten: Knoten }) => [
  k.zweck,
  ...k.schritte.flatMap((s, i) => [mitSchritt(k, i), nurMerkhilfe(k, i), s.kurz]),
  ...k.aufgaben.map((a) => a.frage),
  ...k.loesen,
  k.loesenHinweis,
  ...k.fehler.map(fehlertext),
  ...k.fehlerfassungen.flatMap((f) => [f.rueckmeldung, f.vergleich]),
  ...k.pruefen,
  k.ersteKreuzung,
  ohneAnleitung(name),
  ohneHilfeAmTau(name),
  istEin(name, false),
  istEin(name, true),
  istKein(name),
];
