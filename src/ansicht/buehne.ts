// Bühne: zeigt einen Knoten räumlich zum Drehen, auf Geräten ohne 3D denselben Verlauf als Zeichnung.
import type { Knoten } from '../daten/typen';
import { dauer, kurveBei, vorDerSpitze } from '../kern/ablauf';
import { alleKreuzungen } from '../kern/klampe';
import { gespiegelt, kreuzungen, type Kurve } from '../kern/kurve';
import { einstellungen } from '../stand';
import type { Blick, Raum } from './raum';
import { AUSSCHNITT, Zeichnung } from './zeichnung';

const START: Blick = { dreh: 0, neig: 0, roll: 0, zoom: 1, x: 0, y: 0, mitteY: AUSSCHNITT.mitteY };

/** Lädt die 3D-Bibliothek erst, wenn sie gebraucht wird. null: nur 2D möglich oder gewünscht */
export async function holeRaum(): Promise<Raum | null> {
  if (einstellungen().darstellung === '2d') return null;
  try {
    return (await import('./raum')).raum();
  } catch {
    return null;
  }
}

/** Beim Festziehen rückt die Ansicht an den Knoten heran */
const heran = (k: Knoten, t: number, raeumlich: boolean) => {
  if (k.bauteil) return { zoom: 1, mitteY: (raeumlich && k.raumblick ? k.raumblick.ausschnitt : (k.ausschnitt ?? AUSSCHNITT)).mitteY };
  const z = Math.max(0, t - (dauer(k) - 1));
  return { zoom: 1 + z * 0.7, mitteY: AUSSCHNITT.mitteY + z * 0.75 };
};

export class Buehne {
  readonly el = document.createElement('div');
  private raum: Raum | null = null;
  private zeichnung: Zeichnung | null = null;
  private blick: Blick = { ...START };
  private letztes: { k: Knoten; t: number; spiegeln: boolean; weg: Kurve | null } | null = null;
  private readonly beobachter = new ResizeObserver(() => this.messen());
  private readonly finger = new Map<number, { x: number; y: number }>();
  private letzterTipp = 0;
  private beendet = false;
  /** Wird nach dem ersten Bild erfüllt */
  readonly bereit: Promise<void>;

  constructor(beschreibung: string) {
    this.el.className = 'buehne';
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', beschreibung);
    this.bereit = holeRaum().then((r) => this.einrichten(r));
  }

  get raeumlich() {
    return !!this.raum;
  }

  private einrichten(r: Raum | null) {
    if (this.beendet) return;
    this.raum = r;
    this.zeichnung = r ? null : new Zeichnung();
    this.el.querySelector('canvas')?.remove();
    this.el.prepend(r ? r.canvas : this.zeichnung!.canvas);
    this.el.classList.toggle('drehbar', !!r);
    if (r) {
      this.el.onpointerdown = (e) => this.runter(e);
      this.el.onpointermove = (e) => this.bewegt(e);
      this.el.onpointerup = this.el.onpointercancel = (e) => this.hoch(e);
      this.el.onwheel = (e) => {
        e.preventDefault();
        this.zoomen(this.blick.zoom * Math.exp(-e.deltaY * 0.0015));
      };
      r.canvas.addEventListener('webglcontextrestored', this.zeichnen);
    }
    this.beobachter.observe(this.el);
    this.messen();
  }

  /** Schaltet auf Zeichnung um, wenn das Gerät in 3D nicht mitkommt */
  auf2d() {
    this.einrichten(null);
  }

  private messen() {
    const { clientWidth: b, clientHeight: h } = this.el;
    if (!b || !h) return;
    if (this.raum) this.raum.groesse(b, h);
    else this.zeichnung?.groesse(b, h);
    this.zeichnen();
  }

  zeige(k: Knoten, t: number, spiegeln: boolean, weg: Kurve | null = null) {
    if (!this.letztes) this.blick = this.anfangsblick(k);
    this.letztes = { k, t, spiegeln, weg };
    this.zeichnen();
  }

  private anfangsblick(k?: Knoten): Blick {
    return { ...START, ...k?.raumblick };
  }

  private readonly zeichnen = () => {
    if (!this.letztes || this.beendet) return;
    const { k, t, spiegeln, weg } = this.letztes;
    const p = kurveBei(k, t, spiegeln);
    const nah = heran(k, t, this.raeumlich);
    if (this.raum) {
      this.raum.zeichnen(p, { ...this.blick, zoom: this.blick.zoom * nah.zoom, mitteY: nah.mitteY }, weg, k.bauteil);
    } else if (this.zeichnung) {
      const z = this.zeichnung;
      if (k.ausschnitt) z.ausschnitt = k.ausschnitt;
      z.blick(nah.zoom, nah.mitteY);
      z.leeren();
      if (k.bauteil) z.klampe();
      if (weg) z.weg(weg);
      const fest = t > dauer(k) - 1 && !k.bauteil;
      z.tau(p, fest ? [] : alleKreuzungen(p, k.bauteil).concat(vorDerSpitze(k, t, spiegeln)), { radius: 0.2, nachTiefe: fest });
    }
  };

  private zoomen(z: number) {
    this.blick.zoom = Math.max(0.7, Math.min(4, z));
    this.zeichnen();
  }

  private runter(e: PointerEvent) {
    this.el.setPointerCapture(e.pointerId);
    this.finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.finger.size > 1) this.letzterTipp = 0;
    else if (e.timeStamp - this.letzterTipp < 350) {
      this.blick = this.anfangsblick(this.letztes?.k);
      this.letzterTipp = 0;
      this.zeichnen();
    } else this.letzterTipp = e.timeStamp;
  }

  private bewegt(e: PointerEvent) {
    const alt = this.finger.get(e.pointerId);
    if (!alt || !this.raum) return;
    const neu = { x: e.clientX, y: e.clientY };
    const andere = [...this.finger].find(([id]) => id !== e.pointerId)?.[1];
    this.finger.set(e.pointerId, neu);
    const dx = neu.x - alt.x;
    const dy = neu.y - alt.y;
    if (Math.hypot(dx, dy) > 3) this.letzterTipp = 0;
    if (!andere) {
      this.blick.dreh -= dx * 0.01;
      this.blick.neig = Math.max(-1.4, Math.min(1.4, this.blick.neig + dy * 0.01));
    } else {
      // Zwei Finger: der Punkt zwischen ihnen bleibt unter ihnen
      const vorher = Math.max(20, Math.hypot(alt.x - andere.x, alt.y - andere.y));
      const nachher = Math.max(20, Math.hypot(neu.x - andere.x, neu.y - andere.y));
      const einheit = this.raum.jePunkt(this.blick);
      const grenze = (v: number) => Math.max(-5, Math.min(5, v));
      this.blick.x = grenze(this.blick.x - (dx / 2) * einheit);
      this.blick.y = grenze(this.blick.y + (dy / 2) * einheit);
      this.blick.zoom = Math.max(0.7, Math.min(4, (this.blick.zoom * nachher) / vorher));
    }
    this.zeichnen();
  }

  private hoch(e: PointerEvent) {
    this.finger.delete(e.pointerId);
  }

  ende() {
    this.beendet = true;
    this.beobachter.disconnect();
    this.raum?.canvas.removeEventListener('webglcontextrestored', this.zeichnen);
  }
}

/** Standbild eines Knotens, das seine Fläche ausfüllt */
export function knotenbild(kurve: Kurve, beschreibung: string, blick: Partial<Blick> = {}, spiegeln = false): HTMLElement {
  const el = document.createElement('div');
  el.className = 'knotenbild';
  if (beschreibung) {
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', beschreibung);
  } else el.setAttribute('aria-hidden', 'true');
  const p = spiegeln ? gespiegelt(kurve, -1) : kurve;
  const ziel: Blick = { ...START, ...blick };
  if (spiegeln) {
    ziel.dreh *= -1;
    ziel.roll *= -1;
    ziel.x *= -1;
  }
  const canvas = document.createElement('canvas');
  let breite = 0;
  let hoehe = 0;
  const beobachter = new ResizeObserver(async () => {
    const { clientWidth: b, clientHeight: h } = el;
    if (!b || !h || (b === breite && h === hoehe)) return;
    breite = b;
    hoehe = h;
    const r = await holeRaum();
    // Während des Ladens kann die Seite gewechselt haben
    if (!el.isConnected || b !== breite || h !== hoehe) return;
    if (r) {
      const dichte = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(b * dichte);
      canvas.height = Math.round(h * dichte);
      r.groesse(b, h, dichte);
      r.zeichnen(p, ziel, null);
      canvas.getContext('2d')!.drawImage(r.canvas, 0, 0, canvas.width, canvas.height);
      if (!canvas.isConnected) el.append(canvas);
    } else {
      const z = new Zeichnung();
      z.groesse(b, h);
      z.blick(ziel.zoom, ziel.mitteY);
      z.tau(p, kreuzungen(p), { radius: 0.2 });
      el.replaceChildren(z.canvas);
    }
  });
  beobachter.observe(el);
  return el;
}
