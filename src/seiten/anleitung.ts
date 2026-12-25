// Kurze Anleitung beim ersten Start, danach über „So funktioniert es“ auf der Startseite
import { ANLEITUNG, anleitungsschritt } from '../daten/sprechtexte';
import { GEBAUT } from '../daten/knoten';
import { anleitungFaellig, anleitungGesehen } from '../stand';
import { sprich, stumm, vorbereiten, vorleseschalter } from '../vorlesen';
import { h, kopf, verweis, type Seite } from '../ui';

export function anleitung(): Seite {
  const erstesMal = anleitungFaellig();
  anleitungGesehen();
  const ansage = [`${ANLEITUNG.titel}. ${ANLEITUNG.dazu}`, ...ANLEITUNG.schritte.map((_, i) => anleitungsschritt(i)), ANLEITUNG.probe];
  vorbereiten(ansage);
  void sprich(...ansage);
  return {
    titel: 'So funktioniert es',
    el: h(
      'div',
      { class: 'aufgabe anleitung' },
      kopf('So funktioniert es', '#/heute', vorleseschalter(() => ansage)),
      h('h2', {}, ANLEITUNG.titel),
      h(
        'section',
        {},
        h('p', { class: 'wahlfrage' }, ANLEITUNG.dazu),
        h(
          'ol',
          {},
          ...ANLEITUNG.schritte.map(([titel, text], i) =>
            h('li', {}, h('span', { class: 'nummer', 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, h('strong', {}, titel), h('small', {}, text))),
          ),
        ),
        h('p', { class: 'wahlfrage' }, ANLEITUNG.probe),
        erstesMal
          ? verweis('Mit dem ersten Knoten beginnen', `#/knoten/${GEBAUT[0].id}/vorfuehrung`, 'hell')
          : verweis('Zur Startseite', '#/heute', 'hell'),
      ),
    ),
    ende: stumm,
  };
}
