// Fläche, auf der man das Tau mit dem Finger legt
import type { Knoten } from '../daten/typen';
import { pruefer, type Urteil } from '../kern/bewertung';
import { alleKreuzungen, imFuss, pruefeKlampe, ueberDemFuss } from '../kern/klampe';
import { gespiegelt, type Kreuzung, type Kurve, type Punkt } from '../kern/kurve';
import { Zeichnung } from './zeichnung';

const SCHRITTWEITE = 0.2;
/** Zahl der Punkte, mit denen das feste Ende schon daliegt */
const ANFANG = 12;
const MAX_PUNKTE = 900;

export interface Legeoptionen {
  spiegeln: boolean;
  schilder: boolean;
  /** Zeigt den restlichen Weg als weiße Linie */
  weg: boolean;
  /** Nach jeder Änderung an der Zeichnung */
  geaendert: () => void;
}

export class Legeflaeche {
  readonly el = document.createElement('div');
  private readonly z = new Zeichnung();
  private readonly pruefe: (p: Kurve, kr: Kreuzung[]) => Urteil;
  private readonly grenzen: number[];
  private readonly vorlage: Kurve;
  private readonly vorlageKr: Kreuzung[];
  private p: Kurve = [];
  /** Höhe, in der jeder Punkt gelegt wurde: true = oben */
  private hoehe: boolean[] = [];
  /** Nachträglich getauschte Kreuzungen, benannt nach ihren beiden Abschnitten */
  private getauscht = new Set<string>();
  private rueckweg: number[] = [];
  private marken: [number, number][] = [];
  private zug: { id: number; x: number; y: number; lx: number; ly: number; zieht: boolean; q: Punkt } | null = null;
  private readonly beobachter = new ResizeObserver(() => this.messen());
  /** Das lose Ende läuft gerade oben */
  oben = true;
  gesperrt = false;
  private loesung = false;

  constructor(
    private readonly k: Knoten,
    private readonly o: Legeoptionen,
  ) {
    const { kurve, grenzen } = k.legevorlage ?? k;
    this.grenzen = grenzen;
    this.vorlage = gespiegelt(kurve, o.spiegeln ? -1 : 1);
    this.vorlageKr = alleKreuzungen(this.vorlage, k.bauteil);
    this.pruefe = k.bauteil ? (_, kr) => pruefeKlampe(kr, o.spiegeln) : pruefer({ kurve, fehler: k.fehlerfassungen });
    if (k.ausschnitt) this.z.ausschnitt = k.ausschnitt;
    if (k.bauteil) this.z.ausgenommen = imFuss;
    this.el.className = 'buehne legeflaeche';
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', 'Zeichenfläche: Mit dem Finger ziehen, um das lose Ende zu legen');
    this.el.append(this.z.canvas);
    this.el.onpointerdown = (e) => this.runter(e);
    this.el.onpointermove = (e) => this.bewegt(e);
    this.el.onpointerup = this.el.onpointercancel = (e) => this.hoch(e);
    this.beobachter.observe(this.el);
    void document.fonts?.ready.then(() => this.zeichnen());
    this.vonVorn();
  }

  private anfang() {
    return this.vorlage.slice(0, ANFANG);
  }

  private vonVorn() {
    this.p = this.anfang();
    this.hoehe = this.p.map(() => true);
    this.getauscht.clear();
    this.rueckweg = [];
    this.marken = [];
    this.oben = true;
    this.z.schilderLoeschen();
  }

  neu() {
    this.vonVorn();
    this.melden();
  }

  /** Nimmt den letzten Zug zurück */
  zurueck() {
    const n = this.rueckweg.pop();
    if (n === undefined) return;
    this.p.length = n;
    this.hoehe.length = n;
    for (const t of [...this.getauscht]) if (Number(t.split(':')[1]) >= n - 1) this.getauscht.delete(t);
    this.marken = [];
    this.melden();
  }

  get begonnen() {
    return this.rueckweg.length > 0;
  }

  setze(o: Partial<Pick<Legeoptionen, 'schilder' | 'weg'>> & { oben?: boolean; loesung?: boolean }) {
    if (o.schilder !== undefined) this.o.schilder = o.schilder;
    if (o.weg !== undefined) this.o.weg = o.weg;
    if (o.oben !== undefined) this.oben = o.oben;
    if (o.loesung !== undefined) {
      this.loesung = o.loesung;
      this.z.schilderLoeschen();
    }
    this.zeichnen();
  }

  private melden() {
    this.zeichnen();
    this.o.geaendert();
  }

  private kreuzungen() {
    return alleKreuzungen(this.p, this.k.bauteil, (i, j) => this.hoehe[j + 1] !== this.getauscht.has(`${i}:${j}`));
  }

  /** Kreuzungen, die die Spitze gerade berührt, aber noch nicht überquert hat */
  private vorDerSpitze(): Kreuzung[] {
    const n = this.p.length - 1;
    const a = this.p[Math.max(0, n - 2)];
    const b = this.p[n];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const weiter = [0.2, 0.4, 0.6].map((t): Punkt => [b[0] + ((b[0] - a[0]) / d) * t, b[1] + ((b[1] - a[1]) / d) * t, 0]);
    return alleKreuzungen(this.p.concat(weiter), this.k.bauteil, () => this.oben)
      .filter((c) => c.j >= n && c.i < n - 4)
      .map((c) => ({ ...c, spitze: true }));
  }

  /** Wie weit die Zeichnung der Vorlage gefolgt ist, als Punktnummer der Vorlage */
  private fortschritt() {
    let stand = ANFANG - 1;
    for (const q of this.p) {
      let beste = stand;
      let weite = 1.1;
      for (let i = stand; i < Math.min(this.vorlage.length, stand + 11); i++) {
        const d = Math.hypot(q[0] - this.vorlage[i][0], q[1] - this.vorlage[i][1]);
        if (d < weite) {
          weite = d;
          beste = i;
        }
      }
      stand = beste;
    }
    return stand;
  }

  /** Was als Nächstes kommt: Schritt der Anleitung und Lage an der nächsten Kreuzung */
  naechstes(): { schritt: number; oben: boolean | null; fertig: boolean } {
    const n = this.fortschritt();
    const schritt = Math.max(0, this.grenzen.findIndex((g) => n < g) - 1);
    return {
      schritt,
      oben: this.vorlageKr.find((c) => c.e > n && !ueberDemFuss(c))?.oben ?? null,
      fertig: n >= this.vorlage.length - 4,
    };
  }

  bewerten(): Urteil {
    const kr = this.kreuzungen();
    const u = this.pruefe(this.p, kr);
    this.marken = 'stellen' in u ? u.stellen.map((s) => [kr[s].x, kr[s].y]) : [];
    this.zeichnen();
    return u;
  }

  private messen() {
    const { clientWidth: b, clientHeight: h } = this.el;
    if (!b || !h) return;
    this.z.groesse(b, h);
    this.zeichnen();
  }

  private zeichnen() {
    const { z } = this;
    z.leeren();
    if (this.k.bauteil) z.klampe();
    if (this.loesung) {
      z.tau(this.vorlage, this.vorlageKr, { faerben: true });
      z.beschriften(this.vorlage, this.vorlageKr);
      return;
    }
    if (this.o.weg) z.weg(this.vorlage.slice(this.fortschritt()), this.k.bauteil);
    const alle = this.kreuzungen().concat(this.vorDerSpitze());
    z.tau(this.p, alle, { faerben: true });
    if (!this.gesperrt) z.griff(this.p[this.p.length - 1], this.oben);
    for (const m of this.marken) z.marke(m);
    // An einer Fehlerstelle erscheint das Schild immer, außer über dem Fuß der Klampe. Dort genügt der Kreis.
    const markiert = (c: Kreuzung) => this.marken.some((m) => Math.hypot(m[0] - c.x, m[1] - c.y) < 0.05);
    const sichtbar = this.o.schilder ? alle : alle.filter(markiert);
    if (sichtbar.length) z.beschriften(this.p, sichtbar);
    else z.schilderLoeschen();
  }

  private runter(e: PointerEvent) {
    if (this.zug || this.gesperrt || e.button > 0) return;
    this.el.setPointerCapture(e.pointerId);
    this.zug = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, zieht: false, q: [...this.p[this.p.length - 1]] };
  }

  private bewegt(e: PointerEvent) {
    const { zug, z } = this;
    if (!zug || e.pointerId !== zug.id) return;
    if (!zug.zieht) {
      if (Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 8) return;
      zug.zieht = true;
      zug.lx = e.clientX;
      zug.ly = e.clientY;
      this.rueckweg.push(this.p.length);
      this.marken = [];
    }
    // Das Ende folgt der Bewegung des Fingers, nicht seinem Ort. So verdeckt die Hand die Spitze nicht.
    const [mx, my] = z.bild([0, 0]);
    const rand = 14;
    const klemme = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    zug.q = [
      klemme(zug.q[0] + (e.clientX - zug.lx) / z.s, (rand - mx) / z.s, (z.b - rand - mx) / z.s),
      klemme(zug.q[1] - (e.clientY - zug.ly) / z.s, (my - z.h + rand) / z.s, (my - rand) / z.s),
      0,
    ];
    zug.lx = e.clientX;
    zug.ly = e.clientY;
    while (this.p.length < MAX_PUNKTE) {
      const a = this.p[this.p.length - 1];
      const d = Math.hypot(zug.q[0] - a[0], zug.q[1] - a[1]);
      if (d < 0.12) break;
      const f = Math.min(1, SCHRITTWEITE / d);
      this.p.push([a[0] + (zug.q[0] - a[0]) * f, a[1] + (zug.q[1] - a[1]) * f, 0]);
      this.hoehe.push(this.oben);
    }
    this.melden();
  }

  private hoch(e: PointerEvent) {
    const { zug } = this;
    if (!zug || e.pointerId !== zug.id) return;
    this.zug = null;
    if (zug.zieht || e.type !== 'pointerup') return;
    const ort = this.el.getBoundingClientRect();
    const c = this.z.getroffen(zug.x - ort.left, zug.y - ort.top, this.kreuzungen().filter((q) => !ueberDemFuss(q)));
    if (!c) return;
    const name = `${c.i}:${c.j}`;
    if (!this.getauscht.delete(name)) this.getauscht.add(name);
    this.marken = [];
    this.melden();
  }

  ende() {
    this.beobachter.disconnect();
  }
}
