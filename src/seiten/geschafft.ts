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
  // Eine belegte Klampe ist schon fest, da gibt es nichts mehr festzuziehen
  const lose = k.bauteil ? dauer(k) : dauer(k) - 1;
  let stopp = () => {};
  buehne.zeige(k, lose, o.spiegeln);

  const text = h('p', {}, o.text);
  const unten = h('div', { class: 'unten' });
  const weiter = () => {
    const v = verlauf(k.id);
    const stufe2 = v.stufe2 !== null;
    if (!stufe2) {
      const amTau = `#/knoten/${k.id}/mitmachen`;
      text.textContent = o.gefuehrt
        ? 'So sieht er festgezogen aus. Knüpf ihn jetzt mit echtem Tau. Hast du keins zur Hand, übst du am Bildschirm weiter.'
        : 'So sieht er festgezogen aus. Ob er sitzt, zeigt nur das echte Tau.';
      unten.replaceChildren(
        ...(o.gefuehrt
          ? [verweis('Am Tau knüpfen', amTau), verweis('Ohne Tau weiterüben', '#/ueben', 'neben')]
          : [verweis('Nächste Aufgabe', '#/ueben'), verweis('Am Tau knüpfen', amTau, 'neben')]),
      );
      return;
    }
    text.textContent = o.gefuehrt
      ? `So sieht er festgezogen aus. Ab jetzt zählen ${PROBEN} Proben am Tau.`
      : 'So sieht er festgezogen aus. Ob er sitzt, zeigt nur das echte Tau.';
    unten.replaceChildren(
      verweis(status(v) === 'Sitzt' ? 'Auffrischen am Tau' : 'Jetzt am Tau', `#/knoten/${k.id}/probe`),
      verweis(o.gefuehrt ? 'Für heute genug' : 'Nächste Aufgabe', o.gefuehrt ? '#/heute' : '#/ueben', 'neben'),
    );
  };
  if (k.bauteil)
    unten.append(verweis(o.gefuehrt ? 'Frei legen' : 'Noch einmal frei legen', '#/ueben'), verweis('Noch einmal ansehen', `#/knoten/${k.id}/vorfuehrung`, 'neben'));
  else unten.append(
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
