import { describe, expect, it } from 'vitest';
import { anstehend, losen, naechsteUebung, prognose, type Eintrag } from '../src/kern/lernplan';
import { leererVerlauf, probeEintragen, stufe2Geschafft, verlaufAus, type Ereignis } from '../src/kern/lernstand';
import { istTermine, VORGABE } from '../src/kern/termine';
import { tagAus, tagText, tagVon } from '../src/kern/zeit';

const geuebt = (id: string, stufe2: number, proben: [number, boolean][] = []): Eintrag => {
  const verlauf = leererVerlauf();
  verlauf.vorfuehrungen = 2;
  stufe2Geschafft(verlauf, stufe2);
  for (const [tag, ok] of proben) probeEintragen(verlauf, tag, ok);
  return { id, verlauf };
};
const neu = (id: string): Eintrag => ({ id, verlauf: leererVerlauf() });

describe('Nächste Übung', () => {
  it('nimmt zuerst die am längsten überfällige Probe, danach den nächsten neuen Knoten', () => {
    const e = [neu('a'), geuebt('b', 5), geuebt('c', 2), geuebt('d', 9)];
    expect(anstehend(e, 9)).toEqual([
      { id: 'c', uebung: 'probe' },
      { id: 'b', uebung: 'probe' },
      { id: 'a', uebung: 'vorfuehrung' },
    ]);
  });

  it('führt vom Ansehen über den Bildschirm ans Tau', () => {
    const v = leererVerlauf();
    expect(naechsteUebung(v, 9)).toBe('vorfuehrung');
    v.vorfuehrungen = 1;
    expect(naechsteUebung(v, 9)).toBe('gefuehrt');
    v.gefuehrt = true;
    expect(naechsteUebung(v, 9)).toBe('mitmachen');
    // Ohne Tau geht es mit freiem Üben weiter
    expect(losen([{ id: 'a', verlauf: v }], 9)).toBe('a');
  });

  it('lost nur schon gelegte Knoten und bevorzugt fällige und fehlerhafte', () => {
    expect(losen([neu('a')], 9)).toBeNull();
    const e = [neu('a'), geuebt('ruhig', 9), geuebt('dran', 7, [[8, false]])];
    const zahl = { ruhig: 0, dran: 0 } as Record<string, number>;
    for (let i = 0; i < 700; i++) zahl[losen(e, 9, () => (i + 0.5) / 700)!]++;
    expect(zahl).toEqual({ ruhig: 100, dran: 600 });
  });
});

describe('Prognose', () => {
  const start = tagAus('2027-03-01')!;
  const uebe = (tage: number[], gelungen = true): Ereignis[] =>
    tage.flatMap((t, i): Ereignis[] => {
      const zeit = (min: number) => new Date(2027, 2, 1 + t, 20, min).toISOString();
      const e = { knoten: 'palstek', fassung: 1, gelungen: true };
      return i
        ? [{ ...e, zeit: zeit(0), uebung: 'probe', gelungen }]
        : [
            { ...e, zeit: zeit(0), uebung: 'mitmachen', runde: 2 },
            { ...e, zeit: zeit(1), uebung: 'gefuehrt' },
          ];
    });
  const rechne = (e: Ereignis[], heute: number, toern: number | null = null) =>
    prognose([{ id: 'palstek', verlauf: verlaufAus(e, 'palstek', 1) }], e, start + heute, toern);

  it('nennt in der ersten Woche und nach zwei Wochen Pause kein Datum', () => {
    expect(rechne([], 0)).toEqual({ art: 'frueh' });
    expect(rechne(uebe([0, 1]), 6)).toEqual({ art: 'frueh' });
    expect(rechne(uebe([0, 1]), 15)).toEqual({ art: 'pause' });
  });

  it('schätzt bei regelmäßigem Üben einen Termin, der den Mindestabstand einhält', () => {
    const p = rechne(uebe([0, 1, 4]), 7);
    expect(p.art).toBe('termin');
    if (p.art !== 'termin') return;
    expect(p.tag).toBeGreaterThanOrEqual(start + 11);
    expect(p.tag).toBeLessThan(start + 30);
  });

  it('nennt keinen Termin, wenn zuletzt nur am Bildschirm geübt wurde', () => {
    const e = uebe([0]).slice(1);
    const legen = [3, 6, 9].map((t): Ereignis => ({ ...e[0], uebung: 'legen', zeit: new Date(2027, 2, 1 + t, 20).toISOString() }));
    expect(rechne([...e, ...legen], 9)).toEqual({ art: 'ohneTau' });
  });

  it('meldet „fertig“, wenn alles sitzt', () => expect(rechne(uebe([0, 1, 4, 11]), 11)).toEqual({ art: 'fertig' }));

  it('nennt fehlende Übungen, wenn das Tempo nicht bis zum Törn reicht', () => {
    const e = uebe([0, 8]);
    const frei = rechne(e, 9);
    if (frei.art !== 'termin') throw new Error(frei.art);
    const knapp = rechne(e, 9, frei.tag! - 3);
    expect(knapp).toMatchObject({ art: 'termin', fehlen: expect.any(Number) });
    expect(rechne(e, 9, start + 12)).toMatchObject({ art: 'termin', fehlen: null });
    expect(rechne(e, 9, start + 200)).not.toHaveProperty('fehlen');
  });
});

describe('Kalender und Termine', () => {
  it('rechnet in Kalendertagen der Ortszeit', () => {
    expect(tagVon(new Date(2027, 2, 28, 0, 5))).toBe(tagAus('2027-03-28'));
    expect(tagVon(new Date(2027, 2, 28, 23, 55))).toBe(tagAus('2027-03-28'));
    expect(tagAus('2027-02-30')).toBeNull();
    expect(tagText(tagAus('2027-05-08')!)).toBe('8.\u00a0Mai');
  });

  it('public/termine.json ist gültig', () => {
    expect(istTermine(VORGABE)).toBe(true);
    expect(istTermine({ ...VORGABE, toernbeginn: '29.05.2027' })).toBe(false);
  });
});
