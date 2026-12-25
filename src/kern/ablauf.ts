// Der Ablauf eines Knotens als Zeitachse: 0 bis n sind die Schritte, die letzte Einheit ist das Festziehen.
import type { Knoten } from '../daten/typen';
import { gespiegelt, kreuzungen, zwischen, type Kreuzung, type Kurve } from './kurve';

export const dauer = (k: Knoten) => k.grenzen.length;
const legeEnde = (k: Knoten) => k.grenzen.length - 1;

/** Punktnummer der Spitze zu einem Zeitpunkt vor dem Festziehen */
function spitzeBei(k: Knoten, t: number) {
  const s = Math.min(legeEnde(k) - 1, Math.floor(t));
  return k.grenzen[s] + (k.grenzen[s + 1] - k.grenzen[s]) * (t - s);
}

export function kurveBei(k: Knoten, t: number, spiegeln = false): Kurve {
  let p: Kurve;
  if (t >= legeEnde(k)) {
    const f = Math.min(1, t - legeEnde(k)) * (k.festziehen.length - 1);
    const n = Math.min(k.festziehen.length - 2, Math.floor(f));
    p = k.festziehen[n].map((q, i) => zwischen(q, k.festziehen[n + 1][i], f - n));
  } else {
    const e = spitzeBei(k, t);
    const n = Math.floor(e);
    p = k.kurve.slice(0, n + 1);
    if (e - n > 0.01 && n < k.kurve.length - 1) p.push(zwischen(k.kurve[n], k.kurve[n + 1], e - n));
  }
  return spiegeln ? gespiegelt(p, -1) : p;
}

/** Kreuzungen, die die Spitze gleich erreicht und mit ihrer Dicke schon berührt */
export function vorDerSpitze(k: Knoten, t: number, spiegeln = false): Kreuzung[] {
  if (t >= legeEnde(k)) return [];
  const e = spitzeBei(k, t);
  const p = spiegeln ? gespiegelt(k.kurve, -1) : k.kurve;
  return kreuzungen(p)
    .filter((c) => c.e > e && c.e < e + 3.5)
    .map((c) => ({ ...c, spitze: true }));
}

/** Weg des losen Endes in einem Schritt. Beim Festziehen gibt es keinen. */
export function wegImSchritt(k: Knoten, schritt: number, spiegeln = false): Kurve | null {
  if (schritt >= legeEnde(k)) return null;
  const p = k.kurve.slice(k.grenzen[schritt], k.grenzen[schritt + 1] + 1);
  return spiegeln ? gespiegelt(p, -1) : p;
}
