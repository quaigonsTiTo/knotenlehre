export const wenigBewegung = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lässt eine Zahl in der angegebenen Zeit von a nach b laufen. Gibt eine Funktion zum Abbrechen zurück. */
export function abspielen(
  a: number,
  b: number,
  sekunden: number,
  zeige: (t: number, bildzeit: number) => void,
  fertig?: () => void,
): () => void {
  let bild = 0;
  let zuletzt = 0;
  let vergangen = 0;
  const weiter = (jetzt: number) => {
    const bildzeit = zuletzt ? jetzt - zuletzt : 0;
    zuletzt = jetzt;
    // Nach einer Pause im Hintergrund nicht springen
    vergangen += Math.min(100, bildzeit) / 1000;
    const f = Math.min(1, vergangen / sekunden);
    zeige(a + (b - a) * f, bildzeit);
    if (f < 1) bild = requestAnimationFrame(weiter);
    else fertig?.();
  };
  bild = requestAnimationFrame(weiter);
  return () => cancelAnimationFrame(bild);
}
