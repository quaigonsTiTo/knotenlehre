import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GEBAUT, KATALOG } from '../src/daten/knoten';
import { ALLGEMEIN, saetzeZu, wofuer } from '../src/daten/sprechtexte';
import texte from '../src/ton/texte.json' with { type: 'json' };

const ordner = new URL('../src/ton/', import.meta.url);
const gesprochen = new Set([...ALLGEMEIN, ...KATALOG.map(wofuer), ...GEBAUT.flatMap(saetzeZu)]);

test('zu jedem Satz, der vorgelesen wird, gibt es eine Aufnahme', () => {
  expect([...gesprochen].filter((s) => !(s in texte))).toEqual([]);
  expect(Object.values(texte).filter((name) => !existsSync(new URL(`${name}.mp3`, ordner)))).toEqual([]);
});

test('es liegt keine Aufnahme herum, deren Text es nicht mehr gibt', () => {
  expect(Object.keys(texte).filter((s) => !gesprochen.has(s))).toEqual([]);
  const namen = new Set(Object.values(texte).map((name) => `${name}.mp3`));
  expect(readdirSync(ordner).filter((d) => d.endsWith('.mp3') && !namen.has(d))).toEqual([]);
});
