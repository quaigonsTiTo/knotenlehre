import type { Ausschnitt, Kurve } from '../kern/kurve';

export interface Schritt {
  text: string;
  /** Kurze Fassung für die Vorführung */
  kurz: string;
  merk?: string;
}

export interface Bordaufgabe {
  frage: string;
  bild: 'poller' | 'vorsegel';
  /** Andere Knoten, die zur Wahl stehen. Nur solche, die hier eindeutig falsch sind. */
  falsch: string[];
}

/** Alles, was die App über einen Knoten wissen muss. Änderungen des Kapitäns werden nur hier eingetragen. */
export interface Knoten {
  id: string;
  /** Hochzählen, wenn sich ein Handgriff wesentlich ändert. Bestandene Proben beginnen dann neu. */
  fassung: number;
  /** Was sich in der letzten Fassung geändert hat, wird den Lernenden gezeigt */
  aenderung?: string;
  zweck: string;
  aufgaben: Bordaufgabe[];
  schritte: Schritt[];
  merkhilfe: string;
  pruefen: string[];
  loesen: string[];
  loesenHinweis: string;
  fehler: { titel: string; text: string; kurve?: Kurve }[];
  /** Fehlerfassungen für die Bewertung und die Vergleichsbilder, mit Rückmeldung */
  fehlerfassungen: { name: string; kurve: Kurve; rueckmeldung: string; vergleich: string }[];
  /** Rückmeldung, wenn genau die erste Kreuzung vertauscht ist */
  ersteKreuzung: string;
  kurve: Kurve;
  /** Punktnummern, an denen die Schritte enden, mit dem Startpunkt vorn */
  grenzen: number[];
  /** Festes Bauteil, um das die Leine läuft */
  bauteil?: 'klampe';
  /** Eigene Vorlage fürs Legen, wenn der Handgriff am Tau anders abläuft als der gezeichnete Weg */
  legevorlage?: { kurve: Kurve; grenzen: number[]; schritte: string[] };
  /** Lob, wenn „Das ist ein …“ nicht passt */
  richtig?: string;
  /** Bildausschnitt, wenn der übliche nicht passt, in 3D zusätzlich mit Neigung des Blicks */
  ausschnitt?: Ausschnitt;
  raumblick?: { ausschnitt: Ausschnitt; neig: number };
  /** Zwischenbilder vom losen bis zum festgezogenen Knoten */
  festziehen: Kurve[];
}
