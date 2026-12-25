import { Buehne, knotenbild } from '../ansicht/buehne';
import { abspielen } from '../ansicht/abspielen';
import { KATALOG, type Katalogeintrag } from '../daten/knoten';
import { fehlertext, SATZ } from '../daten/sprechtexte';
import type { Knoten } from '../daten/typen';
import { dauer } from '../kern/ablauf';
import { PROBEN, status } from '../kern/lernstand';
import { einstellungen, verlauf } from '../stand';
import { sprich, stumm, vorbereiten, vorleseschalter } from '../vorlesen';
import { h, knopf, kopf, legende, navigation, standzeichen, svg, verweis, zeichen, zeile, type Seite } from '../ui';

type Gebaut = Katalogeintrag & { knoten: Knoten };

const standtext = (id: string) => {
  const v = verlauf(id);
  const s = status(v);
  if (v.stufe2 === null && s === 'In Übung') return 'In Übung, noch ohne Probe';
  return s === 'In Übung' && v.bestanden.length < PROBEN ? `In Übung, ${v.bestanden.length} von ${PROBEN} Proben` : s;
};

// ---------- „Dein Kurs“ ----------

/** Lage der Bojen links und rechts des Kurses */
const BOJEN = [30, 52, 40, 24, 46, 58, 36, 28];

export function kurs(): Seite {
  const reihe = 60;
  const oben = 142;
  const ort = (i: number) => ({ x: BOJEN[i], y: oben + i * reihe + (i > 4 ? 40 : 0) });
  const strecke = KATALOG.slice(1).map((_, i) => {
    const [a, b] = [ort(i), ort(i + 1)];
    const [y0, y1] = [a.y + 30, b.y + 30];
    const m = (y0 + y1) / 2;
    const k = KATALOG[i].knoten;
    const geschafft = k && ['Geschafft', 'Sitzt'].includes(status(verlauf(k.id)));
    return `<path d="M${a.x} ${y0}C${a.x} ${m} ${b.x} ${m} ${b.x} ${y1}" stroke="currentColor" stroke-width="${geschafft ? 3 : 2}" ${geschafft ? '' : 'stroke-dasharray="7 6"'}/>`;
  });
  return {
    titel: 'Knoten',
    el: h(
      'div',
      { class: 'blatt mitnav' },
      h(
        'main',
        { class: 'kurs' },
        svg(`<svg aria-hidden="true" class="seekarte" viewBox="0 0 390 768" preserveAspectRatio="none" fill="none">
          <path class="tief2" d="M0 0H390V120C330 150 300 90 230 110C150 130 120 210 60 200C30 196 10 220 0 230Z"/><path class="tief1" d="M0 0H390V62C320 92 290 40 210 58C130 76 100 140 50 134C25 132 10 150 0 158Z"/>
          <path class="tief2" d="M390 560C340 580 350 650 280 660C210 670 220 720 150 768H390Z"/><path class="tief1" d="M390 640C360 650 360 700 310 712C270 722 260 745 240 768H390Z"/></svg>`),
        h(
          'div',
          { class: 'kursbahn' },
          svg(`<svg aria-hidden="true" class="strecke" width="92" height="680" viewBox="0 0 92 680" fill="none">${strecke.join('')}</svg>`),
          h('h1', { tabindex: -1 }, 'Dein Kurs'),
          h('p', {}, 'Acht Knoten bis zum Törn'),
          h('h2', { style: 'top:112px' }, 'Gruppe A, sitzt vor dem Ablegen'),
          h('h2', { style: 'top:452px' }, 'Gruppe B, festigst du an Bord'),
          ...KATALOG.map((k, i) => {
            const { x, y } = ort(i);
            return h(
              k.knoten ? 'a' : 'div',
              { class: 'boje', style: `top:${y}px;--x:${x - 14}px`, href: k.knoten ? `#/knoten/${k.id}` : null },
              standzeichen(k.knoten ? status(verlauf(k.id)) : 'Folgt'),
              h('span', {}, h('strong', {}, k.name), h('small', {}, k.knoten ? standtext(k.id) : 'Folgt')),
            );
          }),
        ),
      ),
      navigation('knoten'),
    ),
  };
}

// ---------- Seite eines Knotens ----------

export function knotenseite(e: Gebaut): Seite {
  const k = e.knoten;
  const v = verlauf(k.id);
  const stufe = (nr: number, titel: string, text: string, fertig: boolean, href: string) =>
    h(
      'a',
      { class: 'zeile stufe', href },
      h('span', { class: 'nummer' }, String(nr)),
      h('span', { class: 'zeilentext' }, h('strong', {}, titel), h('small', {}, text)),
      fertig && zeichen('haken'),
      zeichen('weiter'),
    );
  const pfad = `#/knoten/${k.id}`;
  return {
    titel: e.name,
    el: h(
      'div',
      { class: 'blatt mitnav' },
      h(
        'section',
        { class: 'knotenkopf' },
        knotenbild(k.kurve, `${e.name}, quer gelegt`, { roll: -Math.PI / 2, zoom: 1.55, y: 0.1, mitteY: 1.7 }, einstellungen().linkshaendig),
        h('a', { href: '#/knoten', 'aria-label': 'Zurück', class: 'zurueck' }, zeichen('zurueck')),
        h('h1', { tabindex: -1 }, e.name),
      ),
      h(
        'main',
        { class: 'liste' },
        v.geaendert &&
          h('p', { class: 'kasten' }, `Der Handgriff hat sich geändert, deshalb beginnen die Proben neu. ${k.aenderung ?? ''}`),
        h('p', { class: 'zweck' }, k.zweck),
        stufe(1, 'Vorführung', v.vorfuehrungen ? 'Angesehen' : 'Einmal zügig, einmal langsam', v.vorfuehrungen > 0, `${pfad}/vorfuehrung`),
        stufe(2, 'Am Bildschirm legen', v.gefuehrt ? 'Mit Hilfe gelegt' : 'Die App zeigt dir den Weg', v.gefuehrt, `${pfad}/gefuehrt`),
        stufe(
          3,
          'Am Tau knüpfen',
          v.runde ? `Runde ${v.runde} von 3 geschafft` : 'Schritt für Schritt mit echtem Tau',
          v.runde >= 2 || v.bestanden.length > 0,
          `${pfad}/mitmachen`,
        ),
        stufe(4, 'Frei üben', 'Aufgaben am Bildschirm, auch ohne Tau', false, '#/ueben'),
        zeile(
          standzeichen(status(v)),
          'Probe am Tau',
          v.bestanden.length < PROBEN ? `${v.bestanden.length} von ${PROBEN} bestanden. Erst damit gilt er als gelernt.` : status(v),
          `${pfad}/probe`,
        ),
        h(
          'div',
          { class: 'zwei abstand' },
          verweis('Lösen', `${pfad}/loesen`, 'klein'),
          verweis('Fehler', `${pfad}/fehler`, 'klein'),
        ),
      ),
      navigation('knoten'),
    ),
  };
}

export function loesen(e: Gebaut): Seite {
  const k = e.knoten;
  const n = dauer(k);
  const spiegeln = einstellungen().linkshaendig;
  const buehne = new Buehne(`Festgezogener ${e.name} in 3D, drehbar`);
  buehne.zeige(k, n, spiegeln);
  let stopp = () => {};
  const ansage = [...k.loesen, k.loesenHinweis, SATZ.bewegungLoesen];
  vorbereiten(ansage);
  void sprich(...ansage);
  const auf = knopf('Aufschieben zeigen', () => {
    stopp();
    stopp = abspielen(n, n - 1, 3, (t) => buehne.zeige(k, t, spiegeln));
  });
  return {
    titel: `${e.name} lösen`,
    el: h(
      'div',
      { class: 'uebung' },
      kopf(`${e.name} lösen`, `#/knoten/${k.id}`, vorleseschalter(() => ansage)),
      buehne.el,
      legende('ende'),
      h(
        'section',
        { class: 'feld' },
        h('ol', { class: 'schrittliste' }, ...k.loesen.map((l) => h('li', {}, l))),
        h('p', { class: 'leise' }, `${k.loesenHinweis} ${SATZ.bewegungLoesen}`),
        auf,
      ),
    ),
    ende: () => {
      stopp();
      stumm();
      buehne.ende();
    },
  };
}

export function fehler(e: Gebaut): Seite {
  const k = e.knoten;
  const spiegeln = einstellungen().linkshaendig;
  const bild = { zoom: 1.28, mitteY: 2 };
  const ansage = k.fehler.map(fehlertext);
  vorbereiten(ansage);
  void sprich(...ansage);
  return {
    titel: `${e.name}: typische Fehler`,
    el: h(
      'div',
      { class: 'blatt' },
      kopf('Typische Fehler', `#/knoten/${k.id}`, vorleseschalter(() => ansage)),
      h(
        'main',
        { class: 'textseite' },
        ...k.fehler.map((f) =>
          h(
            'article',
            {},
            h('h2', {}, f.titel),
            h('p', {}, f.text),
            f.kurve && h('div', { class: 'fehlerbild' }, knotenbild(f.kurve, `Fehler: ${f.titel}`, bild, spiegeln)),
          ),
        ),
        h('article', {}, h('h2', {}, 'So ist es richtig'), h('div', { class: 'fehlerbild' }, knotenbild(k.kurve, `Richtiger ${e.name}`, bild, spiegeln))),
      ),
    ),
    ende: stumm,
  };
}
