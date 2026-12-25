// Installation, Offline-Betrieb, Bildschirm wach halten und Vorlesen

interface Installationsfrage extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let frage: Installationsfrage | null = null;
const wartende = new Set<() => void>();
const melden = () => wartende.forEach((f) => f());

/** Ruft f auf, sobald sich Installation oder Offline-Betrieb ändern. Gibt die Abmeldung zurück. */
export function beiAenderung(f: () => void) {
  wartende.add(f);
  return () => void wartende.delete(f);
}

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  frage = e as Installationsfrage;
  melden();
});
addEventListener('appinstalled', () => {
  frage = null;
  melden();
});

export const istInstalliert = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** iPads melden sich als Mac, haben aber einen Touchscreen */
export const istApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const istFirefox = () => /Firefox\//.test(navigator.userAgent);
export const kannInstallieren = () => !!frage;
/** Nicht jeder Browser meldet, dass er installieren kann. Auf Handys und Tablets führt dann der Weg über das Menü. */
export const installationAnbieten = () => !istInstalliert() && (istApple() || kannInstallieren() || matchMedia('(pointer: coarse)').matches);
export async function installieren() {
  await frage?.prompt();
  frage = null;
  melden();
}

export type Offline = 'nein' | 'laedt' | 'bereit';
let offline: Offline = 'nein';
export const offlineStand = () => offline;

/**
 * Der Service Worker lädt die ganze App auf das Gerät. Eine neue Fassung wartet, bis die App das nächste Mal
 * startet, damit sie nie mitten in einer Übung wechselt.
 */
export async function offlineEinrichten() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { serviceWorker } = navigator;
  try {
    offline = serviceWorker.controller ? 'bereit' : 'laedt';
    const anmeldung = await serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
    if (anmeldung.waiting && serviceWorker.controller) {
      serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      anmeldung.waiting.postMessage({ type: 'SKIP_WAITING' });
      return;
    }
    melden();
    await serviceWorker.ready;
    offline = 'bereit';
  } catch {
    offline = serviceWorker.controller ? 'bereit' : 'nein';
  }
  melden();
}

/** Hält den Bildschirm wach, solange man mitmacht. Gibt die Freigabe zurück. */
export function wachHalten(): () => void {
  let sperre: WakeLockSentinel | null = null;
  let aktiv = true;
  const holen = async () => {
    if (!aktiv || document.visibilityState !== 'visible') return;
    try {
      const neu = await navigator.wakeLock?.request('screen');
      if (aktiv) sperre = neu ?? null;
      else void neu?.release();
    } catch {
      // Energiesparmodus oder nicht unterstützt: Der Bildschirm geht dann wie gewohnt aus
    }
  };
  document.addEventListener('visibilitychange', holen);
  void holen();
  return () => {
    aktiv = false;
    document.removeEventListener('visibilitychange', holen);
    void sperre?.release();
  };
}

export const kannVorlesen = () => 'speechSynthesis' in window;
export function vorlesen(text: string) {
  if (!kannVorlesen()) return;
  speechSynthesis.cancel();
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
export const stumm = () => {
  if (kannVorlesen()) speechSynthesis.cancel();
};
