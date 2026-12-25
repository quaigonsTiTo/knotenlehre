// Kleine Bausteine der Oberfläche
import type { Status } from './kern/lernstand';

type Kind = Node | string | false | null | undefined;
type Eigenschaften = Record<string, string | number | boolean | null | undefined | ((e: never) => void)>;

/** Erzeugt ein Element. Eigenschaften, die mit „on“ beginnen, sind Ereignisse, alles andere Attribute. */
export function h<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  eig: Eigenschaften = {},
  ...kinder: Kind[]
): HTMLElementTagNameMap[T] {
  const el = document.createElement(tag);
  for (const [name, wert] of Object.entries(eig)) {
    if (typeof wert === 'function') el.addEventListener(name.slice(2), wert as EventListener);
    else if (wert === true) el.setAttribute(name, '');
    else if (wert !== false && wert != null) el.setAttribute(name, String(wert));
  }
  el.append(...kinder.filter((k): k is Node | string => !!k));
  return el;
}

export function svg(markup: string): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup;
  return t.content.firstElementChild as SVGSVGElement;
}

const PFADE = {
  zurueck: 'M15 5l-7 7 7 7',
  weiter: 'M9 5l7 7-7 7',
  haken: 'M5 13l4 4 10-11',
  heute: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  knoten: 'M3 17c5 0 6-10 11-10a4 4 0 0 1 0 8C9 15 9 7 3 7M17 17h4',
  zeitplan: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  ton: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  spiegeln: 'M12 4v16M8 8l-5 8h5zM16 8l5 8h-5z',
  frage: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.8v.01',
  sichern: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  geraet: 'M7 3h10v18H7zM11 18h2',
};
export type Zeichen = keyof typeof PFADE;
export const zeichen = (name: Zeichen, groesse = 24) =>
  svg(
    `<svg aria-hidden="true" width="${groesse}" height="${groesse}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${PFADE[name]}"/></svg>`,
  );

/** Zeichen für den Stand eines Knotens. Form statt Farbe, denn Farbe gehört dem Tau. */
export function standzeichen(stand: Status | 'Folgt') {
  const kreis = '<circle cx="14" cy="14" r="9" fill="var(--grund)" stroke="currentColor" stroke-width="2"';
  const inhalt = {
    Folgt: `${kreis} stroke-dasharray="3 3"/>`,
    Neu: `${kreis}/>`,
    'In Übung': `${kreis}/><path d="M14 5a9 9 0 0 1 0 18z" fill="currentColor"/>`,
    Geschafft: '<circle cx="14" cy="14" r="10" fill="currentColor"/>',
    Sitzt:
      '<circle cx="14" cy="14" r="12.5" fill="var(--grund)" stroke="currentColor" stroke-width="2"/><circle cx="14" cy="14" r="8.5" fill="currentColor"/><path d="M10 14.2l3 3 5-6" stroke="var(--grund)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  }[stand];
  return svg(`<svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none">${inhalt}</svg>`);
}

type KnopfArt = 'haupt' | 'neben' | 'hell' | 'klein';
export const knopf = (text: Kind, onclick: () => void, art: KnopfArt = 'haupt', eig: Eigenschaften = {}) =>
  h('button', { type: 'button', class: `knopf ${art}`, onclick, ...eig }, text);
export const verweis = (text: string, href: string, art: KnopfArt = 'haupt') => h('a', { class: `knopf ${art}`, href }, text);

export function schalter(text: Kind, an: boolean, wechsel: (an: boolean) => void, bild?: Zeichen) {
  const k = h(
    'button',
    {
      type: 'button',
      class: 'knopf klein',
      'aria-pressed': an ? 'true' : 'false',
      onclick: () => {
        an = !an;
        k.setAttribute('aria-pressed', String(an));
        wechsel(an);
      },
    },
    bild && zeichen(bild, 22),
    text,
  );
  return k;
}

/** Auswahl aus wenigen Werten nebeneinander */
export function wahl<T extends string>(
  name: string,
  werte: readonly (readonly [T, string])[],
  aktuell: T,
  wechsel: (wert: T) => void,
  klasse = '',
) {
  const knoepfe = werte.map(([wert, text]) =>
    h('button', { type: 'button', 'data-wert': wert, onclick: () => (setzen(wert), wechsel(wert)) }, text),
  );
  const setzen = (wert: T) =>
    knoepfe.forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.wert === wert)));
  setzen(aktuell);
  return { el: h('div', { role: 'group', 'aria-label': name, class: `wahl ${klasse}` }, ...knoepfe), setzen };
}

export const kopf = (titel: string, zurueck: string, ...rechts: Kind[]) =>
  h(
    'header',
    { class: 'kopf' },
    h('a', { href: zurueck, 'aria-label': 'Zurück', class: 'zurueck' }, zeichen('zurueck')),
    h('h1', { tabindex: -1 }, titel),
    ...rechts,
  );

export function legende(...teile: ('schilder' | 'ende' | 'weg')[]) {
  const bild = {
    schilder: () => h('span', {}, h('b', { class: 'schild oben' }, 'oben'), h('b', { class: 'schild unten' }, 'unten')),
    ende: () => h('span', {}, h('i', { class: 'probe-ende' }), 'loses Ende'),
    weg: () => h('span', {}, h('i', { class: 'probe-weg' }), 'nächster Weg'),
  };
  return h('div', { class: 'legende', role: 'group', 'aria-label': 'Farblegende' }, ...teile.map((t) => bild[t]()));
}

/** Zeile mit Verweis, wie in den Listen auf der Startseite */
export const zeile = (bild: Node, titel: string, text: string, href: string) =>
  h(
    'a',
    { class: 'zeile', href },
    bild,
    h('span', { class: 'zeilentext' }, h('strong', {}, titel), h('small', {}, text)),
    zeichen('weiter'),
  );

const ZIELE = [
  ['heute', 'Start'],
  ['knoten', 'Knoten'],
  ['zeitplan', 'Zeitplan'],
] as const;
export const navigation = (aktiv: (typeof ZIELE)[number][0]) =>
  h(
    'nav',
    { class: 'hauptnavigation', 'aria-label': 'Hauptnavigation' },
    ...ZIELE.map(([ziel, name]) =>
      h('a', { href: `#/${ziel}`, 'aria-current': ziel === aktiv ? 'page' : null }, zeichen(ziel), h('span', {}, name)),
    ),
  );

/** Eine Seite. ende() räumt auf, wenn sie verlassen wird. */
export interface Seite {
  titel: string;
  el: HTMLElement;
  ende?: () => void;
}
