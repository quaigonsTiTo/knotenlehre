// Testseite für die Klampe. Sie nutzt die Seiten der App, ist aber nicht Teil der veröffentlichten Fassung.
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '../src/stil.css';
import { klampe } from '../src/daten/klampe';
import { eintrag, GEBAUT, type Katalogeintrag } from '../src/daten/knoten';
import type { Knoten } from '../src/daten/typen';
import { istFirefoxAndroid } from '../src/geraet';
import { legen } from '../src/seiten/legen';
import { vorfuehrung } from '../src/seiten/vorfuehrung';
import { h, zeichen, zeile, type Seite } from '../src/ui';

const e = Object.assign(eintrag('klampe')!, { name: 'Klampe', knoten: klampe }) as Katalogeintrag & { knoten: Knoten };
GEBAUT.push(e);

const start = (): Seite => ({
  titel: 'Klampe',
  el: h(
    'div',
    { class: 'blatt' },
    h(
      'section',
      { class: 'plankopf' },
      h('h1', { tabindex: -1 }, 'Klampe belegen'),
      h('p', { class: 'planansage' }, 'Prototyp zum Ausprobieren'),
      h('p', {}, 'Die Handgriffe hat der Kapitän noch nicht freigegeben.'),
    ),
    h(
      'main',
      { class: 'liste' },
      zeile(zeichen('knoten', 28), 'Ansehen', 'In 3D, drehbar', '#/knoten/klampe/vorfuehrung'),
      zeile(zeichen('heute', 28), 'Geführt legen', 'Mit weißer Linie und Schildern', '#/knoten/klampe/gefuehrt'),
      zeile(zeichen('frage', 28), 'Frei legen', 'Ohne Linie, mit Bewertung', '#/frei'),
    ),
  ),
});

const SEITEN: Record<string, () => Seite> = {
  '#/knoten/klampe/vorfuehrung': () => vorfuehrung(e),
  '#/knoten/klampe/gefuehrt': () => legen(e, { gefuehrt: true }),
  '#/frei': () => legen(e, { gefuehrt: false }),
  '#/ueben': () => legen(e, { gefuehrt: false }),
};

document.documentElement.classList.toggle('firefox-android', istFirefoxAndroid());
const app = document.getElementById('app')!;
let aktuell: Seite | null = null;
const zeigen = (ziel: string) => {
  aktuell?.ende?.();
  aktuell = (SEITEN[ziel] ?? start)();
  app.replaceChildren(aktuell.el);
  app.scrollTop = 0;
};
// Ohne Adresszeile, damit die Testseite auch eingebettet und als einzelne Datei läuft
document.addEventListener('click', (ev) => {
  const a = (ev.target as Element).closest?.('a[href^="#/"]');
  if (!a) return;
  ev.preventDefault();
  zeigen(a.getAttribute('href')!);
});
zeigen('');
