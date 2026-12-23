/** Icone dei vestiti: sagome piene, leggibili anche a 24 pixel. */
import type { Garment } from '../game/levels';

const svg = (body: string): string => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

export const ICONS: Record<Garment, string> = {
  sciarpa: svg('<path class="f" d="M8 13c0-5 7-8 16-8s16 3 16 8-7 9-16 9-16-4-16-9z"/><path class="f" d="M27 20l9-3 3 24-9 2z"/><path class="d" d="M13 13c3 3 19 3 22 0M31 36l7-1M30 31l7-1"/>'),
  giacca: svg('<path class="f" d="M17 5l7 5 7-5 9 6 4 26-7 2-2-14v20H13V25l-2 14-7-2 4-26z"/><path class="d" d="M24 10v33M17 5l7 14 7-14M28 27h.1M28 34h.1"/>'),
  camicia: svg('<path class="f" d="M17 6l7 4 7-4 13 8-5 11-5-3v21H14V22l-5 3-5-11z"/><path class="d" d="M24 10v33M17 6l7 9 7-9"/>'),
  scarpe: svg('<path class="f" d="M5 14h13c1 7 6 11 14 13 7 2 12 3 12 9v3H5z"/><path class="d" d="M5 33h38M19 19l5-3M22 23l5-3M26 26l5-3"/>'),
  pantaloni: svg('<path class="f" d="M11 5h26l4 38H28L24 19l-4 24H7z"/><path class="d" d="M10 12h28M24 5v14"/>'),
  mutande: svg('<path class="f" d="M5 12h38l-2 13c-7 1-12 5-13 12h-8c-1-7-6-11-13-12z"/><path class="d" d="M5 18h38M24 18v19"/>'),
};

export const SOUND_ON = svg('<path class="s" d="M6 18h8l11-9v30L14 30H6z"/><path class="l" d="M31 17c4 4 4 10 0 14M36 12c7 7 7 17 0 24"/>');
export const SOUND_OFF = svg('<path class="s" d="M6 18h8l11-9v30L14 30H6z"/><path class="l" d="M32 18l12 12M44 18L32 30"/>');
export const PAUSE = svg('<path class="s" d="M13 9h8v30h-8zM27 9h8v30h-8z"/>');
