/** Icone dei vestiti: sagome piene, leggibili anche a 24 pixel. */
import type { Garment } from '../game/levels';

const svg = (body: string): string => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

export const ICONS: Record<Garment, string> = {
  sciarpa: svg('<path class="f" d="M9 16c0-9 30-9 30 0 0 6-4 9-9 10l5 16-9 2-4-17C14 26 9 22 9 16z"/><path class="d" d="M15 17c3 4 15 4 18 0M25 35l8-2"/>'),
  giacca: svg('<path class="f" d="M17 6l7 4 7-4 10 6 3 23-7 1-2-11v18H13V25l-2 11-7-1 3-23z"/><path class="d" d="M24 10v33M13 37h22"/>'),
  camicia: svg('<path class="f" d="M17 6l7 4 7-4 13 8-5 11-5-3v21H14V22l-5 3-5-11z"/><path class="d" d="M24 14v29M17 6l7 8 7-8"/>'),
  scarpe: svg('<path class="f" d="M5 13h12l5 8c5 5 12 5 18 8 4 2 4 8 2 10H6c-2-7-2-17-1-26z"/><path class="d" d="M5 33h38M18 20l5-3M22 25l5-3"/>'),
  pantaloni: svg('<path class="f" d="M11 5h26l4 38H28l-4-24-4 24H7z"/><path class="d" d="M10 12h28M24 12v7M13 13c0 5 3 6 6 6M35 13c0 5-3 6-6 6"/>'),
  mutande: svg('<path class="f" d="M5 12h38l-2 13c-7 1-12 5-13 12h-8c-1-7-6-11-13-12z"/><path class="d" d="M5 18h38"/><path class="r" d="M15 28c-6-4-3-8 0-5 3-3 6 1 0 5zM33 28c-6-4-3-8 0-5 3-3 6 1 0 5zM24 34c-6-4-3-8 0-5 3-3 6 1 0 5z"/>'),
};

export const SOUND_ON = svg('<path class="s" d="M6 18h8l11-9v30L14 30H6z"/><path class="o" d="M31 17c4 4 4 10 0 14M36 12c7 7 7 17 0 24"/><path class="l" d="M31 17c4 4 4 10 0 14M36 12c7 7 7 17 0 24"/>');
export const SOUND_OFF = svg('<path class="s" d="M6 18h8l11-9v30L14 30H6z"/><path class="o" d="M32 18l12 12M44 18L32 30"/><path class="l" d="M32 18l12 12M44 18L32 30"/>');
export const LUCCHETTO = svg('<path d="M14 21v-6a10 10 0 0 1 20 0v6" fill="none" stroke="currentColor" stroke-width="5"/><rect x="8" y="20" width="32" height="23" rx="3" fill="currentColor"/>');
export const PAUSE = svg('<path class="s" d="M13 9h8v30h-8zM27 9h8v30h-8z"/>');

/** La faccia che parla nelle vignette: perde i vestiti insieme a lui e strabuzza gli occhi quando perde. */
export const RITRATTO = `<svg viewBox="0 0 64 64" aria-hidden="true">
<path class="pelle" d="M9 66c0-12 9-16 23-16s23 4 23 16z"/><path class="azzurro" d="M7 66c0-12 9-16 25-16s25 4 25 16z"/><path class="rosso" d="M4 66c0-12 9-17 28-17s28 5 28 17z"/><path class="sciarpa" d="M13 56c4-8 34-8 38 0-7 8-31 8-38 0z"/>
<circle class="pelle" cx="15.300" cy="36.500" r="3.700"/><circle class="pelle" cx="48.700" cy="36.500" r="3.700"/><path class="pelle" d="M32 14.500c10.500 0 16.500 8 16.500 19S41.500 54 32 54s-16.500-9.500-16.500-20.500 6-19 16.500-19z"/>
<g class="occhi"><circle cx="25.300" cy="33.500" r="4.400"/><circle cx="38.700" cy="33.500" r="4.400"/><circle class="pupilla" cx="26" cy="34" r="1.800"/><circle class="pupilla" cx="38" cy="34" r="1.800"/></g>
<path class="capelli" d="M15.200 35.500C10.500 18.500 19 9 31 8.500c13-.6 22.500 8.500 18 27-1.800-2.200-2.500-5.500-2.600-9-8 .8-15.500-1.200-20.400-5.500-1.500 3.300-4.400 5.200-8.300 5.700-.2 3.600-1 6.600-2.500 8.800z"/>
<path class="ciglia" d="M21.500 27.600c2-1.500 5-1.500 6.800-.2M35.700 27.400c1.800-1.300 4.800-1.300 6.800.2"/>
<path class="sorriso" d="M25.500 46.500c3.500 3 9.500 3 13 0"/><ellipse class="bocca" cx="32" cy="47.300" rx="3.800" ry="2.300"/>
<path class="naso" d="M32 34.500c-1.500 2.800-3.900 5-3.200 7 .7 1.900 5.700 1.900 6.400 0 .7-2-1.700-4.200-3.200-7z"/></svg>`;

/** quanto è piccante un percorso */
export const PEPERONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 6.2c2.6.4 4.1 2.4 3.5 5.2-.9 4.6-5.9 9-14.6 9.4-.9 0-1-1.1-.2-1.4 4.6-1.9 6.4-4.4 7-8.1.5-3.3 2-5.4 4.300-5.100z" fill="#e0202b" stroke="#1c100b" stroke-width="1.500"/><path d="M15.300 6.400c0-2 .7-3.400 2.400-4.200" fill="none" stroke="#2f7d3a" stroke-width="2.400" stroke-linecap="round"/></svg>';
/** quanto scotta il percorso segreto */
export const FIAMMA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e8320c" stroke="#1c1310" stroke-width="1.6" stroke-linejoin="round" d="M12.6 1.6c.5 3.8 5.900 6.300 5.900 12.200 0 4.700-2.900 8.200-6.600 8.200S5.400 18.700 5.400 14.600c0-2.600 1.300-4.300 2.500-5.800.3 1.700 1 2.700 2 3.200-.4-4.200.6-7.900 2.700-10.400z"/><path fill="#ffc23a" d="M12.300 12.100c.3 1.900 2.800 2.900 2.800 5.500 0 2-1.300 3.300-3 3.300s-3.100-1.300-3.100-3.200c0-1.300.7-2.100 1.200-2.800.3.8.7 1.200 1.200 1.400-.1-1.700.2-3 .9-4.200z"/></svg>';
