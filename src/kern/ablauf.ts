// Der Ablauf eines Knotens als Zeitachse: 0 bis n sind die Schritte, die letzte Einheit ist das Festziehen.
import type { Knoten } from '../daten/typen';
import { alleKreuzungen } from './klampe';
import { abstand, gespiegelt, zwischen, type Kreuzung, type Kurve } from './kurve';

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

/** Seillängen je Sekunde. Überall gleich, damit die Bewegung zwischen den Schritten nicht springt. */
export const TEMPO = { zuegig: 4.5, mitmachen: 1.7, langsam: 1.1 };

const wege = new WeakMap<Knoten, number[]>();
/** Wie weit sich das Tau in jedem Schritt bewegt */
function schrittwege(k: Knoten) {
  let w = wege.get(k);
  if (!w) {
    w = k.grenzen.slice(1).map((ende, i) => {
      let summe = 0;
      for (let j = k.grenzen[i]; j < ende; j++) summe += abstand(k.kurve[j], k.kurve[j + 1]);
      return summe;
    });
    // Beim Festziehen zählt der Punkt, der sich am weitesten bewegt
    w.push(k.festziehen.slice(1).reduce((s, bild, n) => s + Math.max(...bild.map((q, i) => abstand(q, k.festziehen[n][i]))), 0));
    wege.set(k, w);
  }
  return w;
}
export const sekunden = (k: Knoten, schritt: number, tempo: keyof typeof TEMPO) => schrittwege(k)[schritt] / TEMPO[tempo];

/** Kreuzungen, die die Spitze gleich erreicht und mit ihrer Dicke schon berührt */
export function vorDerSpitze(k: Knoten, t: number, spiegeln = false): Kreuzung[] {
  if (t >= legeEnde(k)) return [];
  const e = spitzeBei(k, t);
  const p = spiegeln ? gespiegelt(k.kurve, -1) : k.kurve;
  return alleKreuzungen(p, k.bauteil)
    .filter((c) => c.e > e && c.e < e + 3.5)
    .map((c) => ({ ...c, spitze: true }));
}

/** Weg des losen Endes in einem Schritt. Beim Festziehen gibt es keinen. */
export function wegImSchritt(k: Knoten, schritt: number, spiegeln = false): Kurve | null {
  if (schritt >= legeEnde(k)) return null;
  const p = k.kurve.slice(k.grenzen[schritt], k.grenzen[schritt + 1] + 1);
  return spiegeln ? gespiegelt(p, -1) : p;
}
