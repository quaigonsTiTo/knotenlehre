// Installation, Offline-Betrieb, Bildschirm wach halten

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
export const istFirefoxAndroid = () => istFirefox() && /Android/.test(navigator.userAgent);
export const kannInstallieren = () => !!frage;
/** Nicht jeder Browser meldet, dass er installieren kann. Auf Handys und Tablets führt dann der Weg über das Menü. */
export const installationAnbieten = () => !istInstalliert() && (istApple() || kannInstallieren() || matchMedia('(pointer: coarse)').matches);
export async function installieren() {
  await frage?.prompt();
  frage = null;
  melden();
}

export type Offline = 'nein' | 'laedt' | 'bereit';
let offline: Offline = !('serviceWorker' in navigator) || import.meta.env.DEV ? 'nein' : navigator.serviceWorker.controller ? 'bereit' : 'laedt';
export const offlineStand = () => offline;

/**
 * Der Service Worker lädt die ganze App auf das Gerät. Eine neue Fassung wartet, bis die App das nächste Mal
 * startet, damit sie nie mitten in einer Übung wechselt.
 */
export async function offlineEinrichten() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { serviceWorker } = navigator;
  try {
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

declare const __FASSUNG__: string;
export const FASSUNG = new Date(__FASSUNG__);

export type Aktualitaet = 'aktuell' | 'neu' | 'offline' | 'unbekannt';
/** Fragt online nach einer neueren Fassung und wartet, bis sie ganz auf dem Gerät ist. */
export async function aktualitaet(): Promise<Aktualitaet> {
  if (offline === 'nein') return 'unbekannt';
  if (!navigator.onLine) return 'offline';
  const anmeldung = await navigator.serviceWorker.getRegistration();
  // Beim allerersten Besuch kommt die Seite gerade frisch aus dem Netz
  if (!anmeldung?.active) return 'aktuell';
  try {
    await anmeldung.update();
  } catch {
    return 'offline';
  }
  const neu = anmeldung.installing ?? anmeldung.waiting;
  if (!neu) return 'aktuell';
  if (neu.state === 'installing') await new Promise((fertig) => neu.addEventListener('statechange', fertig, { once: true }));
  return neu.state === 'redundant' ? 'offline' : 'neu';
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
