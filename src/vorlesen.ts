// Vorlesen: eingesprochene Sätze, die mit der App offline liegen. Fehlt einer, spricht die Stimme des Geräts.
import type { Knoten } from './daten/typen';
import texte from './ton/texte.json' with { type: 'json' };

const dateien = import.meta.glob<string>('./ton/*.mp3', { eager: true, query: '?url', import: 'default' });
const aufnahme = (text: string) => {
  const name = (texte as Record<string, string>)[text];
  return name && dateien[`./ton/${name}.mp3`];
};

/** Was in der Runde mit voller und mit halber Hilfe gesprochen wird */
export const mitSchritt = (k: Knoten, i: number) => `Schritt ${i + 1}. ${k.schritte[i].text}`;
export const nurMerkhilfe = (k: Knoten, i: number) => k.schritte[i].merk ?? mitSchritt(k, i);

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

/** Lädt die Sätze eines Knotens, damit sie beim Antippen sofort kommen */
export function vorbereiten(k: Knoten) {
  k.schritte.forEach((_, i) => {
    for (const text of [mitSchritt(k, i), nurMerkhilfe(k, i)]) {
      const url = aufnahme(text);
      if (url) laden(url).catch(() => {});
    }
  });
}

let auftrag = 0;
export async function vorlesen(text: string) {
  stumm();
  const nr = auftrag;
  const url = aufnahme(text);
  if (!url) return geraetestimme(text);
  try {
    const ton = await laden(url);
    if (nr !== auftrag) return;
    spieler.src = ton;
    await spieler.play();
  } catch (e) {
    // Abgebrochen durch den nächsten Satz oder vom Browser ohne Antippen nicht erlaubt
    if (nr !== auftrag || (e as DOMException).name === 'NotAllowedError') return;
    geraetestimme(text);
  }
}

export function stumm() {
  auftrag++;
  spieler.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

function geraetestimme(text: string) {
  if (!('speechSynthesis' in window)) return;
  const satz = new SpeechSynthesisUtterance(text);
  satz.lang = 'de-DE';
  const stimme = speechSynthesis
    .getVoices()
    .filter((v) => v.lang.replace('_', '-').startsWith('de'))
    .sort((a, b) => Number(b.localService) - Number(a.localService))[0];
  if (stimme) satz.voice = stimme;
  satz.rate = 0.95;
  speechSynthesis.speak(satz);
}
