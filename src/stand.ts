// Lernstand und Einstellungen auf diesem Gerät
import { GEBAUT } from './daten/knoten';
import type { Eintrag } from './kern/lernplan';
import { verlaufAus, zusammengefuehrt, type Ereignis } from './kern/lernstand';
import { istTermine, VORGABE, type Termine } from './kern/termine';
import { tagVon } from './kern/zeit';

export interface Einstellungen {
  linkshaendig: boolean;
  /** Schilder beim freien Üben. Beim geführten Legen sind sie immer an. */
  schilder: boolean;
  vorlesen: boolean;
  laeuftVonSelbst: boolean;
  /** auto: 3D, bis das Gerät dabei ruckelt */
  darstellung: 'auto' | '3d' | '2d';
}

interface Speicher {
  version: 1;
  ereignisse: Ereignis[];
  einstellungen: Einstellungen;
  gesichert: string | null;
  installationGezeigt: boolean;
  anleitungGezeigt: boolean;
  termine: Termine | null;
}

const SCHLUESSEL = 'knotenlehre';
const leer: Speicher = {
  version: 1,
  ereignisse: [],
  einstellungen: { linkshaendig: false, schilder: false, vorlesen: false, laeuftVonSelbst: false, darstellung: 'auto' },
  gesichert: null,
  installationGezeigt: false,
  anleitungGezeigt: false,
  termine: null,
};

/** false, wenn der Browser nichts speichern lässt, etwa in manchen privaten Fenstern */
export let speicherbar = true;

function laden(): Speicher {
  try {
    const d = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Partial<Speicher> | null;
    return { ...leer, ...d, einstellungen: { ...leer.einstellungen, ...d?.einstellungen } };
  } catch {
    return structuredClone(leer);
  }
}
let s = laden();

function speichern() {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(s));
    speicherbar = true;
  } catch {
    speicherbar = false;
  }
}

// Die App kann in zwei Fenstern offen sein: Änderungen aus dem anderen übernehmen
addEventListener('storage', (e) => {
  if (e.key === SCHLUESSEL) s = laden();
});

export const heute = () => tagVon(new Date());
export const ereignisse = () => s.ereignisse;
export const einstellungen = () => s.einstellungen;
export const gesichert = () => s.gesichert;
export const installationGezeigt = () => s.installationGezeigt;
export const termine = () => s.termine ?? VORGABE;

export function einstellen(neu: Partial<Einstellungen>) {
  s.einstellungen = { ...s.einstellungen, ...neu };
  speichern();
}

export function eintragen(e: Omit<Ereignis, 'zeit'>) {
  if (!s.ereignisse.length) void navigator.storage?.persist?.().catch(() => false);
  s.ereignisse = [...s.ereignisse, { zeit: new Date().toISOString(), ...e }];
  speichern();
}

/** Führt eine geladene Sicherung mit dem Stand zusammen und gibt die Zahl der neuen Übungen zurück. */
export function uebernehmen(neu: Ereignis[]) {
  const vorher = s.ereignisse.length;
  s.ereignisse = zusammengefuehrt(s.ereignisse, neu);
  speichern();
  return s.ereignisse.length - vorher;
}

/** Löscht Übungen, Einstellungen und gesehene Hinweise. Danach startet die App wie beim ersten Mal. */
export function zuruecksetzen() {
  s = structuredClone(leer);
  try {
    localStorage.removeItem(SCHLUESSEL);
  } catch {
    speicherbar = false;
  }
}

export function sicherungGemerkt() {
  s.gesichert = new Date().toISOString();
  speichern();
}

/** Die Anleitung erscheint einmal von selbst, aber nicht bei allen, die schon üben */
export const anleitungFaellig = () => !s.anleitungGezeigt && !s.ereignisse.length;
export function anleitungGesehen() {
  s.anleitungGezeigt = true;
  speichern();
}

export function installationGesehen() {
  s.installationGezeigt = true;
  speichern();
}

export const verlauf = (id: string) => {
  const k = GEBAUT.find((g) => g.id === id)!;
  return verlaufAus(s.ereignisse, id, k.knoten.fassung);
};
export const eintraege = (): Eintrag[] => GEBAUT.map(({ id }) => ({ id, verlauf: verlauf(id) }));

/** Holt die Termine neu, wenn Internet da ist. Offline gilt die zuletzt geladene Fassung. */
export async function termineHolen() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}termine.json`, { cache: 'no-store' });
    const d: unknown = await r.json();
    if (!r.ok || !istTermine(d)) return;
    s.termine = d;
    speichern();
  } catch {
    // offline
  }
}
