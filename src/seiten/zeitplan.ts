import { eintrag } from '../daten/knoten';
import { aktualitaet, beiAenderung, FASSUNG, installationAnbieten, installieren, istApple, istFirefox, istInstalliert, kannInstallieren, offlineStand } from '../geraet';
import { naechsteUebung } from '../kern/lernplan';
import { alsSicherung, ausSicherung, PROBEN, status } from '../kern/lernstand';
import { tagAus, tagText, tagVon } from '../kern/zeit';
import {
  anleitungFaellig,
  einstellen,
  einstellungen,
  eintraege,
  ereignisse,
  gesichert,
  heute,
  installationGesehen,
  sicherungGemerkt,
  termine,
  uebernehmen,
  zuruecksetzen,
} from '../stand';
import { h, knopf, kopf, navigation, standzeichen, verweis, wahl, type Seite } from '../ui';
import { prognosetext } from './heute';

const gross = (t: string) => t[0].toUpperCase() + t.slice(1);

export function zeitplan(): Seite {
  const p = prognosetext();
  const jetzt = heute();
  const t = termine();
  const UEBUNGSTEXT = { vorfuehrung: 'Vorführung ansehen', mitmachen: 'Am Tau mitmachen', gefuehrt: 'Geführt legen', probe: '' };

  const punkte: { tag: number | null; wann: string; was: string; dazu: string; bild: Node; href?: string }[] = [];
  for (const { id, verlauf: v } of eintraege()) {
    const uebung = naechsteUebung(v, jetzt);
    const tag = uebung ? jetzt : v.faellig;
    if (tag === null) continue;
    const nr = v.bestanden.length + 1;
    punkte.push({
      tag,
      wann: gross(tagText(tag, jetzt)),
      was: eintrag(id)!.name,
      dazu: (uebung && UEBUNGSTEXT[uebung]) || (nr <= PROBEN ? `Probe ${nr} von ${PROBEN} am Tau` : 'Auffrischen am Tau'),
      bild: standzeichen(status(v)),
      href: `#/knoten/${id}`,
    });
  }
  for (const o of t.online) {
    const tag = tagAus(o.datum);
    if (tag !== null && tag < jetzt) continue;
    punkte.push({
      tag,
      wann: tag === null ? 'Datum offen' : `${gross(tagText(tag, jetzt))}${o.uhrzeit ? `, ${o.uhrzeit} Uhr` : ''}`,
      was: o.thema,
      dazu: o.inhalt,
      bild: standzeichen('Neu'),
    });
  }
  // Termine mit Datum der Reihe nach, offene dahinter
  punkte.sort((a, b) => (a.tag ?? Infinity) - (b.tag ?? Infinity) || 0);
  const beginn = tagAus(t.toernbeginn);
  punkte.push({
    tag: beginn,
    wann: beginn === null ? t.toernbeginnUngefaehr : tagText(beginn, jetzt),
    was: 'Törnbeginn',
    dazu: 'Kurz vorzeigen, dann ablegen',
    bild: standzeichen('Neu'),
  });

  return {
    titel: 'Zeitplan',
    el: h(
      'div',
      { class: 'blatt mitnav' },
      h(
        'section',
        { class: 'plankopf' },
        h('h1', { tabindex: -1 }, 'Zeitplan'),
        h('p', { class: 'planansage' }, p?.satz ?? 'Beginne spätestens sechs Wochen vor dem Törn.'),
        h('p', {}, p?.dazu ?? 'Früher geht jederzeit. Nach einer Woche Üben schätzt die App, wann deine Knoten sitzen.'),
      ),
      h(
        'main',
        { class: 'liste' },
        h(
          'ol',
          { class: 'plan' },
          ...punkte.map((x) =>
            h(
              'li',
              {},
              x.bild,
              h('span', {}, h('small', {}, x.wann), x.href ? h('a', { href: x.href }, x.was) : h('strong', {}, x.was), h('span', {}, x.dazu)),
            ),
          ),
        ),
        verweis('Stand und Einstellungen', '#/stand', 'neben'),
      ),
      navigation('zeitplan'),
    ),
  };
}

async function sichern(): Promise<string> {
  const name = `Knotenstand_${new Date().toLocaleDateString('sv-SE')}.txt`;
  // Als Textdatei, weil manche Browser andere Dateiarten nicht teilen
  const datei = new File([alsSicherung(ereignisse())], name, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [datei] }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [datei], title: name });
      sicherungGemerkt();
      return 'Gesichert.';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'Nicht gesichert, du hast abgebrochen.';
      // sonst herunterladen
    }
  }
  const url = URL.createObjectURL(datei);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  sicherungGemerkt();
  return `Gesichert als „${name}“ in deinen Downloads.`;
}

export function standSeite(): Seite {
  const meldung = h('p', { role: 'status', class: 'meldung' });
  const letzte = h('p', { class: 'leise' });
  const auffrischen = () => {
    const g = gesichert();
    letzte.textContent = g ? `Letzte Sicherung: ${tagText(tagVon(new Date(g)), heute())}` : 'Noch keine Sicherung';
  };
  auffrischen();
  const datei = h('input', {
    type: 'file',
    accept: '.txt,.json,text/plain,application/json',
    hidden: true,
    onchange: async () => {
      const f = datei.files?.[0];
      datei.value = '';
      if (!f) return;
      const neu = ausSicherung(await f.text());
      if (!neu) {
        meldung.textContent = 'Das ist keine Sicherung der Knoten-App. Dein Stand ist unverändert.';
        return;
      }
      const anzahl = uebernehmen(neu);
      meldung.textContent = anzahl
        ? `Geladen. ${anzahl === 1 ? 'Eine Übung ist' : `${anzahl} Übungen sind`} dazugekommen.`
        : 'Alle Übungen aus der Datei waren schon da.';
    },
  });
  const frage = h('p', { tabindex: -1 }, 'Übungen und Einstellungen auf diesem Gerät werden gelöscht. Nur eine Sicherung bringt die Übungen zurück.');
  const nachfrage = h(
    'div',
    { class: 'nachfrage', hidden: true },
    frage,
    h(
      'div',
      { class: 'zwei' },
      knopf('Ja, löschen', () => {
        zuruecksetzen();
        // Ohne Raute lädt die Seite neu und beginnt wie beim ersten Start
        location.replace(import.meta.env.BASE_URL);
      }, 'haupt'),
      knopf('Abbrechen', () => {
        nachfrage.hidden = true;
        loeschen.hidden = false;
        loeschen.focus();
      }, 'neben'),
    ),
  );
  const loeschen = knopf('Fortschritt zurücksetzen', () => {
    loeschen.hidden = true;
    nachfrage.hidden = false;
    frage.focus();
  }, 'neben');
  const neueste = h('p', {}, 'Sucht nach einer neueren Fassung …');
  // Beim Neuladen übernimmt die App die wartende Fassung
  const aktualisieren = knopf('Jetzt aktualisieren', () => location.reload(), 'haupt', { hidden: true });
  void aktualitaet().then((a) => {
    neueste.textContent = {
      aktuell: 'Du hast die neueste Fassung.',
      neu: 'Eine neuere Fassung ist geladen.',
      offline: 'Keine Verbindung. Ob es eine neuere Fassung gibt, lässt sich gerade nicht prüfen.',
      unbekannt: 'Ob es eine neuere Fassung gibt, lässt sich in diesem Browser nicht prüfen.',
    }[a];
    aktualisieren.hidden = a !== 'neu';
  });
  const offlineText = h('p', {});
  const offlineZeigen = () => {
    offlineText.textContent = {
      nein: 'Offline-Betrieb ist in diesem Browser nicht möglich.',
      laedt: 'Die App wird für offline geladen …',
      bereit: 'Offline bereit. Du brauchst kein Internet mehr.',
    }[offlineStand()];
  };
  offlineZeigen();
  const einst = einstellungen();
  const paar = (titel: string, text: string, el: Node) =>
    h('div', { class: 'einstellung' }, h('div', {}, h('strong', {}, titel), h('small', {}, text)), el);

  return {
    titel: 'Stand und Einstellungen',
    el: h(
      'div',
      { class: 'blatt' },
      kopf('Stand und Einstellungen', '#/zeitplan'),
      h(
        'main',
        { class: 'textseite' },
        h('h2', {}, 'Stand sichern'),
        h('p', {}, 'Dein Lernstand liegt nur auf diesem Gerät. Die Sicherung ist eine kleine Datei. Leg sie ab oder schick sie dir selbst.'),
        h(
          'div',
          { class: 'zwei' },
          knopf('Stand sichern', async () => {
            meldung.textContent = await sichern();
            auffrischen();
          }, 'haupt', { disabled: !ereignisse().length }),
          knopf('Stand laden', () => datei.click(), 'neben'),
        ),
        datei,
        meldung,
        letzte,
        h('p', { class: 'leise' }, 'Laden ergänzt deinen Stand. Es geht nichts verloren.'),
        h('h2', {}, 'Einstellungen'),
        paar(
          'Haltung',
          'Spiegelt alle Bilder und Bewegungen',
          wahl('Haltung', [['r', 'Rechtshändig'], ['l', 'Linkshändig']] as const, einst.linkshaendig ? 'l' : 'r', (w) => einstellen({ linkshaendig: w === 'l' })).el,
        ),
        paar(
          'Darstellung',
          'Zeichnung wählen, wenn 3D ruckelt',
          wahl('Darstellung', [['3d', '3D'], ['2d', 'Zeichnung']] as const, einst.darstellung === '2d' ? '2d' : '3d', (w) => einstellen({ darstellung: w })).el,
        ),
        h('h2', {}, 'Von vorn beginnen'),
        h('p', {}, 'Setzt die App auf den Stand beim ersten Start zurück, mit Anleitung und ohne Übungen.'),
        loeschen,
        nachfrage,
        h('h2', {}, 'Dieses Gerät'),
        h('p', {}, `Fassung vom ${FASSUNG.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })} Uhr`),
        neueste,
        aktualisieren,
        offlineText,
        istInstalliert()
          ? h('p', {}, 'Auf dem Startbildschirm installiert.')
          : installationAnbieten() && verweis('App installieren', '#/installation', 'neben'),
        h('p', { class: 'leise' }, h('a', { href: 'https://github.com/quaigonsTiTo/knotenlehre/blob/main/LICENSE.md', target: '_blank', rel: 'noopener' }, 'Lizenz für Knotenlehre')),
        h('p', { class: 'leise' }, h('a', { href: 'lizenzen.txt', target: '_blank' }, 'Lizenzen der verwendeten Schriften und Bibliotheken')),
      ),
    ),
    ende: beiAenderung(offlineZeigen),
  };
}

export function installation(): Seite {
  installationGesehen();
  const el = h('div', { class: 'aufgabe installation' });
  const bild = (pfad: string) => {
    const s = h('span', { class: 'taste', 'aria-hidden': 'true' });
    s.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${pfad}"/></svg>`;
    return s;
  };
  const apple = istApple();
  const wegOhneApple = h('div', {});
  // Chrome meldet die Möglichkeit zu installieren oft erst einige Sekunden nach dem Öffnen
  const auffrischen = () =>
    wegOhneApple.replaceChildren(
      kannInstallieren()
        ? knopf('App installieren', async () => {
            await installieren();
            location.hash = '#/heute';
          }, 'hell')
        : h(
            'ol',
            {},
            h('li', {}, bild('M12 5v.01M12 12v.01M12 19v.01'), h('span', {}, istFirefox() ? 'Tippe neben der Adresse auf die drei Punkte.' : 'Öffne die Seite in Chrome und tippe oben rechts auf die drei Punkte.')),
            h('li', {}, bild('M5 4h14v16H5zM12 9v6M9 12h6'), h('span', {}, istFirefox() ? 'Wähle „App zum Startbildschirm hinzufügen“. Der Eintrag kann unter „Mehr“ liegen.' : 'Wähle „Zum Startbildschirm hinzufügen“ oder „App installieren“.')),
            h('li', {}, bild('M5 13l4 4 10-11'), h('span', {}, 'Bestätige und öffne die App vom Startbildschirm.')),
          ),
    );
  auffrischen();
  el.append(
    kopf('Installieren', '#/heute'),
    h('h2', {}, 'Hol die App auf deinen Startbildschirm.'),
    h(
      'section',
      {},
      h(
        'p',
        { class: 'wahlfrage' },
        apple
          ? 'So bleibt dein Lernstand erhalten. Im Browser darf Safari ihn nach sieben Tagen ohne Nutzung löschen. Installiere, bevor du mit dem Üben beginnst, denn der Stand zieht nicht mit um.'
          : 'Dann startest du sie direkt vom Startbildschirm. Offline läuft sie auch im Browser, sobald sie einmal geladen ist.',
      ),
      apple &&
        h(
          'ol',
          {},
          h('li', {}, bild('M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1'), h('span', {}, 'Öffne die Seite in Safari und tippe auf „Teilen“. Siehst du das Zeichen nicht, tippe erst auf die drei Punkte neben der Adresse.')),
          h('li', {}, bild('M5 4h14v16H5zM12 9v6M9 12h6'), h('span', {}, 'Wähle weiter unten „Zum Home-Bildschirm“. Der Schalter „Als Web-App öffnen“ bleibt an, falls er erscheint.')),
          h('li', {}, bild('M5 13l4 4 10-11'), h('span', {}, 'Tippe auf „Hinzufügen“ und öffne die App vom Home-Bildschirm.')),
        ),
      !apple && wegOhneApple,
      verweis(apple ? 'Erst einmal ohne ansehen' : 'Später', anleitungFaellig() ? '#/anleitung' : '#/heute', 'hell'),
    ),
  );
  return { titel: 'Installieren', el, ende: beiAenderung(auffrischen) };
}
