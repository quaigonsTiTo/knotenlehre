// Stufe 3: am echten Tau mitmachen. Die Hilfen verschwinden in drei Runden.
import { abspielen, wenigBewegung } from '../ansicht/abspielen';
import { Buehne } from '../ansicht/buehne';
import type { Katalogeintrag } from '../daten/knoten';
import type { Knoten } from '../daten/typen';
import { dauer, sekunden, wegImSchritt } from '../kern/ablauf';
import { wachHalten } from '../geraet';
import { einstellen, einstellungen, eintragen, verlauf } from '../stand';
import { mitSchritt, nurMerkhilfe, stumm, vorbereiten, vorlesen } from '../vorlesen';
import { h, knopf, kopf, legende, schalter, verweis, wahl, type Seite } from '../ui';

type Runde = 1 | 2 | 3;
/** So lange bleibt ein Schritt stehen, wenn die Anleitung von selbst läuft */
const SEKUNDEN_JE_SCHRITT = 14;

export function mitmachen(e: Katalogeintrag & { knoten: Knoten }): Seite {
  const k = e.knoten;
  const n = dauer(k);
  const spiegeln = einstellungen().linkshaendig;
  const buehne = new Buehne(`${e.name}, Bild zum aktuellen Schritt`);
  const wachFrei = wachHalten();
  vorbereiten(k);
  const zaehler = h('span', { class: 'zaehler' });
  const feld = h('div', { class: 'feldhalter' });
  const seite = h('div', { class: 'uebung mitmachen' });
  let runde = Math.min(3, verlauf(k.id).runde + 1) as Runde;
  let schritt = 0;
  let stopp = () => {};
  let uhr = 0;

  const anhalten = () => {
    stopp();
    clearTimeout(uhr);
    stumm();
  };

  /** Wiederholt die Bewegung eines Schritts, bis man weitertippt */
  const schleife = (i: number) => {
    const weg = wegImSchritt(k, i, spiegeln);
    stopp = abspielen(i, i + 1, sekunden(k, i, 'mitmachen'), (t) => buehne.zeige(k, t, spiegeln, weg), () => {
      if (wenigBewegung()) return;
      const pause = setTimeout(() => schleife(i), 1500);
      stopp = () => clearTimeout(pause);
    });
  };

  const sprechen = () => {
    if (!einstellungen().vorlesen || runde === 3) return;
    void vorlesen(runde === 1 ? mitSchritt(k, schritt) : nurMerkhilfe(k, schritt));
  };

  const weiter = () => {
    if (schritt < n - 1) {
      schritt++;
      zeigen();
    } else fertig();
  };

  const zeigen = () => {
    anhalten();
    const s = k.schritte[schritt];
    zaehler.textContent = `${schritt + 1} von ${n}`;
    if (runde === 1) schleife(schritt);
    else buehne.zeige(k, schritt + 1, spiegeln);
    const weiterKnopf = knopf(schritt < n - 1 ? 'Weiter' : 'Fertig', weiter, 'haupt', { class: 'knopf haupt weiter' });
    const uhrStellen = () => {
      clearTimeout(uhr);
      weiterKnopf.classList.toggle('laeuft', einstellungen().laeuftVonSelbst);
      weiterKnopf.style.setProperty('--dauer', `${SEKUNDEN_JE_SCHRITT}s`);
      if (einstellungen().laeuftVonSelbst) uhr = window.setTimeout(weiter, SEKUNDEN_JE_SCHRITT * 1000);
    };
    feld.replaceChildren(
      h(
        'section',
        { class: 'feld' },
        h(
          'div',
          { 'aria-live': 'polite' },
          h('p', { class: 'ansage' }, runde === 1 ? s.text : (s.merk ?? s.text)),
          runde === 1 && s.merk && h('p', { class: 'merk' }, s.merk),
        ),
        h(
          'div',
          { class: 'zwei' },
          schalter(
              'Vorlesen',
              einstellungen().vorlesen,
              (an) => {
                einstellen({ vorlesen: an });
                if (an) sprechen();
                else stumm();
              },
              'ton',
            ),
          schalter('Läuft von selbst', einstellungen().laeuftVonSelbst, (an) => {
            einstellen({ laeuftVonSelbst: an });
            uhrStellen();
          }),
        ),
        weiterKnopf,
      ),
    );
    uhrStellen();
    sprechen();
  };

  /** Runde 3: nur das fertige Bild, der nächste Schritt auf Wunsch */
  const ohneHilfe = () => {
    anhalten();
    zaehler.textContent = '';
    schritt = -1;
    buehne.zeige(k, n, spiegeln);
    const ansage = h('p', { class: 'ansage' }, `Knüpf den ${e.name} ohne Anleitung.`);
    const merk = h('p', { class: 'merk' }, 'Das Bild zeigt den fertigen Knoten.');
    const tipp = knopf(
      'Nächsten Schritt zeigen',
      () => {
        schritt = (schritt + 1) % n;
        zaehler.textContent = `${schritt + 1} von ${n}`;
        ansage.textContent = k.schritte[schritt].text;
        merk.textContent = '';
        buehne.zeige(k, schritt + 1, spiegeln);
      },
      'neben',
    );
    feld.replaceChildren(
      h(
        'section',
        { class: 'feld' },
        h('div', { 'aria-live': 'polite' }, ansage, merk),
        tipp,
        knopf('Fertig geknüpft', fertig, 'haupt', { class: 'knopf haupt weiter' }),
      ),
    );
  };

  const beginnen = (r: Runde) => {
    runde = r;
    seite.classList.toggle('mitweg', r === 1);
    rundenwahl.setzen(String(r) as '1');
    schritt = 0;
    if (runde === 3) ohneHilfe();
    else zeigen();
  };

  const fertig = () => {
    anhalten();
    buehne.zeige(k, n, spiegeln);
    zaehler.textContent = '';
    const frage = h('h2', { tabindex: -1 }, 'Gleicht dein Knoten dem Bild?');
    feld.replaceChildren(
      h(
        'section',
        { class: 'feld' },
        frage,
        h('p', {}, 'Das lose Ende liegt innen, und das große Auge zieht sich nicht zu.'),
        h('div', { class: 'unten' }, knopf('Ja, geschafft', gelungen), knopf('Noch nicht, Runde wiederholen', () => beginnen(runde), 'neben')),
      ),
    );
    frage.focus({ preventScroll: true });
  };

  const gelungen = () => {
    eintragen({ knoten: k.id, uebung: 'mitmachen', gelungen: true, fassung: k.fassung, runde });
    const v = verlauf(k.id);
    const legen = verweis(
      `${e.name} geführt legen`,
      `#/knoten/${k.id}/gefuehrt`,
      runde === 3 || v.runde === 3 ? 'haupt' : 'neben',
    );
    const text = {
      1: 'Runde 1 ist geschafft. Lös den Knoten und knüpf ihn noch einmal, jetzt nur mit Bildern und Merkhilfe.',
      2: v.gefuehrt
        ? 'Runde 2 ist geschafft. In Runde 3 siehst du nur noch das fertige Bild. Ab jetzt zählen auch Proben am Tau.'
        : 'Runde 2 ist geschafft. In Runde 3 siehst du nur noch das fertige Bild. Du kannst auch gleich am Bildschirm legen.',
      3: v.gefuehrt ? 'Du knüpfst ihn ohne Anleitung. Jetzt zählen die Proben am Tau.' : 'Du knüpfst ihn ohne Anleitung. Jetzt noch einmal am Bildschirm legen.',
    }[runde];
    const naechste = runde < 3 ? ((runde + 1) as Runde) : null;
    const titel = h('h2', { tabindex: -1 }, 'Geschafft');
    feld.replaceChildren(
      h(
        'section',
        { class: 'feld' },
        titel,
        h('p', {}, text),
        h(
          'div',
          { class: 'unten' },
          naechste && knopf(`Weiter mit Runde ${naechste}`, () => beginnen(naechste)),
          runde >= 2 && !v.gefuehrt && legen,
          runde === 3 && v.gefuehrt && verweis('Probe am Tau', `#/knoten/${k.id}/probe`),
        ),
      ),
    );
    titel.focus({ preventScroll: true });
  };

  const rundenwahl = wahl(
    'Runde',
    [
      ['1', 'Volle Hilfe'],
      ['2', 'Halbe Hilfe'],
      ['3', 'Ohne Hilfe'],
    ] as const,
    String(runde) as '1',
    (w) => beginnen(Number(w) as Runde),
    'runden',
  );

  seite.append(kopf(`${e.name} mitmachen`, `#/knoten/${k.id}`, zaehler), rundenwahl.el, buehne.el, legende('ende', 'weg'), feld);
  beginnen(runde);
  return {
    titel: `${e.name} mitmachen`,
    el: seite,
    ende: () => {
      anhalten();
      wachFrei();
      buehne.ende();
    },
  };
}
