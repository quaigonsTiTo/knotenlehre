// Legen am Bildschirm, geführt (Stufe 2) und frei (Stufe 4), mit Bewertung und Lösung
import { Legeflaeche } from '../ansicht/legen';
import type { Katalogeintrag } from '../daten/knoten';
import { istEin, istKein, saetzeZu, SATZ } from '../daten/sprechtexte';
import type { Knoten } from '../daten/typen';
import type { Urteil } from '../kern/bewertung';
import { einstellen, einstellungen, eintragen } from '../stand';
import { sprich, stumm, vorbereiten, vorleseschalter } from '../vorlesen';
import { h, knopf, kopf, legende, schalter, verweis, wahl, type Seite } from '../ui';
import { geschafft } from './geschafft';

interface Optionen {
  gefuehrt: boolean;
  /** Freies Üben: Der Knoten zur Aufgabe war im ersten Anlauf richtig gewählt */
  wahlRichtig?: boolean;
}

export function legen(e: Katalogeintrag & { knoten: Knoten }, { gefuehrt, wahlRichtig }: Optionen): Seite {
  const k = e.knoten;
  const el = h('div', { class: 'uebung' });
  const titel = gefuehrt ? `${e.name} geführt legen` : `${e.name} legen`;
  const spiegeln = einstellungen().linkshaendig;
  let versuche = 0;
  let hilfe = false;
  let danach: Seite | null = null;
  /** Was gerade vorgelesen wird, solange man legt oder die Rückmeldung liest */
  let ansage: string[] = [];
  let angesagt = '';
  let uhr = 0;
  vorbereiten([...saetzeZu(e), ...Object.values(SATZ)]);

  const flaeche = new Legeflaeche(k, {
    spiegeln,
    schilder: gefuehrt || einstellungen().schilder,
    weg: gefuehrt,
    geaendert: () => anpassen(),
  });

  const hinweis = h('p', { class: 'hinweis', 'aria-live': 'polite' });
  const lage = wahl(
    'Loses Ende läuft',
    [
      ['oben', 'oben'],
      ['unten', 'unten'],
    ] as const,
    'oben',
    (w) => {
      flaeche.setze({ oben: w === 'oben' });
      anpassen();
    },
    'lage',
  );
  const zurueck = knopf('Zurück', () => flaeche.zurueck(), 'klein');
  const neu = knopf('Neu', () => flaeche.neu(), 'klein');
  const schilder = schalter('Schilder', gefuehrt || einstellungen().schilder, (an) => {
    flaeche.setze({ schilder: an });
    // Gemerkt wird die Wahl nur fürs freie Üben, beim Kennenlernen sind die Schilder immer an
    if (!gefuehrt) einstellen({ schilder: an });
  });
  const werkzeug = h(
    'section',
    { class: 'feld' },
    hinweis,
    h('div', { class: 'lagezeile' }, h('span', {}, 'Loses Ende läuft'), lage.el),
    h('div', { class: 'drei' }, zurueck, neu, schilder),
    knopf('Prüfen', () => pruefen()),
  );
  const feld = h('div', { class: 'feldhalter' }, werkzeug);

  const hilfeKnopf = gefuehrt
    ? null
    : knopf(
        'Hilfe',
        () => {
          hilfe = true;
          flaeche.setze({ weg: true });
          hilfeKnopf!.disabled = true;
          anpassen();
        },
        'klein',
        { class: 'knopf klein hell' },
      );

  /** Sagt nur, was neu ist, und erst, wenn der Finger kurz im selben Abschnitt bleibt */
  let letzterSchritt = '';
  const ansagen = (schritt: string, dazu: string) => {
    ansage = [schritt, dazu].filter(Boolean);
    const kennung = ansage.join(' ');
    if (kennung === angesagt) return;
    angesagt = kennung;
    clearTimeout(uhr);
    uhr = window.setTimeout(() => {
      void sprich(schritt !== letzterSchritt && schritt, dazu);
      letzterSchritt = schritt;
    }, 350);
  };

  const anpassen = () => {
    lage.setzen(flaeche.oben ? 'oben' : 'unten');
    zurueck.disabled = neu.disabled = !flaeche.begonnen;
    if (!gefuehrt && !hilfe) {
      ansage = [];
      hinweis.textContent = 'Zieh irgendwo, das rote Ende folgt. Tippe eine Kreuzung an, um oben und unten zu tauschen.';
      return;
    }
    const n = flaeche.naechstes();
    const schritt = flaeche.begonnen ? (k.legevorlage?.schritte[n.schritt] ?? k.schritte[n.schritt].kurz) : SATZ.ziehen;
    ansagen(
      n.fertig ? '' : schritt,
      n.fertig ? SATZ.wegGelegt : n.oben === null ? '' : n.oben ? SATZ.naechsteOben : SATZ.naechsteUnten,
    );
    hinweis.replaceChildren(
      ...(n.fertig
        ? [SATZ.wegGelegt]
        : [
            schritt,
            ...(n.oben === null
              ? []
              : [' An der nächsten Kreuzung läuft es ', h('strong', {}, n.oben ? 'oben' : 'unten'), '.']),
          ]),
    );
  };

  const rueckmeldung = (u: Urteil, mitLoesung: boolean): string => {
    switch (u.art) {
      case 'vertauscht':
        if (mitLoesung)
          return SATZ.vertauschtMitLoesung;
        if (u.stellen.length === 1 && u.stellen[0] === 0) return k.ersteKreuzung;
        return u.stellen.length === 1 ? SATZ.eineStelle : SATZ.mehrereStellen;
      case 'fehler':
        return k.fehlerfassungen.find((f) => f.name === u.name)!.rueckmeldung;
      case 'unfertig':
        return `${SATZ.unfertig} Bisher kreuzt sich das Tau ${u.anzahl ? `${u.anzahl}-mal` : 'noch gar nicht'}.`;
      case 'hinweis':
        return u.text;
      case 'zuviel':
        return SATZ.zuviel;
      default:
        return istKein(e.name);
    }
  };

  const pruefen = () => {
    const u = flaeche.bewerten();
    if (u.art === 'richtig') return richtig(u.spiegelbild !== spiegeln);
    versuche++;
    flaeche.gesperrt = true;
    if (hilfeKnopf) hilfeKnopf.hidden = true;
    flaeche.setze({});
    const loesungZeigen = !gefuehrt && versuche >= 2;
    if (loesungZeigen)
      eintragen({ knoten: k.id, uebung: 'legen', gelungen: false, fassung: k.fassung, hilfe, wahl: wahlRichtig });

    const text = rueckmeldung(u, loesungZeigen);
    clearTimeout(uhr);
    // Die Zahl der Kreuzungen steht nur im Text
    ansage = [u.art === 'unfertig' ? SATZ.unfertig : text];
    void sprich(...ansage);
    const meldung = h('h2', { tabindex: -1 }, 'Noch nicht');
    const verbessern = () => {
      flaeche.gesperrt = false;
      stumm();
      angesagt = letzterSchritt = '';
      if (hilfeKnopf) hilfeKnopf.hidden = false;
      flaeche.setze({ loesung: false });
      feld.replaceChildren(werkzeug);
      anpassen();
      hinweis.focus();
    };
    const ansicht = wahl(
      'Ansicht',
      [
        ['eigene', 'Deine Zeichnung'],
        ['loesung', 'Lösung'],
      ] as const,
      'loesung',
      (w) => flaeche.setze({ loesung: w === 'loesung' }),
    );
    if (loesungZeigen) flaeche.setze({ loesung: true });
    feld.replaceChildren(
      h(
        'section',
        { class: 'feld' },
        h('div', { role: 'status' }, meldung, h('p', {}, text)),
        loesungZeigen && ansicht.el,
        h(
          'div',
          { class: 'unten' },
          ...(loesungZeigen
            ? [
                knopf('Noch einmal von vorn', () => {
                  versuche = 0;
                  flaeche.neu();
                  verbessern();
                }),
                verweis('Schritte noch einmal ansehen', `#/knoten/${k.id}/vorfuehrung`, 'neben'),
              ]
            : [
                knopf('Selbst verbessern', verbessern),
                !gefuehrt && h('p', { class: 'leise mitte' }, 'Nach dem zweiten Versuch siehst du die Lösung.'),
              ]),
        ),
      ),
    );
    meldung.focus({ preventScroll: true });
  };

  const richtig = (spiegelbild: boolean) => {
    const gelegt = spiegelbild !== spiegeln;
    if (gefuehrt) eintragen({ knoten: k.id, uebung: 'gefuehrt', gelungen: true, fassung: k.fassung });
    else eintragen({ knoten: k.id, uebung: 'legen', gelungen: true, fassung: k.fassung, hilfe, wahl: wahlRichtig });
    const saetze = [
      k.richtig ?? istEin(e.name, spiegelbild),
      wahlRichtig === false && SATZ.zweiterAnlauf,
      !k.bauteil && SATZ.festziehen,
    ].filter((s) => !!s);
    clearTimeout(uhr);
    void sprich(...saetze);
    danach = geschafft(e, {
      titel,
      urteil: hilfe ? 'Richtig mit Hilfe' : 'Richtig',
      text: saetze.join(' '),
      spiegeln: gelegt,
      gefuehrt,
    });
    flaeche.ende();
    el.replaceWith(danach.el);
    danach.el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };

  el.append(
    kopf(titel, gefuehrt ? `#/knoten/${k.id}` : '#/heute', hilfeKnopf, vorleseschalter(() => ansage)),
    flaeche.el,
    legende('schilder', 'ende', ...(gefuehrt ? (['weg'] as const) : [])),
    feld,
  );
  hinweis.tabIndex = -1;
  anpassen();
  return {
    titel,
    el,
    ende: () => {
      clearTimeout(uhr);
      stumm();
      flaeche.ende();
      danach?.ende?.();
    },
  };
}
