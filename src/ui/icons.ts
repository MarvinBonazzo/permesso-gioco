/** Icone dei vestiti: sagome piene, leggibili anche a 24 pixel. */
import type { Garment } from '../game/levels';

const svg = (body: string): string => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

export const ICONS: Record<Garment, string> = {
  alloro: svg('<ellipse class="f" cx="9.5" cy="14" rx="3.6" ry="7.2" transform="rotate(14 9.5 14)"/><ellipse class="f" cx="38.5" cy="14" rx="3.6" ry="7.2" transform="rotate(-14 38.5 14)"/><ellipse class="f" cx="7.5" cy="25" rx="3.6" ry="7.2" transform="rotate(-14 7.5 25)"/><ellipse class="f" cx="40.5" cy="25" rx="3.6" ry="7.2" transform="rotate(14 40.5 25)"/><ellipse class="f" cx="11.5" cy="35" rx="3.6" ry="7.2" transform="rotate(-46 11.5 35)"/><ellipse class="f" cx="36.5" cy="35" rx="3.6" ry="7.2" transform="rotate(46 36.5 35)"/><ellipse class="f" cx="20.5" cy="41" rx="3.6" ry="7.2" transform="rotate(-76 20.5 41)"/><ellipse class="f" cx="27.5" cy="41" rx="3.6" ry="7.2" transform="rotate(76 27.5 41)"/>'),
  veste: svg('<path class="f" d="M17 8c2-4 12-4 14 0l8 5 5 17-7 2-4-8 5 21H10l5-21-4 8-7-2 5-17z"/><path class="d" d="M16 9c3 5 13 5 16 0M15 26h18M24 15h.1M24 20h.1M20 31l-2 13M28 31l2 13"/>'),
  camicia: svg('<path class="f" d="M17 6l7 4 7-4 13 8-5 11-5-3 3 21H11l3-21-5 3-5-11z"/><path class="d" d="M24 10v10M17 6l7 9 7-9M20 19l8 3"/>'),
  scarpe: svg('<path class="f" d="M7 14h13c1 7 5 10 11 11 7 1 12-1 13-6 3 4 2 18-10 18H7c-2-7-2-16 0-23z"/><circle class="f" cx="43.500" cy="15.500" r="3"/><path class="d" d="M8 32h28M20 19l5-3M23 23l5-3"/>'),
  calzamaglia: svg('<path class="f" d="M11 5h13v12l-4 27h-9L8 41z"/><path class="f b" d="M24 5h13l3 36-3 3h-9l-4-27z"/><path class="d" d="M10 12h28M10 37h10M28 37h11"/>'),
  mutande: svg('<path class="f" d="M5 12h38l-2 13c-7 1-12 5-13 12h-8c-1-7-6-11-13-12z"/><path class="d" d="M5 18h38"/><path class="r" d="M15 28c-6-4-3-8 0-5 3-3 6 1 0 5zM33 28c-6-4-3-8 0-5 3-3 6 1 0 5zM24 34c-6-4-3-8 0-5 3-3 6 1 0 5z"/>'),
};

export const SOUND_ON = svg('<path class="s" d="M6 18h8l11-9v30L14 30H6z"/><path class="l" d="M31 17c4 4 4 10 0 14M36 12c7 7 7 17 0 24"/>');
export const SOUND_OFF = svg('<path class="s" d="M6 18h8l11-9v30L14 30H6z"/><path class="l" d="M32 18l12 12M44 18L32 30"/>');
export const PAUSE = svg('<path class="s" d="M13 9h8v30h-8zM27 9h8v30h-8z"/>');

/** La faccia che parla nelle vignette: perde i vestiti insieme a lui (classi v…) e strabuzza gli occhi quando perde. */
const punte = [-62, -40, -20, 0, 20, 40, 62].map((g, i) => {
  const l = [13, 17, 20, 21.5, 20, 17, 13][i];
  return `<g transform="translate(32 27) rotate(${g})"><path class="cresta" d="M-4.200-6L-2.400-${l - 5}H2.400L4.200-6z"/><path class="punta" d="M-2.700-${l - 5.400}L0-${l + 2.500}L2.700-${l - 5.400}z"/></g>`;
}).join('');
const foglie = [[15.5, 25, -58], [18.5, 21.500, -40], [22.500, 19, -22], [48.500, 25, 58], [45.500, 21.500, 40], [41.500, 19, 22]]
  .map(([x, y, g]) => `<ellipse cx="${x}" cy="${y}" rx="1.900" ry="4.100" transform="rotate(${g} ${x} ${y})"/>`).join('');
export const RITRATTO = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lente" x1="0" y1="0" x2="0.250" y2="1"><stop offset="0" stop-color="#ff8a1a"/><stop offset=".45" stop-color="#ff2b7d"/><stop offset="1" stop-color="#4a1fd1"/></linearGradient></defs>
<path class="pelle" d="M9 66c0-12 9-16 23-16s23 4 23 16z"/><path class="lino" d="M7 66c0-12 9-16 25-16s25 4 25 16z"/><g class="rosso"><path d="M6 66c0-12 9-17 26-17s26 5 26 17z"/><path d="M15 55c4-7 30-7 34 0-6 6-28 6-34 0z"/></g>
<circle class="pelle" cx="15.800" cy="37" r="3.600"/><circle class="pelle" cx="48.200" cy="37" r="3.600"/><ellipse class="pelle" cx="32" cy="36" rx="16" ry="17.500"/><path class="rasato" d="M16.500 32c0-18 31-18 31 0-6-8-25-8-31 0z"/>${punte}<g class="lauro">${foglie}</g>
<g class="occhi"><circle cx="25.500" cy="33.500" r="4.600"/><circle cx="38.500" cy="33.500" r="4.600"/><circle class="pupilla" cx="26" cy="34" r="1.900"/><circle class="pupilla" cx="38" cy="34" r="1.900"/></g>
<ellipse class="bocca" cx="32" cy="49.300" rx="3.600" ry="2.200"/><path class="baffi" d="M20.500 47c3.500-4.500 8.500-4 11.500-1.800 3-2.200 8-2.700 11.500 1.800-4.500 1.200-8.500 1.200-11.500-.6-3 1.800-7 1.800-11.500.6z"/>
<g class="occhiali"><path class="montatura" d="M14.500 28.500h35l-1.200 10.500c-5 2.500-10 1.500-14.300-1.500h-4c-4.300 3-9.300 4-14.300 1.500z"/><path class="riflesso" d="M20 31.500l-1.500 6M24 31.500l-1.500 6"/></g>
<path class="naso" d="M32 33.500c-1.700 3.500-5 7.500-4 10 .9 2.300 7.100 2.300 8 0 1-2.500-2.300-6.500-4-10z"/></svg>`;
