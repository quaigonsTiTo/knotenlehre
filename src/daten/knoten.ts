import { palstek } from './palstek';
import type { Knoten } from './typen';

export interface Katalogeintrag {
  id: string;
  name: string;
  /** Für enge Stellen, wenn der Name lang ist */
  kurz?: string;
  gruppe: 'A' | 'B';
  /** Wofür der Knoten da ist, als Antwort auf eine falsche Wahl */
  wofuer: string;
  /** Fehlt, solange der Knoten noch nicht gebaut ist */
  knoten?: Knoten;
}

/** Alle acht Knoten in der empfohlenen Reihenfolge des Lernkonzepts */
export const KATALOG: Katalogeintrag[] = [
  { id: 'achtknoten', name: 'Achtknoten', gruppe: 'A', wofuer: 'verhindert, dass eine Schot oder ein Fall ausrauscht' },
  { id: 'palstek', name: 'Palstek', gruppe: 'A', wofuer: 'ergibt ein festes Auge, das sich nicht zuzieht', knoten: palstek },
  { id: 'webeleinstek', name: 'Webeleinstek', gruppe: 'A', wofuer: 'hängt Fender an Reling oder Relingsdraht' },
  { id: 'rundtoern', name: 'Rundtörn mit zwei halben Schlägen', kurz: 'Rundtörn', gruppe: 'A', wofuer: 'macht eine Leine an Ring, Stange oder Pfahl fest, auch unter Zug' },
  { id: 'klampe', name: 'Klampe belegen', gruppe: 'A', wofuer: 'macht Leinen an Bord fest' },
  { id: 'schotstek', name: 'Schotstek', gruppe: 'B', wofuer: 'verbindet zwei Leinen' },
  { id: 'kreuzknoten', name: 'Kreuzknoten', gruppe: 'B', wofuer: 'bindet Segeltuch oder ein Bündel zusammen' },
  { id: 'stopperstek', name: 'Stopperstek', gruppe: 'B', wofuer: 'fängt eine Leine unter Zug mit einer zweiten ab' },
];

export const eintrag = (id: string) => KATALOG.find((k) => k.id === id);
export const knotenMit = (id: string) => eintrag(id)?.knoten;
/** Die Knoten, die schon geübt werden können */
export const GEBAUT = KATALOG.filter((k): k is Katalogeintrag & { knoten: Knoten } => !!k.knoten);
