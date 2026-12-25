// Stufe 1: einmal zügig, einmal langsam ansehen, dann selbst am Bildschirm legen
import { abspielen } from '../ansicht/abspielen';
import { Buehne } from '../ansicht/buehne';
import type { Katalogeintrag } from '../daten/knoten';
import { SATZ } from '../daten/sprechtexte';
import type { Knoten } from '../daten/typen';
import { dauer, sekunden } from '../kern/ablauf';
import { einstellen, einstellungen, eintragen, verlauf } from '../stand';
import { sprich, stumm, vorbereiten, vorleseschalter } from '../vorlesen';
import { h, knopf, kopf, legende, schalter, verweis, wahl, type Seite } from '../ui';

/** Millisekunden zwischen zwei Schritten */
const PAUSE = { zuegig: 250, langsam: 1500 };
/** Dauert ein Bild im Mittel länger als so viele Millisekunden, ruckelt es */
const RUCKELN = 90;

export function vorfuehrung(e: Katalogeintrag & { knoten: Knoten }): Seite {
  const k = e.knoten;
  const n = dauer(k);
  const buehne = new Buehne(`${e.name} in 3D, drehbar`);
  let spiegeln = einstellungen().linkshaendig;
  let tempo: keyof typeof PAUSE = 'zuegig';
  let t = k.bauteil ? n : n - 1;
  let laeuft = false;
  let vonHand = false;
  let durchlaeufe = 0;
  let stopp = () => {};
  const bildzeiten: number[] = [];
  vorbereiten([k.zweck, ...k.schritte.map((s) => s.kurz), SATZ.selbstLegen]);

  const text = h('p', { class: 'schritttext' }, k.zweck);
  const hinweis = h('p', { class: 'buehnenhinweis' }, 'Drehen mit einem Finger, Zoomen mit zwei');
  buehne.el.append(hinweis);
  // Der Hinweis steht auf der Seite, auf der das feste Ende nicht läuft
  hinweis.classList.toggle('rechts', spiegeln);
  void buehne.bereit.then(() => (hinweis.hidden = !buehne.raeumlich));

  const balken = k.schritte.map((s, i) =>
    h('button', { type: 'button', 'aria-label': `Schritt ${i + 1}: ${s.kurz}`, onclick: () => springen(i) }),
  );
  const start = knopf('Abspielen', () => (laeuft ? anhalten() : spielen(t >= n || durchlaeufe === 0 && !vonHand ? 0 : t)), 'klein');
  const tempowahl = wahl(
    'Tempo',
    [
      ['zuegig', 'Zügig'],
      ['langsam', 'Langsam'],
    ] as const,
    tempo,
    (w) => {
      tempo = w;
      if (laeuft) spielen(t);
    },
  );
  const selbst = verweis('Selbst am Bildschirm legen', `#/knoten/${k.id}/gefuehrt`, 'neben');

  const zeigen = () => {
    buehne.zeige(k, t, spiegeln);
    const schritt = Math.min(n - 1, Math.max(0, Math.ceil(t - 1e-6) - 1));
    balken.forEach((b, i) => {
      b.style.setProperty('--fuellung', String(Math.max(0, Math.min(1, t - i))));
      if (i === schritt) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    text.textContent = k.schritte[schritt].kurz;
    start.textContent = laeuft ? 'Pause' : t >= n ? 'Nochmal' : 'Abspielen';
  };
  const anhalten = () => {
    stopp();
    stumm();
    laeuft = false;
    zeigen();
  };
  const springen = (schritt: number) => {
    stopp();
    vonHand = true;
    spielen(schritt);
  };

  const spielen = (ab: number) => {
    stopp();
    laeuft = true;
    t = ab;
    const schritt = Math.floor(ab + 1e-6);
    const gesprochen = sprich(k.schritte[schritt].kurz);
    let gilt = true;
    const bewegung = abspielen(
      ab,
      schritt + 1,
      sekunden(k, schritt, tempo) * (schritt + 1 - ab),
      (neu, bildzeit) => {
        t = neu;
        zeigen();
        ruckelnPruefen(bildzeit);
      },
      () => {
        // Der nächste Schritt wartet, bis der Satz zu Ende gesprochen ist
        void gesprochen.then(() => {
          if (!gilt) return;
          if (schritt + 1 < n) {
            // Zwischen den Schritten kurz innehalten
            const pause = setTimeout(() => spielen(schritt + 1), PAUSE[tempo]);
            stopp = () => clearTimeout(pause);
          } else durchgelaufen();
        });
      },
    );
    stopp = () => {
      gilt = false;
      bewegung();
    };
  };

  const durchgelaufen = () => {
    laeuft = false;
    durchlaeufe++;
    eintragen({ knoten: k.id, uebung: 'vorfuehrung', gelungen: true, fassung: k.fassung });
    zeigen();
    if (durchlaeufe === 1 && tempo === 'zuegig') {
      const pause = setTimeout(() => {
        tempo = 'langsam';
        tempowahl.setzen(tempo);
        spielen(0);
      }, 1200);
      stopp = () => clearTimeout(pause);
    } else if (durchlaeufe >= 2) {
      selbst.classList.replace('neben', 'haupt');
      text.textContent = SATZ.selbstLegen;
      void sprich(SATZ.selbstLegen);
    }
  };

  const ruckelnPruefen = (bildzeit: number) => {
    if (!buehne.raeumlich || einstellungen().darstellung !== 'auto' || !bildzeit) return;
    bildzeiten.push(bildzeit);
    if (bildzeiten.length < 25) return;
    const mitte = bildzeiten.toSorted((a, b) => a - b)[12];
    bildzeiten.length = 0;
    if (mitte < RUCKELN) return;
    einstellen({ darstellung: '2d' });
    buehne.auf2d();
    hinweis.hidden = false;
    hinweis.textContent = '3D ruckelt auf diesem Gerät, deshalb siehst du die Zeichnung. Ändern unter „Zeitplan“, „Stand und Einstellungen“.';
  };

  buehne.zeige(k, t, spiegeln);
  if (verlauf(k.id).vorfuehrungen >= 2) selbst.classList.replace('neben', 'haupt');

  return {
    titel: `${e.name} ansehen`,
    el: h(
      'div',
      { class: 'uebung' },
      kopf(
        `${e.name} ansehen`,
        `#/knoten/${k.id}`,
        schalter(
          'Spiegeln',
          spiegeln,
          (an) => {
            spiegeln = an;
            einstellen({ linkshaendig: an });
            buehne.zeige(k, t, spiegeln);
            hinweis.classList.toggle('rechts', an);
          },
          'spiegeln',
        ),
      ),
      buehne.el,
      legende('ende'),
      h(
        'section',
        { class: 'feld' },
        h('div', { class: 'schrittbalken', role: 'group', 'aria-label': 'Schritte' }, ...balken),
        text,
        h('div', { class: 'spielzeile' }, start, tempowahl.el, vorleseschalter(() => [text.textContent])),
        selbst,
      ),
    ),
    ende: () => {
      stopp();
      stumm();
      buehne.ende();
    },
  };
}
