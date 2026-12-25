// Vorlesen: eingesprochene Sätze, die mit der App offline liegen. Fehlt einer, spricht die Stimme des Geräts.
import { einstellen, einstellungen } from './stand';
import texte from './ton/texte.json' with { type: 'json' };
import { schalter } from './ui';

const dateien = import.meta.glob<string>('./ton/*.mp3', { eager: true, query: '?url', import: 'default' });
const aufnahme = (text: string) => {
  const name = (texte as Record<string, string>)[text];
  return name && dateien[`./ton/${name}.mp3`];
};

// Ein einziger Spieler: Das iPhone erlaubt Ton ohne neues Antippen nur für ein Element, das schon einmal gespielt hat
const spieler = new Audio();
const geladen = new Map<string, Promise<string>>();
/** Als Ganzes geladen, weil Safari Ton aus dem Offline-Speicher sonst stückweise anfordert und nicht abspielt */
const laden = (url: string) => {
  let l = geladen.get(url);
  if (!l) {
    l = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => URL.createObjectURL(b));
    l.catch(() => geladen.delete(url));
    geladen.set(url, l);
  }
  return l;
};

/** Lädt Sätze vorab, damit sie beim Antippen sofort kommen */
export function vorbereiten(saetze: readonly string[]) {
  for (const satz of saetze) {
    const url = aufnahme(satz);
    if (url) laden(url).catch(() => {});
  }
}

let auftrag = 0;
let abbrechen = () => {};

/** Spricht die Sätze nacheinander. Endet auch, wenn etwas anderes dazwischenkommt. */
async function vorlesen(saetze: readonly string[]) {
  stumm();
  const nr = auftrag;
  for (const satz of saetze) {
    const url = aufnahme(satz);
    try {
      if (!url) await geraetestimme(satz);
      else {
        const ton = await laden(url);
        if (nr !== auftrag) return;
        await abspielen(ton);
      }
    } catch (e) {
      if (nr !== auftrag) return;
      // Ohne Antippen nicht erlaubt: Beim nächsten Antippen geht es
      if ((e as DOMException).name === 'NotAllowedError') return;
      await geraetestimme(satz);
    }
    if (nr !== auftrag) return;
  }
}

function abspielen(ton: string) {
  return new Promise<void>((fertig, fehler) => {
    abbrechen = fertig;
    spieler.onended = () => fertig();
    spieler.onerror = () => fehler(new Error('Ton nicht abspielbar'));
    spieler.src = ton;
    spieler.play().catch(fehler);
  });
}

export function stumm() {
  auftrag++;
  spieler.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  abbrechen();
}

function geraetestimme(text: string) {
  return new Promise<void>((fertig) => {
    if (!('speechSynthesis' in window)) return fertig();
    const satz = new SpeechSynthesisUtterance(text);
    satz.lang = 'de-DE';
    const stimme = speechSynthesis
      .getVoices()
      .filter((v) => v.lang.replace('_', '-').startsWith('de'))
      .sort((a, b) => Number(b.localService) - Number(a.localService))[0];
    if (stimme) satz.voice = stimme;
    satz.rate = 0.95;
    abbrechen = fertig;
    satz.onend = satz.onerror = () => fertig();
    // Manche Browser melden das Ende nicht
    setTimeout(fertig, 2000 + text.length * 100);
    speechSynthesis.speak(satz);
  });
}

/** Liest vor, wenn das Vorlesen eingeschaltet ist */
export const sprich = (...saetze: (string | false | null | undefined)[]) =>
  einstellungen().vorlesen ? vorlesen(saetze.filter((s): s is string => !!s)) : Promise.resolve();

/** Schalter fürs Vorlesen. Beim Einschalten liest er gleich vor, was gerade zu sehen ist. */
export function vorleseschalter(jetzt: () => (string | false | null | undefined)[], mitText = false) {
  const k = schalter(
    mitText && 'Vorlesen',
    einstellungen().vorlesen,
    (an) => {
      einstellen({ vorlesen: an });
      if (an) void sprich(...jetzt());
      else stumm();
    },
    'ton',
  );
  if (!mitText) {
    k.setAttribute('aria-label', 'Vorlesen');
    k.classList.add('nurbild');
  }
  return k;
}
