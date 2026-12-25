import { expect, test, type Page } from '@playwright/test';
import { palstek } from '../../src/daten/palstek';
import { kreuzungen, type Kurve } from '../../src/kern/kurve';

const kurve = palstek.kurve;
const kr = kreuzungen(kurve);

const ereignis = (tageHer: number, uebung: string, rest = {}) => ({
  zeit: new Date(Date.now() - tageHer * 86_400_000).toISOString(),
  knoten: 'palstek',
  uebung,
  gelungen: true,
  fassung: 1,
  ...rest,
});
const STUFE2 = [ereignis(2.1, 'vorfuehrung'), ereignis(2.05, 'mitmachen', { runde: 2 }), ereignis(2, 'gefuehrt')];

/** Öffnet die App mit einem vorbereiteten Stand. Ohne 3D, das ist hier langsam. */
async function oeffnen(page: Page, pfad: string, ereignisse: unknown[] = [], darstellung = '2d') {
  await page.addInitScript(
    ([e, d]) => {
      if (!localStorage.getItem('knotenlehre'))
        localStorage.setItem('knotenlehre', JSON.stringify({ ereignisse: e, einstellungen: { darstellung: d } }));
    },
    [ereignisse, darstellung] as const,
  );
  await page.goto(`./#/${pfad}`);
}
const gespeichert = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('knotenlehre')!).ereignisse as { uebung: string; gelungen: boolean }[]);

/** Umrechnung wie in der App: 6,6 Einheiten breit, 8 hoch, Mitte bei y = 1,25 */
async function flaeche(page: Page) {
  const r = (await page.locator('.legeflaeche').boundingBox())!;
  const s = Math.min(r.width / 6.6, r.height / 8);
  return (x: number, y: number) => [r.x + r.width / 2 + x * s, r.y + r.height / 2 - (y - 1.25) * s] as const;
}

/** Zieht das Tau in einem Zug auf dem Weg der Vorlage */
async function ziehen(page: Page, p: Kurve = kurve) {
  const ort = await flaeche(page);
  await page.mouse.move(...ort(p[11][0], p[11][1]));
  await page.mouse.down();
  // Die ersten 8 Bildpunkte zählen als Antippen: kurz ausholen und an den Anfang zurück
  await page.mouse.move(...ort(p[11][0] + 0.5, p[11][1]));
  await page.mouse.move(...ort(p[11][0], p[11][1]));
  for (let i = 12; i < p.length; i += 2) await page.mouse.move(...ort(p[i][0], p[i][1]));
  await page.mouse.up();
}
const antippen = async (page: Page, k: number) => {
  const ort = await flaeche(page);
  // Der Zug beginnt um das Ausholen versetzt
  await page.mouse.click(...ort(kr[k].x - versatz, kr[k].y));
};
const versatz = 0.5;

test('freies Üben: falsch wählen, legen, verbessern, richtig', async ({ page }) => {
  await oeffnen(page, 'ueben', STUFE2);
  await page.locator('.aufgabe section button:not(:has-text("Palstek"))').first().click();
  await expect(page.getByRole('status')).toContainText('Hier passt er nicht');
  await page.getByRole('button', { name: 'Palstek' }).click();
  await ziehen(page);

  // Alles oben gelegt: Der Weg stimmt, die unteren Kreuzungen fehlen noch
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await expect(page.getByRole('heading', { name: 'Noch nicht' })).toBeVisible();
  await expect(page.locator('.feld')).toContainText('An den weiß eingekreisten Stellen');
  await page.getByRole('button', { name: 'Selbst verbessern' }).click();
  for (let k = 0; k < kr.length; k++) if (!kr[k].oben) await antippen(page, k);
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await expect(page.getByRole('heading', { name: 'Richtig', exact: true })).toBeVisible();
  await expect(page.locator('.feld')).toContainText('erst im zweiten Anlauf gewählt');
  await page.getByRole('button', { name: 'Festziehen' }).click();
  await page.getByRole('link', { name: 'Jetzt am Tau' }).click();
  await expect(page.getByRole('heading', { name: 'Knüpf den Palstek' })).toBeVisible();
  expect((await gespeichert(page)).at(-1)).toMatchObject({ uebung: 'legen', gelungen: true, wahl: false, hilfe: false });
});

test('freies Üben: nach dem zweiten Fehlversuch erscheint die Lösung', async ({ page }) => {
  await oeffnen(page, 'ueben', STUFE2);
  await page.getByRole('button', { name: 'Palstek' }).click();
  await ziehen(page, kurve.slice(0, 150));
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await expect(page.locator('.feld')).toContainText('noch nicht fertig');
  await page.getByRole('button', { name: 'Selbst verbessern' }).click();
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await expect(page.getByRole('button', { name: 'Lösung' })).toHaveAttribute('aria-pressed', 'true');
  expect((await gespeichert(page)).at(-1)).toMatchObject({ uebung: 'legen', gelungen: false });
});

test('erst am Bildschirm legen, ohne Tau weiterüben, dann am Tau knüpfen', async ({ page }) => {
  await oeffnen(page, 'heute', [ereignis(0.1, 'vorfuehrung')]);
  await page.getByRole('link', { name: 'Palstek legen' }).click();
  await ziehen(page);
  for (let k = 0; k < kr.length; k++) if (!kr[k].oben) await antippen(page, k);
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await page.getByRole('button', { name: 'Festziehen' }).click();
  await page.getByRole('link', { name: 'Ohne Tau weiterüben' }).click();
  await expect(page.getByText('Welchen Knoten nimmst du?')).toBeVisible();

  // Die Startseite schlägt das Tau vor und bietet den Weg ohne Tau an
  await page.goto('./#/heute');
  await expect(page.getByRole('link', { name: /Kein Tau zur Hand/ })).toBeVisible();
  await page.getByRole('link', { name: 'Palstek am Tau knüpfen' }).click();
  for (const runde of [1, 2]) {
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Weiter', exact: true }).click();
    await page.getByRole('button', { name: 'Fertig', exact: true }).click();
    await page.getByRole('button', { name: 'Ja, geschafft' }).click();
    if (runde === 1) await page.getByRole('button', { name: 'Weiter mit Runde 2' }).click();
  }
  await expect(page.locator('.feld')).toContainText('zählen auch Proben am Tau');
  await page.goto('./#/knoten/palstek');
  await expect(page.locator('main')).toContainText('0 von 3 bestanden');
});

test('Probe am Tau: Fehlerbild zählt als misslungen, richtige Probe wird gezählt', async ({ page }) => {
  // Feste Reihenfolge der Vergleichsbilder: Bild A ist der richtige Knoten
  await page.addInitScript(() => (Math.random = () => 0.5));
  await oeffnen(page, 'knoten/palstek/probe', STUFE2);
  await page.getByRole('button', { name: 'Fertig geknüpft' }).click();
  await page.getByRole('button', { name: 'Bild B' }).click();
  await expect(page.locator('main')).toContainText('außerhalb des großen Auges');
  await page.getByRole('button', { name: 'Gleich noch einmal' }).click();
  await page.getByRole('button', { name: 'Fertig geknüpft' }).click();
  await page.getByRole('button', { name: 'Bild A' }).click();
  const bestanden = page.getByRole('button', { name: 'Probe bestanden' });
  await expect(bestanden).toBeDisabled();
  for (const k of await page.getByRole('checkbox').all()) await k.check();
  await bestanden.click();
  await expect(page.locator('main')).toContainText('1 von 3 Proben am Tau sind bestanden');
  expect((await gespeichert(page)).slice(-2).map((e) => e.gelungen)).toEqual([false, true]);
});

test('Sicherung lässt sich herunterladen und auf einem anderen Gerät laden', async ({ page, browser }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await oeffnen(page, 'stand', STUFE2);
  const laden = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Stand sichern' }).click();
  const datei = await laden;
  expect(datei.suggestedFilename()).toMatch(/^Knotenstand_\d{4}-\d\d-\d\d\.txt$/);

  const anderes = await (await browser.newContext()).newPage();
  await oeffnen(anderes, 'stand');
  await anderes.locator('input[type=file]').setInputFiles(await datei.path());
  await expect(anderes.getByRole('status')).toHaveText('Geladen. 3 Übungen sind dazugekommen.');
  await anderes.locator('input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('Hallo') });
  await expect(anderes.getByRole('status')).toContainText('keine Sicherung');
  expect(await gespeichert(anderes)).toHaveLength(3);
});

test('läuft nach dem ersten Laden ohne Internet, auch in 3D', async ({ page, context }) => {
  await oeffnen(page, 'zeitplan', STUFE2, '3d');
  await page.goto('./#/stand');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto('./#/heute');
  await expect(page.locator('main')).toContainText('Offline bereit');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Palstek' })).toBeVisible();
  await expect(page.locator('.held canvas')).toBeVisible();
  await page.goto('./#/knoten/palstek/vorfuehrung');
  await expect(page.locator('.buehne.drehbar canvas')).toBeVisible();
  await page.goto('./#/zeitplan');
  await expect(page.locator('main')).toContainText('Törnbeginn');
});

test('Android ohne Installationsangebot des Browsers: Hinweis führt zur Anleitung', async ({ browser }) => {
  const kontext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const seite = await kontext.newPage();
  await seite.goto('/knotenlehre/#/heute');
  await seite.getByRole('link', { name: /App installieren/ }).click();
  await expect(seite.getByText('Zum Startbildschirm hinzufügen')).toBeVisible();
  // Meldet sich der Browser später doch, ersetzt der Knopf die Anleitung
  await seite.evaluate(() => dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => ({}) })));
  await expect(seite.getByRole('button', { name: 'App installieren' })).toBeVisible();
  await kontext.close();
});

test('Firefox auf Android bekommt seine eigene Anleitung', async ({ browser }) => {
  const kontext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0',
  });
  const seite = await kontext.newPage();
  await seite.goto('/knotenlehre/#/heute');
  await seite.getByRole('link', { name: /App installieren/ }).click();
  await expect(seite.getByText('App zum Startbildschirm hinzufügen')).toBeVisible();
  await expect(seite.getByText('Chrome')).toHaveCount(0);

  // Firefox meldet unten einen Rand für die Systemleiste, die dort gar nichts verdeckt
  const cdp = await kontext.newCDPSession(seite);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 48 } });
  await seite.goto('/knotenlehre/#/heute');
  await expect(seite.locator('.hauptnavigation')).toHaveCSS('height', '76px');
  await kontext.close();
});

test('nur der Inhalt scrollt, nie die ganze Seite', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  for (const ort of ['heute', 'knoten', 'zeitplan', 'knoten/palstek/mitmachen']) {
    await oeffnen(page, ort);
    const m = await page.evaluate(() => {
      scrollTo(0, 500);
      const app = document.getElementById('app')!;
      app.scrollTop = 1e6;
      return { seite: scrollY, unten: app.scrollTop + app.clientHeight - app.scrollHeight, hoehe: app.clientHeight - innerHeight };
    });
    expect(m.seite).toBe(0);
    expect(Math.abs(m.unten)).toBeLessThanOrEqual(1);
    expect(m.hoehe).toBe(0);
  }
  // Der letzte Eintrag bleibt über der Hauptnavigation erreichbar
  await oeffnen(page, 'zeitplan');
  await page.getByRole('link', { name: 'Stand und Einstellungen' }).click();
  await expect(page.getByRole('heading', { name: 'Stand sichern' })).toBeVisible();
});

/** Schreibt mit, welche Aufnahmen zu Ende gespielt wurden und ob die Stimme des Geräts einspringen musste */
async function mithoeren(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { gespielt: number; geraetestimme: number };
    w.gespielt = w.geraetestimme = 0;
    speechSynthesis.speak = () => void w.geraetestimme++;
    const spiele = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = async function () {
      this.muted = true;
      await spiele.call(this);
      if (this.duration > 0.5) w.gespielt++;
    };
  });
  return {
    gespielt: () => page.evaluate(() => (window as unknown as { gespielt: number }).gespielt),
    geraetestimme: () => page.evaluate(() => (window as unknown as { geraetestimme: number }).geraetestimme),
  };
}

test('Vorlesen spielt die Aufnahme zum Schritt, auch ohne Internet', async ({ page, context }) => {
  const ton = await mithoeren(page);
  await oeffnen(page, 'heute');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.goto('./#/knoten/palstek/mitmachen');
  await page.getByRole('button', { name: 'Vorlesen' }).click();
  await expect.poll(ton.gespielt).toBe(1);
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect.poll(ton.gespielt).toBe(2);
  expect(await ton.geraetestimme()).toBe(0);
});

test('Vorführung liest jeden Schritt vor und wartet auf das Ende des Satzes', async ({ page }) => {
  const ton = await mithoeren(page);
  await oeffnen(page, 'knoten/palstek/vorfuehrung');
  await page.getByRole('button', { name: 'Vorlesen' }).click();
  await expect.poll(ton.gespielt).toBe(1);
  // Schritt 3 dauert zügig unter einer Sekunde, der Satz dazu länger
  await page.getByRole('button', { name: /^Schritt 3/ }).click();
  await expect.poll(ton.gespielt).toBe(2);
  await page.waitForTimeout(1100);
  await expect(page.locator('.schritttext')).toHaveText('Hinter dem festen Ende herumführen.');
  await expect(page.locator('.schritttext')).toHaveText('Von oben durch das kleine Auge zurückstecken.');
  await expect.poll(ton.gespielt).toBe(3);
  await page.getByRole('button', { name: 'Pause' }).click();
  expect(await ton.geraetestimme()).toBe(0);
});

test('Vorlesen gibt es überall, wo etwas erklärt wird', async ({ page }) => {
  const ton = await mithoeren(page);
  await oeffnen(page, 'knoten/palstek/loesen', STUFE2);
  await page.getByRole('button', { name: 'Vorlesen' }).click();
  let bisher = 0;
  for (const ort of ['knoten/palstek/loesen', 'knoten/palstek/fehler', 'knoten/palstek/probe', 'knoten/palstek/gefuehrt', 'ueben']) {
    await page.goto(`./#/${ort}`);
    await expect(page.getByRole('button', { name: 'Vorlesen' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(ton.gespielt).toBeGreaterThan(bisher);
    bisher = await ton.gespielt();
  }
  expect(await ton.geraetestimme()).toBe(0);
});

test('andere Browser halten den gemeldeten Rand unten frei', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } });
  await oeffnen(page, 'heute');
  await expect(page.locator('.hauptnavigation')).toHaveCSS('height', '110px');
});

test('erster Start zeigt die Anleitung, danach die Startseite mit allen acht Knoten', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Acht Knoten bis zum Törn' })).toBeVisible();
  await page.getByRole('link', { name: 'Mit dem ersten Knoten beginnen' }).click();
  await expect(page.getByRole('button', { name: 'Abspielen' })).toBeVisible();

  await page.goto('./#/heute');
  await page.reload();
  await expect(page.getByRole('heading', { name: '0 von 8 Knoten sitzen' })).toBeVisible();
  await expect(page.locator('.alle li')).toHaveCount(8);
  await page.getByRole('link', { name: /So funktioniert es/ }).click();
  await expect(page.getByRole('link', { name: 'Zur Startseite' })).toBeVisible();
});

test('Mitmachen erklärt, was die gewählte Hilfe zeigt', async ({ page }) => {
  await oeffnen(page, 'knoten/palstek/mitmachen');
  await expect(page.getByText('Volle Hilfe: Bewegung')).toBeVisible();
  await page.getByRole('button', { name: 'Halbe Hilfe' }).click();
  await expect(page.getByText('nur ein Bild und der Merksatz')).toBeVisible();
});

test('Fortschritt zurücksetzen fragt nach und beginnt wie beim ersten Start', async ({ page }) => {
  // Nicht mit oeffnen(): Das würde den Stand beim Neuladen wieder anlegen
  await page.goto('./#/stand');
  await page.evaluate(
    (e) => localStorage.setItem('knotenlehre', JSON.stringify({ ereignisse: e, einstellungen: { vorlesen: true }, anleitungGezeigt: true })),
    STUFE2,
  );
  await page.reload();
  const start = page.getByRole('button', { name: 'Fortschritt zurücksetzen' });
  await start.click();
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  expect(await gespeichert(page)).toHaveLength(3);

  await start.click();
  await page.getByRole('button', { name: 'Ja, löschen' }).click();
  await expect(page.getByRole('heading', { name: 'Acht Knoten bis zum Törn' })).toBeVisible();
  expect(await gespeichert(page)).toHaveLength(0);
  await expect(page.getByRole('button', { name: /vorlesen/i })).toHaveAttribute('aria-pressed', 'false');
});

test('Einstellungen zeigen die Fassung und ob sie die neueste ist', async ({ page, context }) => {
  await page.goto('./#/heute');
  await expect(page.locator('main')).toContainText('Offline bereit');
  await page.goto('./#/stand');
  await expect(page.getByText(/^Fassung vom \d/)).toBeVisible();
  await expect(page.getByText('Du hast die neueste Fassung.')).toBeVisible();

  await page.goto('./#/heute');
  await context.setOffline(true);
  await page.goto('./#/stand');
  await expect(page.getByText('Keine Verbindung.')).toBeVisible();
});
