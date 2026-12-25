import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './stil.css';
import { eintrag, type Katalogeintrag } from './daten/knoten';
import type { Knoten } from './daten/typen';
import { beiAenderung, istApple, istFirefoxAndroid, istInstalliert, offlineEinrichten } from './geraet';
import { anleitung } from './seiten/anleitung';
import { fehler, knotenseite, kurs, loesen } from './seiten/knoten';
import { heuteSeite } from './seiten/heute';
import { legen } from './seiten/legen';
import { mitmachen } from './seiten/mitmachen';
import { probe } from './seiten/probe';
import { ueben } from './seiten/ueben';
import { vorfuehrung } from './seiten/vorfuehrung';
import { installation, standSeite, zeitplan } from './seiten/zeitplan';
import { anleitungFaellig, heute, installationGezeigt, termineHolen } from './stand';
import type { Seite } from './ui';

type Gebaut = Katalogeintrag & { knoten: Knoten };

const KNOTENSEITEN: Record<string, (e: Gebaut) => Seite> = {
  '': knotenseite,
  vorfuehrung,
  mitmachen,
  gefuehrt: (e) => legen(e, { gefuehrt: true }),
  probe,
  loesen,
  fehler,
};
const SEITEN: Record<string, () => Seite> = {
  heute: heuteSeite,
  knoten: kurs,
  ueben,
  zeitplan,
  stand: standSeite,
  installation,
  anleitung,
};
/** Diese Seiten zeigen Stand und Termine und werden bei Änderungen neu aufgebaut. */
const UEBERSICHTEN = ['heute', 'knoten', 'zeitplan'];

document.documentElement.classList.toggle('firefox-android', istFirefoxAndroid());

const app = document.getElementById('app')!;
let aktuell: Seite | null = null;
let ort: string[] = [];
let gezeigterTag = heute();

function seiteFuer([bereich, id, teil = '']: string[]): Seite {
  if (bereich === 'knoten' && id) {
    const e = eintrag(id);
    const bau = KNOTENSEITEN[teil];
    if (e?.knoten && bau) return bau(e as Gebaut);
  }
  return (SEITEN[bereich] ?? heuteSeite)();
}

function zeigen(fokus: boolean) {
  aktuell?.ende?.();
  ort = location.hash.replace(/^#\//, '').split('/').filter(Boolean);
  if (!ort.length) ort = ['heute'];
  aktuell = seiteFuer(ort);
  gezeigterTag = heute();
  document.title = `${aktuell.titel} · Knotenlehre`;
  app.replaceChildren(aktuell.el);
  app.scrollTop = 0;
  if (fokus) app.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
}
const istUebersicht = () => ort.length === 1 && UEBERSICHTEN.includes(ort[0]);

addEventListener('hashchange', () => zeigen(true));
// Antippen des Verweises auf die schon offene Seite löst kein hashchange aus, etwa „Nächste Aufgabe“
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.('a[href^="#/"]');
  if (a && a.getAttribute('href') === location.hash) zeigen(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && istUebersicht() && gezeigterTag !== heute()) zeigen(false);
});
beiAenderung(() => {
  if (istUebersicht()) zeigen(false);
});

// Auf dem iPhone zuerst die Installation: Der Stand aus dem Browser zieht nicht in die installierte App um
if (istApple() && !istInstalliert() && !installationGezeigt() && !location.hash) history.replaceState(null, '', '#/installation');
else if (anleitungFaellig() && !location.hash) history.replaceState(null, '', '#/anleitung');
zeigen(false);
void offlineEinrichten();
void termineHolen().then(() => {
  if (ort[0] === 'zeitplan') zeigen(false);
});
