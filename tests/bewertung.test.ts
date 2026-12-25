import { describe, expect, it } from 'vitest';
import { palstek } from '../src/daten/palstek';
import { pruefer } from '../src/kern/bewertung';
import { gespiegelt, gleichmaessig, glatt, kreuzungen, type Kurve, type Punkt } from '../src/kern/kurve';

const pruefe = pruefer({ kurve: palstek.kurve, fehler: palstek.fehlerfassungen });
const urteil = (p: Kurve) => pruefe(p, kreuzungen(p));

let saat = 7;
const zufall = () => ((saat = (saat * 48271) % 2147483647) / 2147483647) * 2 - 1;

/** Zeichnet wie eine unruhige Hand: verschiebt Stützpunkte im Abstand von etwa einer Seillänge */
const wackelig = (p: Kurve, staerke: number): Kurve => {
  const grob = gleichmaessig(p, 0.9).map(([x, y, z], i): Punkt => (i ? [x + zufall() * staerke, y + zufall() * staerke, z] : [x, y, z]));
  return glatt(grob);
};
/** Übernimmt oben und unten aus der Vorlage, solange die wackelige Zeichnung dieselben Kreuzungen hat */
const mitTausch = (p: Kurve, stellen: number[]) =>
  kreuzungen(p).map((c, k) => (stellen.includes(k) ? { ...c, oben: !c.oben } : c));

describe('Bewertung des Palsteks', () => {
  it('erkennt die Vorlage, das Spiegelbild und den Blick von hinten', () => {
    expect(kreuzungen(palstek.kurve)).toHaveLength(7);
    expect(urteil(palstek.kurve)).toEqual({ art: 'richtig', spiegelbild: false });
    expect(urteil(gespiegelt(palstek.kurve, -1, -1))).toEqual({ art: 'richtig', spiegelbild: false });
    expect(urteil(gespiegelt(palstek.kurve, -1))).toEqual({ art: 'richtig', spiegelbild: true });
  });

  it('lässt von allen 128 Kombinationen aus oben und unten nur den Palstek und sein Spiegelbild gelten', () => {
    const kr = kreuzungen(palstek.kurve);
    let richtige = 0;
    for (let s = 0; s < 128; s++) {
      const u = pruefe(palstek.kurve, kr.map((c, k) => ((s >> k) & 1 ? { ...c, oben: !c.oben } : c)));
      if (u.art === 'richtig') richtige++;
    }
    expect(richtige).toBe(2);
  });

  it('markiert eine einzelne vertauschte Kreuzung an der richtigen Stelle', () => {
    for (let k = 0; k < 7; k++)
      expect(pruefe(palstek.kurve, mitTausch(palstek.kurve, [k]))).toEqual({ art: 'vertauscht', stellen: [k] });
  });

  it('nennt die Fehlerfassungen beim Namen', () => {
    for (const f of palstek.fehlerfassungen)
      for (const x of [1, -1] as const) expect(urteil(gespiegelt(f.kurve, x))).toEqual({ art: 'fehler', name: f.name });
    const verkehrt = palstek.fehler[0].kurve!;
    expect(urteil(verkehrt)).toEqual({ art: 'vertauscht', stellen: [0] });
  });

  it('lehnt andere Knoten und halbfertige Zeichnungen ab', () => {
    const andere: Record<string, number[][]> = {
      achtknoten: [[0, 6, 0], [0, 3, 0], [0, 1, 0], [1, -0.5, 0], [0.3, -1.6, 0.3], [-1.2, -0.6, 0.4], [0, 0.9, 0.5], [1.4, 1.6, 0.2], [0.6, 2.6, -0.4], [-0.7, 2.2, -0.4], [-0.6, 0.8, -0.3], [0.4, -0.7, 0.5], [2, -2, 0.4]],
      ueberhand: [[0, 6, 0], [0, 2, 0], [1, 0, 0], [0, -1, 0.3], [-1.2, 0.3, 0.4], [0, 1.4, 0.5], [1.4, 1, -0.4], [0.3, -0.2, -0.4], [-0.6, -2.4, 0]],
      gerade: [[0, 6, 0], [0, 0, 0]],
    };
    for (const p of Object.values(andere)) expect(urteil(glatt(p as Punkt[])).art).toMatch(/unfertig|falsch/);
    for (const ende of palstek.grenzen.slice(1, -1)) expect(urteil(palstek.kurve.slice(0, ende)).art).not.toBe('richtig');
  });

  it('lässt keine von 1.000 wackeligen falschen Fassungen durch', () => {
    let geprueft = 0;
    while (geprueft < 1000) {
      const p = wackelig(palstek.kurve, 0.12);
      const kr = kreuzungen(p);
      if (kr.length !== 7) continue;
      const s = 1 + Math.floor(((zufall() + 1) / 2) * 126);
      const getauscht = kr.map((c, k) => ((s >> k) & 1 ? { ...c, oben: !c.oben } : c));
      expect(pruefe(p, getauscht).art).not.toBe('richtig');
      geprueft++;
    }
    for (let i = 0; i < 300; i++) expect(urteil(wackelig(palstek.fehlerfassungen[0].kurve, 0.12)).art).not.toBe('richtig');
  });

  it('lehnt von 1.000 wackeligen richtigen Fassungen höchstens 10 ab', () => {
    let abgelehnt = 0;
    for (let i = 0; i < 1000; i++) if (urteil(wackelig(palstek.kurve, 0.12)).art !== 'richtig') abgelehnt++;
    expect(abgelehnt).toBeLessThanOrEqual(10);
  });
});
