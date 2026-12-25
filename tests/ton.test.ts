import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GEBAUT } from '../src/daten/knoten';
import texte from '../src/ton/texte.json' with { type: 'json' };

const gesprochen = GEBAUT.flatMap(({ knoten }) =>
  knoten.schritte.flatMap((s, i) => [`Schritt ${i + 1}. ${s.text}`, ...(s.merk ? [s.merk] : [])]),
);

test('jede Aufnahme gehört zu einem Text, den es noch gibt, und ist vorhanden', () => {
  for (const [text, name] of Object.entries(texte)) {
    expect(gesprochen).toContain(text);
    expect(existsSync(new URL(`../src/ton/${name}.mp3`, import.meta.url))).toBe(true);
  }
});
