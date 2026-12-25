// Räumliche Ansicht mit three.js. Es gibt genau eine Szene, die Seiten hängen deren Zeichenfläche bei sich ein.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Curve,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { HORN } from '../kern/klampe';
import type { Ausschnitt, Kurve } from '../kern/kurve';
import { AUSSCHNITT } from './zeichnung';

const RADIUS = 0.2;
const RUNDUNG = 12;
const WINKEL = (16 * Math.PI) / 180;

export interface Blick {
  /** Drehung um die senkrechte und die waagerechte Achse */
  dreh: number;
  neig: number;
  /** Drehung in der Bildebene */
  roll: number;
  zoom: number;
  x: number;
  y: number;
  mitteY: number;
  ausschnitt?: Ausschnitt;
}
export const VORN: Blick = { dreh: 0, neig: 0, roll: 0, zoom: 1, x: 0, y: 0, mitteY: AUSSCHNITT.mitteY };

/** Verbindet die Punkte gerade, die Tangenten werden leicht geglättet */
class Tauweg extends Curve<Vector3> {
  constructor(private p: Kurve) {
    super();
  }
  override getPoint(t: number, o = new Vector3()) {
    const n = this.p.length - 1;
    const f = t * n;
    const i = Math.min(n - 1, Math.floor(f));
    const u = f - i;
    const [a, b] = [this.p[i], this.p[i + 1]];
    return o.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
  }
  override getPointAt(t: number, o?: Vector3) {
    return this.getPoint(t, o);
  }
  override getTangentAt(t: number, o = new Vector3()) {
    const e = 0.7 / (this.p.length - 1);
    return o.copy(this.getPoint(Math.min(1, t + e))).sub(this.getPoint(Math.max(0, t - e))).normalize();
  }
}

function schlagung() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#b9a883';
  g.lineWidth = 5;
  for (let i = -64; i <= 64; i += 32) {
    g.beginPath();
    g.moveTo(i, -2);
    g.lineTo(i + 66, 66);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Klampe: zwei Hörner auf zwei Füßen, von oben gesehen quer im Bild */
function klampe() {
  const metall = new MeshStandardMaterial({ color: '#b9c6d2', roughness: 0.35, metalness: 0.25 });
  const profil = [[0, 0], [0.1, 0.03], [0.16, 0.12], [0.19, 0.6], [0.26, 2.6], [0.26, HORN]];
  const halb = profil.map(([r, y]) => new Vector2(r, y - HORN));
  const horn = new Mesh(new LatheGeometry([...halb, ...halb.toReversed().map((q) => new Vector2(q.x, -q.y))], 20), metall);
  horn.rotation.z = Math.PI / 2;
  const fuss = (x: number) => {
    const m = new Mesh(new CylinderGeometry(0.24, 0.32, 1.2, 20), metall);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, 0, -0.6);
    return m;
  };
  const platte = new Mesh(new BoxGeometry(2.6, 1, 0.14), metall);
  platte.position.z = -1.25;
  return new Group().add(horn, fuss(-0.6), fuss(0.6), platte);
}

class Raum {
  readonly canvas = document.createElement('canvas');
  private readonly renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
  private readonly szene = new Scene();
  private readonly kamera = new PerspectiveCamera(32, 1, 0.1, 200);
  private readonly tau = new Mesh(
    new BufferGeometry(),
    new MeshStandardMaterial({ map: schlagung(), vertexColors: true, roughness: 0.8 }),
  );
  private readonly kappe = new Mesh(
    new SphereGeometry(RADIUS, 16, 12),
    new MeshStandardMaterial({ color: '#e8402f', roughness: 0.8 }),
  );
  private readonly weg = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: '#ffffff' }));
  private readonly klampe = klampe();
  private b = 1;
  private h = 1;

  constructor() {
    this.szene.add(new HemisphereLight('#ffffff', '#2a5a8a', 2.3));
    const sonne = new DirectionalLight('#ffffff', 2);
    sonne.position.set(-4, 6, 9);
    this.szene.add(sonne, this.tau, this.kappe, this.weg, this.klampe);
  }

  groesse(b: number, h: number, dichte = Math.min(devicePixelRatio || 1, 2)) {
    this.b = b;
    this.h = h;
    this.renderer.setPixelRatio(dichte);
    this.renderer.setSize(b, h, false);
    this.kamera.aspect = b / h;
    this.kamera.updateProjectionMatrix();
  }

  private abstand(blick: Blick) {
    const a = blick.ausschnitt ?? AUSSCHNITT;
    const hoehe = Math.max(a.hoehe, (a.breite * this.h) / this.b);
    return hoehe / 2 / Math.tan(WINKEL) / blick.zoom;
  }

  /** Einheiten der Knotendaten je Bildpunkt, gemessen in der Ebene des Knotens */
  jePunkt(blick: Blick) {
    return (2 * this.abstand(blick) * Math.tan(WINKEL)) / this.h;
  }

  zeichnen(p: Kurve, blick: Blick, weg: Kurve | null, bauteil?: 'klampe') {
    this.klampe.visible = bauteil === 'klampe';
    const n = p.length - 1;
    const form = new TubeGeometry(new Tauweg(p), n, RADIUS, RUNDUNG);
    const laenge = [0];
    for (let i = 1; i <= n; i++)
      laenge.push(laenge[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
    const uv = form.attributes.uv;
    const farben = new Float32Array(uv.count * 3);
    const hell = new Color('#f7efdc').toArray();
    const rot = new Color('#e8402f').toArray();
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= RUNDUNG; j++) {
        const k = i * (RUNDUNG + 1) + j;
        uv.setXY(k, laenge[i] * 1.1, (j / RUNDUNG) * 2);
        farben.set(laenge[n] - laenge[i] < 1 ? rot : hell, k * 3);
      }
    form.setAttribute('color', new BufferAttribute(farben, 3));
    this.tau.geometry.dispose();
    this.tau.geometry = form;
    this.kappe.position.set(...p[n]);

    this.weg.visible = !!weg;
    if (weg) {
      this.weg.geometry.dispose();
      this.weg.geometry = new TubeGeometry(new Tauweg(weg), weg.length - 1, 0.055, 8);
    }

    const d = this.abstand(blick);
    const c = Math.cos(blick.neig);
    this.kamera.up.set(Math.sin(blick.roll), Math.cos(blick.roll), 0);
    this.kamera.position.set(
      d * Math.sin(blick.dreh) * c,
      blick.mitteY + d * Math.sin(blick.neig),
      d * Math.cos(blick.dreh) * c,
    );
    this.kamera.lookAt(0, blick.mitteY, 0);
    this.kamera.translateX(blick.x);
    this.kamera.translateY(blick.y);
    this.renderer.render(this.szene, this.kamera);
  }
}

let einziger: Raum | null | undefined;

/** Die Szene, oder null, wenn das Gerät kein 3D kann */
export function raum(): Raum | null {
  if (einziger === undefined) {
    try {
      einziger = new Raum();
    } catch {
      einziger = null;
    }
  }
  return einziger;
}
export type { Raum };
