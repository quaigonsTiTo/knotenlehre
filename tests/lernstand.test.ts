import { describe, expect, it } from 'vitest';
import {
  alsSicherung,
  ausSicherung,
  status,
  verlaufAus,
  zusammengefuehrt,
  type Ereignis,
  type Uebung,
} from '../src/kern/lernstand';
import { tagVon } from '../src/kern/zeit';

/** Uhrzeit 21 Uhr Ortszeit, damit Fehler mit UTC-Tagen auffallen */
const am = (monat: number, tag: number, uebung: Uebung, gelungen = true, rest: Partial<Ereignis> = {}): Ereignis => ({
  zeit: new Date(2027, monat - 1, tag, 21).toISOString(),
  knoten: 'palstek',
  uebung,
  gelungen,
  fassung: 1,
  ...rest,
});
const stufe2 = (monat: number, tag: number) => [am(monat, tag, 'mitmachen', true, { runde: 2 }), am(monat, tag, 'gefuehrt')];
const v = (e: Ereignis[], fassung = 1) => verlaufAus(e, 'palstek', fassung);
const d = (monat: number, tag: number) => tagVon(new Date(2027, monat - 1, tag));

describe('Stand eines Knotens', () => {
  it('ist nach dem ersten eigenen Legen in Übung, Proben stehen erst nach dem Knüpfen am Tau an', () => {
    expect(status(v([]))).toBe('Neu');
    expect(status(v([am(3, 1, 'vorfuehrung')]))).toBe('Neu');
    expect(status(v([am(3, 1, 'gefuehrt')]))).toBe('In Übung');
    expect(v([am(3, 1, 'gefuehrt'), am(3, 1, 'mitmachen', true, { runde: 1 })]).faellig).toBeNull();
    expect(v(stufe2(3, 1)).faellig).toBe(d(3, 2));
  });

  it('gilt ohne Tau nie als geschafft, auch nach vielen Aufgaben am Bildschirm', () => {
    const e = [am(3, 1, 'gefuehrt'), ...Array.from({ length: 20 }, (_, i) => am(3, 2 + i, 'legen'))];
    expect(status(v(e))).toBe('In Übung');
    expect(v(e)).toMatchObject({ stufe2: null, faellig: null, bestanden: [] });
  });

  it('ist nach drei Proben am selben Tag geschafft, sitzt aber noch nicht', () => {
    const e = [...stufe2(3, 1), am(3, 1, 'probe'), am(3, 1, 'probe')];
    expect(status(v(e))).toBe('In Übung');
    expect(status(v([...e, am(3, 1, 'probe')]))).toBe('Geschafft');
  });

  it('sitzt nach drei Proben an drei Tagen über mindestens eine Woche', () => {
    const e = [...stufe2(3, 1), am(3, 2, 'probe'), am(3, 5, 'probe')];
    expect(status(v([...e, am(3, 8, 'probe')]))).toBe('Geschafft');
    expect(status(v([...e, am(3, 9, 'probe')]))).toBe('Sitzt');
    // Zwei Tage reichen auch mit großem Abstand nicht
    expect(status(v([...stufe2(3, 1), am(3, 2, 'probe'), am(3, 2, 'probe'), am(3, 20, 'probe')]))).toBe('Geschafft');
  });

  it('fällt nach einer misslungenen Probe zurück und braucht nur eine neue bestandene', () => {
    const e = [...stufe2(3, 1), am(3, 2, 'probe'), am(3, 5, 'probe'), am(3, 12, 'probe'), am(3, 26, 'probe', false)];
    expect(status(v(e))).toBe('In Übung');
    expect(status(v([...e, am(3, 27, 'probe')]))).toBe('Sitzt');
  });

  it('legt Wiederholungen nach 1, 3, 7 und 14 Tagen, nach einem Fehler von vorn', () => {
    const e = stufe2(3, 1);
    expect(v(e).faellig).toBe(d(3, 2));
    e.push(am(3, 2, 'probe'));
    expect(v(e).faellig).toBe(d(3, 5));
    e.push(am(3, 5, 'probe'));
    expect(v(e).faellig).toBe(d(3, 12));
    e.push(am(3, 12, 'probe'));
    expect(v(e).faellig).toBe(d(3, 26));
    // über die Umstellung auf Sommerzeit hinweg (28. März 2027)
    e.push(am(3, 26, 'probe'));
    expect(v(e).faellig).toBe(d(4, 9));
    e.push(am(4, 9, 'probe', false));
    expect(v(e).faellig).toBe(d(4, 10));
    e.push(am(4, 10, 'probe'));
    expect(v(e).faellig).toBe(d(4, 13));
  });

  it('setzt nach einem geänderten Handgriff auf „In Übung“ zurück', () => {
    const e = [...stufe2(3, 1), am(3, 2, 'probe'), am(3, 5, 'probe'), am(3, 12, 'probe')];
    expect(status(v(e))).toBe('Sitzt');
    expect(status(v(e, 2))).toBe('In Übung');
    expect(v(e, 2).geaendert).toBe(true);
    expect(v([...e, am(3, 20, 'probe', true, { fassung: 2 })], 2)).toMatchObject({ geaendert: false, bestanden: [d(3, 20)] });
  });
});

describe('Sicherung', () => {
  const a = [...stufe2(3, 1), am(3, 2, 'probe')];
  it('kommt unverändert zurück', () => expect(ausSicherung(alsSicherung(a))).toEqual(a));

  it('wird mit dem vorhandenen Stand zusammengeführt, ohne doppelt zu zählen', () => {
    const b = [...a, am(3, 5, 'probe')];
    const c = [...a, am(3, 4, 'probe')];
    const alle = zusammengefuehrt(b, c);
    expect(alle).toHaveLength(5);
    expect(alle.map((e) => e.zeit)).toEqual(alle.map((e) => e.zeit).toSorted());
  });

  it('lehnt fremde und beschädigte Dateien ab', () => {
    for (const text of ['', 'null', '{}', '[1]', '{"art":"etwas anderes","ereignisse":[]}'])
      expect(ausSicherung(text)).toBeNull();
    expect(ausSicherung(alsSicherung(a).replace('"probe"', '"tanzen"'))).toBeNull();
    expect(ausSicherung(alsSicherung(a).replace(/2027-[^"]+/, 'gestern'))).toBeNull();
  });
});
