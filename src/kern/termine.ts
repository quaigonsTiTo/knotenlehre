// Törnbeginn und Online-Termine stehen in public/termine.json und lassen sich direkt auf GitHub ändern.
import vorgabe from '../../public/termine.json';
import { tagAus } from './zeit';

export interface Termine {
  toernbeginn: string | null;
  toernbeginnUngefaehr: string;
  online: { thema: string; inhalt: string; datum: string | null; uhrzeit: string | null }[];
}

const datumOk = (d: unknown) => d === null || (typeof d === 'string' && tagAus(d) !== null);
const text = (t: unknown) => typeof t === 'string';

export function istTermine(d: unknown): d is Termine {
  if (typeof d !== 'object' || d === null) return false;
  const t = d as Record<string, unknown>;
  return (
    datumOk(t.toernbeginn) &&
    text(t.toernbeginnUngefaehr) &&
    Array.isArray(t.online) &&
    t.online.every(
      (o) => o && text(o.thema) && text(o.inhalt) && datumOk(o.datum) && (o.uhrzeit === null || text(o.uhrzeit)),
    )
  );
}

export const VORGABE: Termine = vorgabe;
