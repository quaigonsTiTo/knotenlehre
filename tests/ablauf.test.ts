import { expect, test } from 'vitest';
import { palstek } from '../src/daten/palstek';
import { dauer, kurveBei, sekunden } from '../src/kern/ablauf';
import { abstand } from '../src/kern/kurve';

const schritte = Array.from({ length: dauer(palstek) }, (_, i) => i);

test('das lose Ende läuft in allen Schritten gleich schnell', () => {
  const BILDER = 60;
  for (const s of schritte.slice(0, -1)) {
    let weg = 0;
    for (let b = 0; b < BILDER; b++) {
      const [vorher, nachher] = [b, b + 1].map((x) => kurveBei(palstek, s + (x / BILDER) * 0.9999).at(-1)!);
      weg += abstand(vorher, nachher);
    }
    // Gerade Stücke zwischen den Bildern kürzen den Bogen etwas ab
    expect(weg / sekunden(palstek, s, 'zuegig')).toBeGreaterThan(4.5 * 0.9);
    expect(weg / sekunden(palstek, s, 'zuegig')).toBeLessThan(4.5 * 1.05);
  }
});

test('langsam dauert mindestens viermal so lange wie zügig', () => {
  for (const s of schritte) expect(sekunden(palstek, s, 'langsam') / sekunden(palstek, s, 'zuegig')).toBeGreaterThan(4);
});
