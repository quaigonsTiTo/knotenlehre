// Ein Knoten ist eine Raumkurve [x, y, z] vom festen zum losen Ende. z zeigt zum Betrachter.

export type Punkt = [number, number, number];
export type Kurve = Punkt[];

/** Bildausschnitt in Einheiten der Knotendaten */
export interface Ausschnitt {
  breite: number;
  hoehe: number;
  mitteY: number;
}

export interface Kreuzung {
  /** Nummer des früheren und des späteren Abschnitts */
  i: number;
  j: number;
  /** Genaue Stelle auf der Kurve: früher und später gelegt */
  s: number;
  e: number;
  x: number;
  y: number;
  /** Drehsinn und Kosinus des Winkels zwischen beiden Abschnitten */
  sinn: number;
  cos: number;
  /** true: Das später gelegte Stück liegt oben */
  oben: boolean;
  /** Die Spitze berührt die Stelle erst, hat sie aber noch nicht überquert */
  spitze?: boolean;
  /** Das Tau quert hier das Horn der Klampe. i und s sind dann -1. */
  horn?: boolean;
}

export const abstand = (a: Punkt, b: Punkt) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const zwischen = (a: Punkt, b: Punkt, t: number): Punkt => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Tastet eine Kurve neu ab, sodass alle Punkte etwa gleich weit auseinanderliegen. */
export function gleichmaessig(p: Kurve, schritt: number): Kurve {
  const laenge = [0];
  for (let i = 1; i < p.length; i++) laenge.push(laenge[i - 1] + abstand(p[i], p[i - 1]));
  const gesamt = laenge[laenge.length - 1];
  const n = Math.max(2, Math.round(gesamt / schritt));
  const aus: Kurve = [];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const t = (gesamt * i) / n;
    while (k < p.length - 2 && laenge[k + 1] < t) k++;
    aus.push(zwischen(p[k], p[k + 1], (t - laenge[k]) / (laenge[k + 1] - laenge[k] || 1)));
  }
  return aus;
}

/** Legt eine glatte Kurve durch die Stützpunkte (zentripetaler Catmull-Rom-Spline). */
export function glatt(p: Kurve, schritt = 0.2): Kurve {
  const wurzel = (a: Punkt, b: Punkt) => Math.sqrt(abstand(a, b)) || 1e-6;
  const verlaengert = (a: Punkt, b: Punkt): Punkt => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  const q = [verlaengert(p[0], p[1]), ...p, verlaengert(p[p.length - 1], p[p.length - 2])];
  const aus: Kurve = [];
  for (let i = 1; i < q.length - 2; i++) {
    const [a, b, c, e] = q.slice(i - 1, i + 3);
    const t1 = wurzel(a, b);
    const t2 = t1 + wurzel(b, c);
    const t3 = t2 + wurzel(c, e);
    for (let k = 0; k < 20; k++) {
      const t = t1 + ((t2 - t1) * k) / 20;
      const mix = (u: Punkt, v: Punkt, von: number, bis: number) => zwischen(u, v, (t - von) / (bis - von));
      const a1 = mix(a, b, 0, t1);
      const a2 = mix(b, c, t1, t2);
      const a3 = mix(c, e, t2, t3);
      aus.push(mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2));
    }
  }
  aus.push(p[p.length - 1]);
  return gleichmaessig(aus, schritt);
}

/** Alle Stellen, an denen sich die Kurve von vorn gesehen selbst kreuzt, in der Reihenfolge des Legens. */
export function kreuzungen(p: Kurve, liegtOben?: (i: number, j: number) => boolean): Kreuzung[] {
  const aus: Kreuzung[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i];
    const b = p[i + 1];
    const x0 = Math.min(a[0], b[0]);
    const x1 = Math.max(a[0], b[0]);
    const y0 = Math.min(a[1], b[1]);
    const y1 = Math.max(a[1], b[1]);
    for (let j = i + 2; j < p.length - 1; j++) {
      const c = p[j];
      const d = p[j + 1];
      if ((c[0] < x0 && d[0] < x0) || (c[0] > x1 && d[0] > x1)) continue;
      if ((c[1] < y0 && d[1] < y0) || (c[1] > y1 && d[1] > y1)) continue;
      const rx = b[0] - a[0];
      const ry = b[1] - a[1];
      const sx = d[0] - c[0];
      const sy = d[1] - c[1];
      const det = rx * sy - ry * sx;
      if (!det) continue;
      const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / det;
      const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / det;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      const hoehe = c[2] + (d[2] - c[2]) * u - (a[2] + (b[2] - a[2]) * t);
      aus.push({
        i,
        j,
        s: i + t,
        e: j + u,
        x: a[0] + rx * t,
        y: a[1] + ry * t,
        sinn: Math.sign(det),
        cos: (rx * sx + ry * sy) / (Math.hypot(rx, ry) * Math.hypot(sx, sy)),
        oben: liegtOben ? liegtOben(i, j) : hoehe > 0,
      });
    }
  }
  return aus.sort((a, b) => a.e - b.e);
}

/** Spiegelt eine Kurve: x = -1 links und rechts, z = -1 vorn und hinten. */
export const gespiegelt = (p: Kurve, x: 1 | -1, z: 1 | -1 = 1): Kurve => p.map((q) => [x * q[0], q[1], z * q[2]]);

/** Staucht den Teil unterhalb des Knotens, damit das große Auge auf ein Handy passt. Die Struktur bleibt gleich. */
export const gestaucht = (p: Kurve): Kurve => {
  const rest = 0.5;
  const weich = 0.6;
  return p.map(([x, y, z]) => [x, rest * y + (1 - rest) * weich * Math.log1p(Math.exp(y / weich)), z]);
};
