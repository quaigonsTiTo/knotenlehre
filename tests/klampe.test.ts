import { describe, expect, it } from 'vitest';
import { klampe } from '../src/daten/klampe';
import { alleKreuzungen, FUSS, KLAMPENTEXT, pruefeKlampe } from '../src/kern/klampe';
import { abstand, gespiegelt, gleichmaessig, glatt, type Kreuzung, type Kurve, type Punkt } from '../src/kern/kurve';

const kurve = klampe.legevorlage!.kurve;
const kr = (p: Kurve) => alleKreuzungen(p, 'klampe');
const urteil = (p: Kurve) => pruefeKlampe(kr(p));
const text = (k: Kreuzung[]) => {
  const u = pruefeKlampe(k);
  return u.art === 'hinweis' ? u.text : u.art;
};

let saat = 11;
const zufall = () => ((saat = (saat * 48271) % 2147483647) / 2147483647) * 2 - 1;
const wackelig = (p: Kurve, staerke: number): Kurve =>
  glatt(gleichmaessig(p, 0.9).map(([x, y, z], i): Punkt => (i ? [x + zufall() * staerke, y + zufall() * staerke, z] : [x, y, z])));

describe('Klampe', () => {
  it('erkennt die Vorlage zum Legen, gespiegelt und die fertige Klampe aus der Vorführung', () => {
    expect(urteil(kurve)).toEqual({ art: 'richtig', spiegelbild: false });
    expect(pruefeKlampe(kr(gespiegelt(kurve, -1)), true).art).toBe('richtig');
    expect(urteil(klampe.festziehen.at(-1)!)).toEqual({ art: 'richtig', spiegelbild: false });
  });

  it('lehnt jeden halbfertigen Stand ab', () => {
    // Fertig ist sie, sobald das lose Ende unter der letzten Schräge durch ist
    const durch = kr(kurve).findLast((c) => !c.horn && !c.oben)!.j;
    for (let n = 12; n <= durch; n++) expect(urteil(kurve.slice(0, n)).art, `bei ${n}`).toBe('hinweis');
  });

  it('nennt den Fehler', () => {
    expect(text(kr(gespiegelt(kurve, -1)))).toBe(KLAMPENTEXT.nah);
    const zweiSchraegen = kr(kurve).filter((c) => c.horn && c.oben)[1].j;
    expect(text(kr(kurve.slice(0, zweiSchraegen + 3)))).toBe(KLAMPENTEXT.wenig);
    // Das lose Ende läuft oben statt unter der letzten Schräge
    expect(text(kr(kurve).map((c) => (c.horn ? c : { ...c, oben: true })))).toBe(KLAMPENTEXT.kopf);
  });

  it('lässt keinen einzelnen Tausch von oben und unten durch', () => {
    const alle = kr(kurve);
    const letztesHorn = alle.findLast((c) => c.horn && !c.oben)!.e;
    alle.forEach((c, n) => {
      if (c.horn && Math.abs(c.x) < FUSS) return;
      // Das lose Ende darf vorerst auch unter früheren Törns liegen, das klärt der Kapitän
      if (!c.horn && c.oben && c.e > letztesHorn) return;
      expect(pruefeKlampe(alle.map((d, m) => (m === n ? { ...d, oben: !d.oben } : d))).art, `Kreuzung ${n}`).toBe('hinweis');
    });
  });

  it('erkennt wackelige Zeichnungen der Vorlage', () => {
    let richtig = 0;
    for (let i = 0; i < 500; i++) if (urteil(wackelig(kurve, 0.1)).art === 'richtig') richtig++;
    expect(richtig).toBeGreaterThan(490);
  });

  it('führt das Tau in der Vorführung nirgends durch sich selbst oder die Klampe', () => {
    for (const [b, p] of klampe.festziehen.entries()) {
      expect(p).toHaveLength(klampe.kurve.length);
      for (let i = 0; i < p.length; i++) {
        const [x, y, z] = p[i];
        if (Math.abs(x) < 3.4) expect(Math.hypot(y, z), `Bild ${b}, Horn bei ${x.toFixed(2)}`).toBeGreaterThan(0.4);
        for (let j = i + 6; j < p.length; j++) expect(abstand(p[i], p[j]), `Bild ${b}, ${p[i].map((v) => v.toFixed(2))} und ${p[j].map((v) => v.toFixed(2))}`).toBeGreaterThan(0.33);
      }
    }
  });
});
