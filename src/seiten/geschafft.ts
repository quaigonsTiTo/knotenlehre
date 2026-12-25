// „Richtig“: Der gelegte Knoten erscheint räumlich und wird festgezogen
import { abspielen } from '../ansicht/abspielen';
import { Buehne } from '../ansicht/buehne';
import type { Katalogeintrag } from '../daten/knoten';
import type { Knoten } from '../daten/typen';
import { dauer } from '../kern/ablauf';
import { PROBEN, status } from '../kern/lernstand';
import { verlauf } from '../stand';
import { h, knopf, kopf, legende, verweis, type Seite } from '../ui';

interface Optionen {
  titel: string;
  urteil: string;
  text: string;
  spiegeln: boolean;
  gefuehrt: boolean;
}

export function geschafft(e: Katalogeintrag & { knoten: Knoten }, o: Optionen): Seite {
  const k = e.knoten;
  const buehne = new Buehne(`${e.name} in 3D, drehbar`);
  const lose = dauer(k) - 1;
  let stopp = () => {};
  buehne.zeige(k, lose, o.spiegeln);

  const text = h('p', {}, o.text);
  const unten = h('div', { class: 'unten' });
  const weiter = () => {
    const v = verlauf(k.id);
    const stufe2 = v.stufe2 !== null;
    if (o.gefuehrt && !stufe2) {
      text.textContent = 'So sieht er festgezogen aus. Jetzt fehlt noch ein Durchgang am Tau ohne Bewegtbild.';
      unten.replaceChildren(verweis('Tau nehmen und mitmachen', `#/knoten/${k.id}/mitmachen`));
      return;
    }
    text.textContent = o.gefuehrt
      ? `So sieht er festgezogen aus. Stufe 2 ist geschafft. Ab jetzt zählen ${PROBEN} Proben am Tau.`
      : 'So sieht er festgezogen aus. Ob er sitzt, zeigt nur das echte Tau.';
    unten.replaceChildren(
      verweis(status(v) === 'Sitzt' ? 'Auffrischen am Tau' : 'Jetzt am Tau', `#/knoten/${k.id}/probe`),
      verweis(o.gefuehrt ? 'Für heute genug' : 'Nächste Aufgabe', o.gefuehrt ? '#/heute' : '#/ueben', 'neben'),
    );
  };
  unten.append(
    knopf('Festziehen', () => {
      unten.querySelector('button')!.disabled = true;
      stopp = abspielen(lose, dauer(k), 3, (t) => buehne.zeige(k, t, o.spiegeln), weiter);
    }),
  );
  return {
    titel: o.titel,
    el: h(
      'div',
      { class: 'uebung' },
      kopf(o.titel, o.gefuehrt ? `#/knoten/${k.id}` : '#/heute'),
      buehne.el,
      legende('ende'),
      h('section', { class: 'feld' }, h('div', { role: 'status' }, h('h2', { tabindex: -1 }, o.urteil), text), unten),
    ),
    ende: () => {
      stopp();
      buehne.ende();
    },
  };
}
