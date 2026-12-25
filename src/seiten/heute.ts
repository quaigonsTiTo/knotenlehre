import { knotenbild } from '../ansicht/buehne';
import { eintrag, KATALOG } from '../daten/knoten';
import { installationAnbieten, istApple, offlineStand } from '../geraet';
import { anstehend, naechsteUebung, prognose, type Aufgabe } from '../kern/lernplan';
import { PROBEN, status } from '../kern/lernstand';
import { tagAus, tagText } from '../kern/zeit';
import { einstellungen, eintraege, ereignisse, gesichert, heute, speicherbar, termine, verlauf } from '../stand';
import { h, navigation, standzeichen, verweis, zeichen, zeile, type Seite } from '../ui';
import { datumMitAm } from './probe';

const ZAHLWORT = ['erste', 'zweite', 'dritte'];
const SICHERUNG_NACH_TAGEN = 14;

function ansage({ id, uebung }: Aufgabe): { text: string; knopf: string; ziel: string } {
  const { name } = eintrag(id)!;
  const v = verlauf(id);
  switch (uebung) {
    case 'vorfuehrung':
      return { text: 'Sieh ihn dir erst an, dann legst du ihn selbst.', knopf: `${name} ansehen`, ziel: `#/knoten/${id}/vorfuehrung` };
    case 'mitmachen':
      return { text: 'Am Bildschirm klappt er. Jetzt mit echtem Tau.', knopf: `${name} am Tau knüpfen`, ziel: `#/knoten/${id}/mitmachen` };
    case 'gefuehrt':
      return { text: 'Leg ihn jetzt selbst, die App zeigt dir den Weg.', knopf: `${name} legen`, ziel: `#/knoten/${id}/gefuehrt` };
    case 'probe': {
      const nr = v.bestanden.length;
      const text =
        status(v) === 'Sitzt'
          ? 'Zeit zum Auffrischen.'
          : nr < PROBEN
            ? `Heute ist deine ${ZAHLWORT[nr]} Probe am Tau dran.`
            : 'Heute ist wieder eine Probe am Tau dran.';
      return { text, knopf: `${name} üben`, ziel: '#/ueben' };
    }
  }
}

export function prognosetext(): { satz: string; dazu: string } | null {
  const e = eintraege();
  const toern = tagAus(termine().toernbeginn);
  const p = prognose(e, ereignisse(), heute(), toern);
  // Solange nicht alle Knoten gebaut sind, nennt die Prognose nur die vorhandenen
  const alle = e.length === KATALOG.length;
  const wer = alle ? 'Alle acht Knoten sitzen' : `${e.map(({ id }) => eintrag(id)!.name).join(', ')} ${e.length > 1 ? 'sitzen' : 'sitzt'}`;
  switch (p.art) {
    case 'frueh':
      return null;
    case 'pause':
      return { satz: 'Zwei Wochen Pause. Steig heute wieder ein.', dazu: 'Ein neuer Termin erscheint, sobald du wieder übst.' };
    case 'ohneTau':
      return { satz: 'Ohne Tau ist kein Termin abzusehen.', dazu: 'Üben am Bildschirm hilft weiter. Ob ein Knoten sitzt, zeigen erst die Proben am Tau.' };
    case 'fertig':
      return { satz: `${wer}.`, dazu: 'Bis zum Törn genügt es, alle zwei Wochen aufzufrischen.' };
    case 'termin': {
      const satz = p.tag === null ? 'Bei diesem Tempo ist noch kein Termin abzusehen.' : `${wer} voraussichtlich am ${tagText(p.tag, heute())}.`;
      const dazu =
        p.fehlen === undefined
          ? toern === null
            ? 'Geschätzt aus deinen letzten zwei Wochen.'
            : 'Das reicht bis zum Törn.'
          : p.fehlen === null
            ? 'Bis zum Törn reicht es rechnerisch nicht mehr. Üb trotzdem weiter, der Kapitän zeigt dir den Rest an Bord.'
            : `Bis zum Törn ${p.fehlen === 1 ? 'fehlt dir eine Übung' : `fehlen dir ${p.fehlen} Übungen`} pro Woche.`;
      return { satz: satz.replace('am heute', 'heute').replace('am morgen', 'morgen'), dazu };
    }
  }
}

/** Kurzer Stand für die Übersicht aller Knoten */
function standKurz(id: string) {
  const v = verlauf(id);
  const s = status(v);
  if (naechsteUebung(v, heute()) === 'probe') return 'Probe ist dran';
  if (s === 'In Übung') return v.stufe2 === null ? (v.runde ? 'Am Tau' : 'Am Bildschirm') : `${v.bestanden.length} von ${PROBEN} Proben`;
  return s === 'Neu' && v.vorfuehrungen ? 'Angesehen' : s;
}

function uebersicht() {
  const sitzen = eintraege().filter(({ verlauf: v }) => status(v) === 'Sitzt').length;
  return [
    h('h2', { class: 'fortschritt' }, `${sitzen} von ${KATALOG.length} Knoten ${sitzen === 1 ? 'sitzt' : 'sitzen'}`),
    h(
      'ul',
      { class: 'alle' },
      ...KATALOG.map((k) => {
        const inhalt = [
          standzeichen(k.knoten ? status(verlauf(k.id)) : 'Folgt'),
          h('span', {}, h('strong', {}, k.kurz ?? k.name), h('small', {}, k.knoten ? standKurz(k.id) : 'Folgt')),
        ];
        return h('li', {}, k.knoten ? h('a', { href: `#/knoten/${k.id}` }, ...inhalt) : h('div', {}, ...inhalt));
      }),
    ),
  ];
}

export function heuteSeite(): Seite {
  const liste = anstehend(eintraege(), heute());
  const dran = liste[0];
  const id = dran?.id ?? eintraege()[0].id;
  const e = eintrag(id)!;
  const naechste = eintraege()
    .map(({ verlauf: v }) => v.faellig)
    .filter((f): f is number => f !== null)
    .sort((a, b) => a - b)[0];
  const a = dran
    ? ansage(dran)
    : { text: `Nächste Probe ${datumMitAm(naechste)}.`, knopf: 'Trotzdem frei üben', ziel: '#/ueben' };

  const brauchtTau = dran?.uebung === 'mitmachen' || dran?.uebung === 'probe';

  const hinweise: Node[] = [];
  if (!speicherbar)
    hinweise.push(h('p', { class: 'kasten' }, 'Dieser Browser speichert deinen Stand nicht. Öffne die App in einem normalen Fenster, nicht im privaten Modus.'));
  if (installationAnbieten())
    hinweise.push(
      zeile(
        zeichen('geraet', 28),
        'App installieren',
        istApple() ? 'Sonst kann Safari deinen Stand löschen' : 'Dann startest du sie direkt vom Startbildschirm',
        '#/installation',
      ),
    );
  const grundlage = gesichert() ?? ereignisse()[0]?.zeit;
  if (grundlage && (Date.now() - Date.parse(grundlage)) / 86_400_000 > SICHERUNG_NACH_TAGEN)
    hinweise.push(zeile(zeichen('sichern', 28), 'Stand sichern', gesichert() ? 'Letzte Sicherung ist über zwei Wochen alt' : 'Noch nie gesichert', '#/stand'));

  const p = prognosetext();
  return {
    titel: 'Start',
    el: h(
      'div',
      { class: 'blatt mitnav' },
      h(
        'section',
        { class: 'held' },
        knotenbild(
          e.knoten!.kurve,
          `${e.name} aus hellem Tau, das lose Ende ist rot`,
          { dreh: 0.35, neig: 0.12, roll: -0.45, zoom: 1.15, x: 0, y: 0.5 },
          einstellungen().linkshaendig,
        ),
        h('div', { class: 'heldtext' }, h('span', {}, dran ? 'Als Nächstes' : 'Für heute fertig'), h('h1', { tabindex: -1 }, e.name), h('p', {}, a.text)),
        verweis(a.knopf, a.ziel, 'hell'),
      ),
      h(
        'main',
        { class: 'liste' },
        ...hinweise,
        ...uebersicht(),
        brauchtTau
          ? zeile(zeichen('knoten', 28), 'Kein Tau zur Hand?', 'Am Bildschirm frei weiterüben', '#/ueben')
          : zeile(zeichen('knoten', 28), 'Frei üben', 'Zufällige Aufgabe am Bildschirm, jederzeit', '#/ueben'),
        zeile(zeichen('frage', 28), 'So funktioniert es', 'Die vier Schritte und die Proben', '#/anleitung'),
        h(
          'p',
          { class: 'leise' },
          p?.satz ?? 'Beginne spätestens sechs Wochen vor dem Törn. Früher geht jederzeit.',
        ),
        offlineStand() !== 'nein' &&
          h('p', { class: 'leise' }, offlineStand() === 'bereit' ? 'Offline bereit' : 'Wird für offline geladen …'),
      ),
      navigation('heute'),
    ),
  };
}
