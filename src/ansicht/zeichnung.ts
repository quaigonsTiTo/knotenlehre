// Zeichnet ein Tau in 2D. Einheiten sind die der Knotendaten, der Ausschnitt passt sich der Fläche an.
import { alleKreuzungen, FUSS, HORN } from '../kern/klampe';
import type { Ausschnitt, Kreuzung, Kurve, Punkt } from '../kern/kurve';

/** Üblicher Bildausschnitt */
export const AUSSCHNITT: Ausschnitt = { breite: 6.6, hoehe: 8, mitteY: 1.25 };

const FARBE = {
  tau: '#f4ead2',
  rand: '#06294a',
  grund: '#0b2f4f',
  ende: '#e8402f',
  schrift: '#0b2540',
  oben: '#ffc81f',
  unten: '#c4e4ff',
  weiss: '#ffffff',
  klampe: '#e6eef5',
};
/** Halbe Dicke der Hörner */
const HORNDICKE = 0.24;
const SCHILD = { b: 48, h: 24 };

interface Schild {
  x: number;
  y: number;
  /** Kreuzung im Bild */
  c: [number, number];
  k: Kreuzung;
}

export interface TauStil {
  radius?: number;
  /** Gelb und Blau dort, wo das später gelegte Stück oben oder unten läuft */
  faerben?: boolean;
  /** Festgezogene Knoten haben zu viele Berührungen: nach Tiefe sortiert zeichnen */
  nachTiefe?: boolean;
}

export class Zeichnung {
  readonly canvas = document.createElement('canvas');
  private readonly g = this.canvas.getContext('2d')!;
  private schilder: Schild[] = [];
  b = 1;
  h = 1;
  /** Bildpunkte je Einheit */
  s = 1;
  private zoom = 1;
  private mitteY = AUSSCHNITT.mitteY;
  ausschnitt = AUSSCHNITT;
  /** Bereich ohne Schilder und ohne Farbe am Tau */
  ausgenommen?: (x: number, y: number) => boolean;

  groesse(b: number, h: number) {
    const dichte = Math.min(devicePixelRatio || 1, 2);
    this.b = b;
    this.h = h;
    this.canvas.width = Math.round(b * dichte);
    this.canvas.height = Math.round(h * dichte);
    this.g.setTransform(dichte, 0, 0, dichte, 0, 0);
    this.schilder = [];
    this.blick();
  }

  blick(zoom = 1, mitteY = this.ausschnitt.mitteY) {
    this.zoom = zoom;
    this.mitteY = mitteY;
    this.s = Math.min(this.b / this.ausschnitt.breite, this.h / this.ausschnitt.hoehe) * this.zoom;
  }

  leeren() {
    this.g.clearRect(0, 0, this.b, this.h);
  }

  bild(q: ArrayLike<number>): [number, number] {
    return [this.b / 2 + q[0] * this.s, this.h / 2 - (q[1] - this.mitteY) * this.s];
  }

  private pfad(p: Kurve, a: number, b: number) {
    const stelle = (t: number) => {
      const i = Math.min(p.length - 2, Math.floor(t));
      const f = t - i;
      return this.bild([p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f]);
    };
    this.g.beginPath();
    this.g.moveTo(...stelle(a));
    for (let i = Math.ceil(a); i <= Math.floor(b); i++) this.g.lineTo(...this.bild(p[i]));
    this.g.lineTo(...stelle(b));
  }

  /** Klampe von oben, nur als Umriss, damit das Tau darunter sichtbar bleibt */
  klampe() {
    const { g, s } = this;
    const [x, y] = this.bild([0, 0]);
    const d = HORNDICKE * s;
    g.strokeStyle = FARBE.klampe;
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.strokeRect(x - FUSS * s, y - 0.45 * s, 2 * FUSS * s, 0.9 * s);
    g.setLineDash([]);
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x - HORN * s, y - d, 2 * HORN * s, 2 * d, d);
    g.stroke();
  }

  /** Das Horn über dem Tau: Die Kanten laufen durch, das Tau scheint abgedunkelt durch */
  private hornDarueber(c: Kreuzung, radius: number) {
    const { g, s } = this;
    const halb = Math.min(1, (radius + HORNDICKE * Math.abs(c.cos)) / Math.sqrt(1 - Math.min(0.97, Math.abs(c.cos)) ** 2) + 0.1);
    const [x0, y] = this.bild([Math.max(-HORN + HORNDICKE, c.x - halb), 0]);
    const [x1] = this.bild([Math.min(HORN - HORNDICKE, c.x + halb), 0]);
    const d = HORNDICKE * s;
    g.fillStyle = 'rgba(11,47,79,.66)';
    g.fillRect(x0, y - d, x1 - x0, 2 * d);
    g.lineCap = 'butt';
    for (const [farbe, breite] of [
      [FARBE.rand, 7],
      [FARBE.klampe, 3],
    ] as const) {
      g.strokeStyle = farbe;
      g.lineWidth = breite;
      g.beginPath();
      for (const kante of [y - d, y + d]) {
        g.moveTo(x0, kante);
        g.lineTo(x1, kante);
      }
      g.stroke();
    }
  }

  /** Vorgezeichneter Weg in Weiß. An Kreuzungen unterbricht das obere Stück das untere. */
  weg(p: Kurve, bauteil?: 'klampe') {
    if (p.length < 2) return;
    const { g } = this;
    g.lineJoin = 'round';
    const breite = 0.2 * this.s;
    const stueck = (a: number, b: number, kappe: CanvasLineCap, rand: number) => {
      g.lineCap = kappe;
      for (const [farbe, w] of [
        [FARBE.grund, breite + rand],
        [FARBE.weiss, breite],
      ] as const) {
        g.strokeStyle = farbe;
        g.lineWidth = w;
        this.pfad(p, a, b);
        g.stroke();
      }
    };
    const n = p.length - 1;
    stueck(0, n, 'round', 4);
    for (const c of alleKreuzungen(p, bauteil)) {
      if (c.horn) {
        if (!c.oben) this.hornDarueber(c, 0.1);
        continue;
      }
      const t = c.oben ? c.e : c.s;
      stueck(Math.max(0, t - 1.8), Math.min(n, t + 1.8), 'butt', 10);
    }
  }

  tau(p: Kurve, kr: Kreuzung[], { radius = 0.17, faerben = false, nachTiefe = false }: TauStil = {}) {
    if (p.length < 2) return;
    const { g, s } = this;
    const breite = 2 * radius * s;
    const n = p.length - 1;
    const laenge = [0];
    for (let i = 1; i <= n; i++) laenge.push(laenge[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    let rot = n;
    while (rot > 0 && laenge[n] - laenge[rot] < 1) rot--;
    const jePunkt = (t: number) => {
      const i = Math.min(n - 1, Math.floor(t));
      return laenge[i + 1] - laenge[i] || 0.1;
    };

    // Färbung läuft nach außen aus und endet auf halbem Weg zur Nachbarkreuzung
    const flecken: { t: number; vor: number; nach: number; oben: boolean }[] = [];
    if (faerben) {
      const eigene = kr.filter((c) => !c.spitze && !this.ausgenommen?.(c.x, c.y)).sort((a, b) => a.e - b.e);
      eigene.forEach((c, m) => {
        const weite = 0.62 / jePunkt(c.e);
        flecken.push({
          t: c.e,
          vor: Math.min(weite, m ? (c.e - eigene[m - 1].e) / 2 : weite),
          nach: Math.min(weite, m < eigene.length - 1 ? (eigene[m + 1].e - c.e) / 2 : weite),
          oben: c.oben,
        });
      });
      // Am Rand des ausgenommenen Bereichs endet die Farbe
      const { ausgenommen } = this;
      if (ausgenommen)
        for (const f of flecken) {
          const frei = (weite: number, sinn: number) => {
            for (let d = 0; d < weite; d += 0.1) {
              const t = Math.max(0, Math.min(n, f.t + sinn * d));
              const i = Math.min(n - 1, Math.floor(t));
              const [a, b] = [p[i], p[i + 1]];
              if (ausgenommen(a[0] + (b[0] - a[0]) * (t - i), a[1] + (b[1] - a[1]) * (t - i))) return d;
            }
            return weite;
          };
          f.vor = frei(f.vor, -1);
          f.nach = frei(f.nach, 1);
        }
    }

    g.lineJoin = 'round';
    const stueck = (a: number, b: number, kappe: CanvasLineCap) => {
      g.lineCap = kappe;
      for (const [farbe, w] of [
        [FARBE.rand, breite + 4],
        [FARBE.tau, breite],
      ] as const) {
        g.strokeStyle = farbe;
        g.lineWidth = w;
        this.pfad(p, a, b);
        g.stroke();
      }
      g.lineCap = 'butt';
      for (const f of flecken)
        for (const anteil of [1, 0.75, 0.5]) {
          const u = Math.max(a, f.t - f.vor * anteil);
          const v = Math.min(b, rot, f.t + f.nach * anteil);
          if (v <= u) continue;
          g.strokeStyle = f.oben ? 'rgba(255,176,0,.36)' : 'rgba(40,125,225,.36)';
          this.pfad(p, u, v);
          g.stroke();
        }
      if (b > rot) {
        g.strokeStyle = FARBE.ende;
        this.pfad(p, Math.max(a, rot), b);
        g.stroke();
        if (b === n && kappe === 'round') {
          g.beginPath();
          g.arc(...this.bild(p[n]), breite / 2, 0, 7);
          g.fillStyle = FARBE.ende;
          g.fill();
        }
      }
      // Schlagung des Taus
      g.strokeStyle = 'rgba(90,60,20,.28)';
      g.lineWidth = breite * 0.8;
      g.setLineDash([1.5, breite * 0.5]);
      const i = Math.floor(a);
      g.lineDashOffset = (laenge[i] + (laenge[Math.min(n, i + 1)] - laenge[i]) * (a - i)) * s;
      this.pfad(p, a, b);
      g.stroke();
      g.setLineDash([]);
    };

    stueck(0, n, 'round');
    for (const c of kr) if (c.horn && !c.oben) this.hornDarueber(c, radius);
    if (nachTiefe) {
      const teile: [number, number, number][] = [];
      for (let i = 0; i < n; i += 2) teile.push([i, Math.min(n, i + 2), p[Math.min(n, i + 1)][2]]);
      teile.sort((a, b) => a[2] - b[2]);
      for (const [a, b] of teile) stueck(a, Math.min(n, b + 0.25), 'butt');
      return;
    }

    // An jeder Kreuzung das obere Stück noch einmal zeichnen
    const stellen = kr
      .flatMap((c): [number, boolean][] => (c.horn ? [[c.e, c.oben]] : c.spitze ? [[c.s, !c.oben]] : [[c.s, !c.oben], [c.e, c.oben]]))
      .sort((a, b) => a[0] - b[0]);
    for (const c of kr) {
      if (c.horn || (c.spitze && c.oben)) continue;
      const t = c.oben ? c.e : c.s;
      const je = jePunkt(t);
      // Je flacher der Winkel, desto länger das obere Stück. Grenze ist die nächste Stelle, an der es selbst unten liegt.
      const cos = Math.min(0.97, Math.abs(c.cos));
      const halb = Math.min(6 * radius, (radius * 1.25 * (1 + cos)) / Math.sqrt(1 - cos * cos) + 0.12) / je;
      let von = t - halb;
      let bis = t + halb;
      for (const [q, liegtOben] of stellen) {
        if (liegtOben) continue;
        if (q < t) von = Math.max(von, Math.min(t - (0.6 * radius) / je, (t + q) / 2));
        else if (q > t) bis = Math.min(bis, Math.max(t + (0.6 * radius) / je, (t + q) / 2));
      }
      stueck(Math.max(0, von), Math.min(n, bis), 'butt');
    }
  }

  /** Ring um das lose Ende: gelb durchgezogen läuft oben, blau gestrichelt läuft unten */
  griff(q: Punkt, oben: boolean) {
    const { g } = this;
    g.beginPath();
    g.arc(...this.bild(q), Math.max(18, this.s * 0.42), 0, 7);
    g.strokeStyle = oben ? FARBE.oben : FARBE.unten;
    g.lineWidth = 3;
    g.setLineDash(oben ? [] : [5, 5]);
    g.stroke();
    g.setLineDash([]);
  }

  /** Weißer Kreis um eine Stelle, an der etwas nicht stimmt */
  marke(q: ArrayLike<number>) {
    const { g } = this;
    for (const [farbe, breite] of [
      [FARBE.rand, 8],
      [FARBE.weiss, 4],
    ] as const) {
      g.beginPath();
      g.arc(...this.bild(q), Math.max(20, this.s * 0.5), 0, 7);
      g.strokeStyle = farbe;
      g.lineWidth = breite;
      g.stroke();
    }
  }

  /** Schilder „oben“ und „unten“. Ein Platz wird gesucht und dann beibehalten, damit nichts springt. */
  beschriften(p: Kurve, alle: Kreuzung[]) {
    const { g, b, h } = this;
    const kr = alle.filter((c) => !this.ausgenommen?.(c.x, c.y));
    const alt = this.schilder;
    const vergeben = new Set<Schild>();
    const punkte = p.map((q) => this.bild(q));
    const orte = kr.map((c) => this.bild([c.x, c.y]));
    const ende = punkte[punkte.length - 1];
    const neu: Schild[] = [];
    const nah = (q: [number, number], x: number, y: number, rand: number) =>
      Math.abs(q[0] - x) < SCHILD.b / 2 + rand && Math.abs(q[1] - y) < SCHILD.h / 2 + rand;
    const frei = (x: number, y: number) =>
      x > SCHILD.b / 2 + 3 &&
      x < b - SCHILD.b / 2 - 3 &&
      y > SCHILD.h / 2 + 3 &&
      y < h - SCHILD.h / 2 - 3 &&
      !neu.some((o) => Math.abs(o.x - x) < SCHILD.b + 3 && Math.abs(o.y - y) < SCHILD.h + 3);

    const [mx, my] = this.bild([0, 0]);
    // Ragt das Schild in den ausgenommenen Bereich?
    const verdeckt = (x: number, y: number) =>
      [-1, 0, 1].some((u) => [-1, 0, 1].some((v) => this.ausgenommen?.((x + (u * SCHILD.b) / 2 - mx) / this.s, (my - y - (v * SCHILD.h) / 2) / this.s)));

    kr.forEach((k, m) => {
      const c = orte[m];
      const bisher = alt.find((o) => !vergeben.has(o) && Math.hypot(o.c[0] - c[0], o.c[1] - c[1]) < 10);
      if (bisher) {
        vergeben.add(bisher);
        const x = c[0] + bisher.x - bisher.c[0];
        const y = c[1] + bisher.y - bisher.c[1];
        if (frei(x, y) && !verdeckt(x, y) && !orte.some((q) => nah(q, x, y, 4))) {
          neu.push({ x, y, c, k });
          return;
        }
      }
      let bester: Schild | null = null;
      let kosten = Infinity;
      for (const d of [30, 38, 48, 60, 74, 90, 108])
        for (let a = 0; a < 16; a++) {
          const x = c[0] + Math.cos((a * Math.PI) / 8) * d;
          const y = c[1] + Math.sin((a * Math.PI) / 8) * d * 0.85;
          if (!frei(x, y)) continue;
          let q = d * 0.5;
          if (verdeckt(x, y)) q += 1000;
          for (const z of punkte) if (nah(z, x, y, 6)) q += 6;
          for (const z of orte) if (nah(z, x, y, 8)) q += 200;
          if (nah(ende, x, y, 16)) q += 60;
          for (const o of neu) if (schneiden(c, [x, y], o.c, [o.x, o.y])) q += 70;
          if (q < kosten) {
            kosten = q;
            bester = { x, y, c, k };
          }
        }
      if (bester) neu.push(bester);
    });
    this.schilder = neu;

    g.lineCap = 'butt';
    for (const t of neu)
      for (const [farbe, breite] of [
        [FARBE.rand, 5],
        [FARBE.weiss, 2],
      ] as const) {
        g.strokeStyle = g.fillStyle = farbe;
        g.lineWidth = breite;
        g.beginPath();
        g.moveTo(t.x, t.y);
        g.lineTo(...t.c);
        g.stroke();
        g.beginPath();
        g.arc(...t.c, 2.5 + breite / 2, 0, 7);
        g.fill();
      }
    g.font = '600 15px Barlow, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const t of neu) {
      g.fillStyle = t.k.oben ? FARBE.oben : FARBE.unten;
      g.strokeStyle = FARBE.rand;
      g.lineWidth = 2;
      g.beginPath();
      g.rect(t.x - SCHILD.b / 2, t.y - SCHILD.h / 2, SCHILD.b, SCHILD.h);
      g.stroke();
      g.fill();
      g.fillStyle = FARBE.schrift;
      g.fillText(t.k.oben ? 'oben' : 'unten', t.x, t.y + 1);
    }
  }

  schilderLoeschen() {
    this.schilder = [];
  }

  /** Kreuzung unter dem Finger: erst die Schilder, dann die nächstgelegene Kreuzung */
  getroffen(x: number, y: number, kr: Kreuzung[]): Kreuzung | null {
    const schild = this.schilder
      .filter((t) => !t.k.spitze && Math.abs(t.x - x) < SCHILD.b / 2 + 9 && Math.abs(t.y - y) < SCHILD.h / 2 + 11)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (schild) return schild.k;
    let beste: Kreuzung | null = null;
    let weite = 36;
    for (const c of kr) {
      const [u, v] = this.bild([c.x, c.y]);
      const d = Math.hypot(u - x, v - y);
      if (d < weite) {
        weite = d;
        beste = c;
      }
    }
    return beste;
  }
}

function schneiden(a: number[], b: number[], c: number[], d: number[]) {
  const seite = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return seite(a, b, c) * seite(a, b, d) < 0 && seite(c, d, a) * seite(c, d, b) < 0;
}
