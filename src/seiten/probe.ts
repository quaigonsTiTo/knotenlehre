// Probe am Tau: ohne Hilfe knüpfen, mit Bildern vergleichen, Checkliste durchgehen
import { knotenbild } from '../ansicht/buehne';
import type { Katalogeintrag } from '../daten/knoten';
import { ohneHilfeAmTau, SATZ } from '../daten/sprechtexte';
import type { Knoten } from '../daten/typen';
import { PROBEN, status } from '../kern/lernstand';
import { tagText } from '../kern/zeit';
import { einstellungen, eintragen, heute, verlauf } from '../stand';
import { sprich, stumm, vorbereiten, vorleseschalter } from '../vorlesen';
import { h, knopf, kopf, standzeichen, verweis, type Seite } from '../ui';

const AUSSCHNITT = { zoom: 1.28, mitteY: 2 };

export function probe(e: Katalogeintrag & { knoten: Knoten }): Seite {
  const k = e.knoten;
  const spiegeln = einstellungen().linkshaendig;
  const inhalt = h('main', { class: 'textseite' });
  let ansage: string[] = [];
  const ansagen = (...saetze: string[]) => {
    ansage = saetze;
    void sprich(...saetze);
  };
  vorbereiten([ohneHilfeAmTau(e.name), SATZ.hinlegen, SATZ.welchesBild, SATZ.derRichtige, ...k.pruefen, ...k.fehlerfassungen.map((f) => f.vergleich)]);

  const setzen = (titel: string, ...kinder: Parameters<typeof h>[2][]) => {
    const ueberschrift = h('h2', { class: 'gross', tabindex: -1 }, titel);
    inhalt.replaceChildren(...[ueberschrift, ...kinder].filter((x): x is HTMLElement => x instanceof Node));
    inhalt.closest('#app')?.scrollTo(0, 0);
    if (inhalt.isConnected) ueberschrift.focus({ preventScroll: true });
  };
  const misslungen = () => eintragen({ knoten: k.id, uebung: 'probe', gelungen: false, fassung: k.fassung });

  const knuepfen = () => {
    ansagen(ohneHilfeAmTau(e.name), SATZ.hinlegen);
    setzen(
      ohneHilfeAmTau(e.name),
      h('p', {}, SATZ.hinlegen),
      h(
        'div',
        { class: 'unten' },
        knopf('Fertig geknüpft', vergleichen),
        verweis('Ich brauche noch die Anleitung', `#/knoten/${k.id}/mitmachen`, 'neben'),
        h('p', { class: 'leise mitte' }, 'Kein Tau zur Hand? ', h('a', { href: '#/ueben' }, 'Am Bildschirm üben')),
      ),
    );
  };

  const vergleichen = () => {
    ansagen(SATZ.welchesBild);
    const bilder = [
      { kurve: k.kurve, vergleich: '' },
      ...k.fehlerfassungen.map((f) => ({ kurve: f.kurve, vergleich: f.vergleich })),
    ].sort(() => Math.random() - 0.5);
    setzen(
      SATZ.welchesBild,
      h(
        'div',
        { class: 'vergleich' },
        ...bilder.map((b, i) => {
          const name = 'ABC'[i];
          return h(
            'button',
            { type: 'button', 'aria-label': `Bild ${name}`, onclick: () => (b.vergleich ? falsch(b) : checkliste()) },
            knotenbild(b.kurve, '', AUSSCHNITT, spiegeln),
            h('span', { 'aria-hidden': 'true' }, name),
          );
        }),
      ),
      knopf(bilder.length > 2 ? 'Keins davon' : 'Keins von beiden', () => falsch(null), 'neben'),
    );
  };

  const falsch = (b: { kurve: Knoten['kurve']; vergleich: string } | null) => {
    misslungen();
    ansagen(...(b ? [b.vergleich] : []));
    setzen(
      b ? 'Das ist noch kein richtiger ' + e.name + '.' : 'Dann hat sich ein Fehler eingeschlichen.',
      h('p', {}, b ? b.vergleich : 'So sieht der richtige Knoten aus:'),
      h('div', { class: 'loesungsbild' }, knotenbild(k.kurve, `Richtiger ${e.name}`, AUSSCHNITT, spiegeln)),
      b && h('p', { class: 'leise' }, 'So liegt er richtig.'),
      zurueckZumUeben(),
    );
  };

  const zurueckZumUeben = () => {
    const v = verlauf(k.id);
    return h(
      'div',
      { class: 'unten' },
      v.bestanden.length > 0 &&
        h('p', { class: 'leise' }, 'Deine bestandenen Proben zählen weiter. Eine neue gelungene genügt.'),
      knopf('Gleich noch einmal', knuepfen),
      verweis('Schritt für Schritt ansehen', `#/knoten/${k.id}/mitmachen`, 'neben'),
    );
  };

  const checkliste = () => {
    ansagen(SATZ.derRichtige, ...k.pruefen);
    const felder = k.pruefen.map((p) => {
      const kasten = h('input', { type: 'checkbox', onchange: () => pruefen() });
      return { kasten, zeile: h('label', {}, kasten, h('span', {}, p)) };
    });
    const bestanden = knopf('Probe bestanden', bestehen);
    const pruefen = () => (bestanden.disabled = !felder.every((f) => f.kasten.checked));
    pruefen();
    setzen(
      SATZ.derRichtige,
      h('div', { class: 'checkliste' }, ...felder.map((f) => f.zeile)),
      h(
        'div',
        { class: 'unten' },
        h('p', { class: 'leise' }, h('a', { href: `#/knoten/${k.id}/loesen` }, 'So löst du den Knoten')),
        bestanden,
        knopf(
          'Etwas davon stimmt nicht',
          () => {
            ansagen();
            misslungen();
            setzen(
              'Dann übst du ihn noch einmal.',
              h('p', {}, 'Eine Probe zählt, wenn alle Punkte zutreffen und du keine Hilfe gebraucht hast.'),
              zurueckZumUeben(),
            );
          },
          'neben',
        ),
      ),
    );
  };

  const bestehen = () => {
    ansagen();
    eintragen({ knoten: k.id, uebung: 'probe', gelungen: true, fassung: k.fassung });
    const v = verlauf(k.id);
    const stand = status(v);
    const anzahl = v.bestanden.length;
    const text = {
      Neu: '',
      'In Übung': `${anzahl} von ${PROBEN} Proben am Tau sind bestanden.`,
      Geschafft: `${PROBEN} Proben sind bestanden. „Sitzt“ kommt dazu, wenn dir Proben an drei verschiedenen Tagen über mindestens eine Woche gelingen.`,
      Sitzt: 'Auch nach einer Woche noch. Frisch ihn bis zum Törn ab und zu auf.',
    }[stand];
    setzen(
      stand === 'In Übung' ? 'Probe bestanden' : `Der ${e.name} ${stand === 'Sitzt' ? 'sitzt' : 'ist geschafft'}.`,
      h('p', { class: 'standzeile' }, standzeichen(stand), h('strong', {}, stand)),
      h('p', {}, text),
      h('p', { class: 'leise' }, `Nächste Probe am besten ${datumMitAm(v.faellig!)}. Öfter üben geht jederzeit.`),
      h(
        'div',
        { class: 'unten' },
        verweis('Fertig für jetzt', '#/heute'),
        knopf('Gleich noch eine Probe', knuepfen, 'neben'),
      ),
    );
  };

  knuepfen();
  return { titel: `Probe am Tau: ${e.name}`, el: h('div', { class: 'blatt' }, kopf('Probe am Tau', `#/knoten/${k.id}`, vorleseschalter(() => ansage)), inhalt), ende: stumm };
}

export function datumMitAm(tag: number) {
  const text = tagText(tag, heute());
  return /^\d/.test(text) ? `am ${text}` : text;
}
