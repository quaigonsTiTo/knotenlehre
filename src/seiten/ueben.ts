// Stufe 4, ohne Tau möglich: Die App stellt eine Aufgabe von Bord, man wählt den Knoten und legt ihn
import { eintrag, KATALOG, type Katalogeintrag } from '../daten/knoten';
import { SATZ, wofuer } from '../daten/sprechtexte';
import type { Bordaufgabe, Knoten } from '../daten/typen';
import { losen } from '../kern/lernplan';
import { eintraege, heute } from '../stand';
import { sprich, stumm, vorbereiten, vorleseschalter } from '../vorlesen';
import { h, knopf, kopf, svg, verweis, type Seite } from '../ui';
import { legen } from './legen';

const TAU = 'stroke="#f4ead2" stroke-width="8" stroke-linecap="round"';
const BILDER: Record<Bordaufgabe['bild'], { text: string; svg: string }> = {
  poller: {
    text: 'Poller auf der Pier, davor eine Leine mit losem Ende',
    svg: `<path d="M0 214H390M0 236H390" stroke="#e6eef5" stroke-width="3"/>
      <path d="M176 214V126M244 214V126" stroke="#e6eef5" stroke-width="3"/>
      <path d="M160 126V104Q160 92 172 92H248Q260 92 260 104V126Z" stroke="#e6eef5" stroke-width="3"/>
      <ellipse cx="210" cy="172" rx="72" ry="22" stroke="#fff" stroke-width="3" stroke-dasharray="6 6"/>
      <path d="M0 60C40 120 70 176 132 172" ${TAU}/>`,
  },
  vorsegel: {
    text: 'Vorsegel, das hintere untere Eck ist markiert, darunter liegt die Schot',
    svg: `<path d="M286 6L60 176L236 200Z" stroke="#e6eef5" stroke-width="3" stroke-linejoin="round"/>
      <path d="M286 6L318 236M0 236H390" stroke="#e6eef5" stroke-width="3"/>
      <path d="M212 170L236 200L200 195" stroke="#e6eef5" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="227" cy="190" r="24" stroke="#fff" stroke-width="3" stroke-dasharray="6 6"/>
      <path d="M390 214C350 230 300 226 262 206" ${TAU}/>`,
  },
};

const mischen = <T>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

let letzteFrage = '';

export function ueben(): Seite {
  const id = losen(eintraege(), heute());
  if (!id) return nochNichts();
  const e = eintrag(id) as Katalogeintrag & { knoten: Knoten };
  const andere = e.knoten.aufgaben.filter((a) => a.frage !== letzteFrage);
  const aufgabe = mischen(andere.length ? andere : e.knoten.aufgaben)[0];
  letzteFrage = aufgabe.frage;
  const auswahl = [id, ...mischen(aufgabe.falsch).slice(0, 2)];
  let ersterAnlauf = true;
  let danach: Seite | null = null;

  const meldung = h('p', { class: 'wahlfrage', role: 'status' }, SATZ.welcherKnoten);
  let ansage: string[] = [aufgabe.frage, SATZ.welcherKnoten];
  vorbereiten([...ansage, SATZ.passtNicht, SATZ.nochEinmal, ...KATALOG.filter((k) => auswahl.includes(k.id)).map(wofuer)]);
  void sprich(...ansage);
  const el = h('div', { class: 'aufgabe' });
  // Reihenfolge wie im Katalog, damit die Lage nichts verrät
  const knoepfe = KATALOG.filter((k) => auswahl.includes(k.id)).map((k) => {
    const b = knopf(
      k.name,
      () => {
        if (k.id === id) {
          stumm();
          danach = legen(e, { gefuehrt: false, wahlRichtig: ersterAnlauf });
          el.replaceWith(danach.el);
          danach.el.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
          return;
        }
        ersterAnlauf = false;
        b.disabled = true;
        ansage = [SATZ.passtNicht, wofuer(k), SATZ.nochEinmal];
        meldung.textContent = ansage.join(' ');
        void sprich(...ansage);
      },
      'hell',
    );
    return b;
  });
  const bild = BILDER[aufgabe.bild];
  el.append(
    kopf('Freies Üben', '#/heute', vorleseschalter(() => ansage)),
    h('h2', {}, aufgabe.frage),
    svg(`<svg role="img" aria-label="${bild.text}" viewBox="0 0 390 250" fill="none">${bild.svg}</svg>`) as unknown as HTMLElement,
    h('section', {}, meldung, ...knoepfe),
  );
  return { titel: 'Freies Üben', el, ende: () => (stumm(), danach?.ende?.()) };
}

const nochNichts = (): Seite => ({
  titel: 'Freies Üben',
  el: h(
    'div',
    { class: 'aufgabe' },
    kopf('Freies Üben', '#/heute'),
    h('h2', {}, 'Erst geführt legen, dann frei üben.'),
    h(
      'section',
      {},
      h('p', { class: 'wahlfrage' }, 'Hier kommen nur Knoten vor, die du mit Hilfe schon einmal am Bildschirm gelegt hast. Bisher ist noch keiner dabei.'),
      verweis('Zu den Knoten', '#/knoten', 'hell'),
    ),
  ),
});
