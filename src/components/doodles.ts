/**
 * Hand-drawn SVG doodle characters, one per persona. Stroke-based, wobbly
 * paths for the sketchbook feel; colored via currentColor so the persona
 * accent is applied by the parent card.
 */

const SVG_OPEN =
  `<svg viewBox="0 0 72 72" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" role="img">`;

export const DOODLE_SKEPTIC = `${SVG_OPEN}
  <path d="M36 8c14 0 26 11 27 25 1 15-11 28-26 28C22 61 9 50 9 35 9 20 21 8 36 8Z" transform="rotate(-3 36 36)"/>
  <path d="M22 30c3-1 6-1 9 0"/>
  <path d="M42 26c3-2 7-2 10 0"/>
  <path d="M25 36h5"/>
  <path d="M44 34h5"/>
  <path d="M27 48c6-2 13-2 18 0"/>
  <path d="M60 16c2-2 4-3 6-3" opacity=".55"/>
  <path d="M62 22c2-1 4-1 6-1" opacity=".35"/>
</svg>`;

export const DOODLE_OPTIMIST = `${SVG_OPEN}
  <path d="M36 9c14-1 26 10 27 24 1 15-10 28-25 29C23 63 10 52 9 37 8 22 21 10 36 9Z" transform="rotate(2 36 36)"/>
  <path d="M23 30l3 3 3-3"/>
  <path d="M43 30l3 3 3-3"/>
  <path d="M24 42c7 8 17 8 24 0"/>
  <path d="M9 14l2-5 2 5 5 2-5 2-2 5-2-5-5-2Z" stroke-width="1.8"/>
  <path d="M62 10l1-3 1 3 3 1-3 1-1 3-1-3-3-1Z" stroke-width="1.6"/>
</svg>`;

export const DOODLE_ANALYST = `${SVG_OPEN}
  <path d="M36 10c13 0 25 10 26 24 1 14-10 27-25 27C23 61 11 51 10 36 9 22 22 10 36 10Z" transform="rotate(-1 36 36)"/>
  <rect x="18" y="27" width="14" height="11" rx="2" transform="rotate(-2 25 32)"/>
  <rect x="40" y="27" width="14" height="11" rx="2" transform="rotate(1 47 32)"/>
  <path d="M32 32h8"/>
  <path d="M28 48h16"/>
  <path d="M58 54v-8M63 54V42M68 54v-5" stroke-width="2"/>
</svg>`;

export const DOODLE_ORACLE = `${SVG_OPEN}
  <path d="M36 8c14 0 26 12 26 27 0 14-12 26-26 26S10 49 10 35C10 20 22 8 36 8Z" transform="rotate(2 36 36)"/>
  <path d="M24 36c2 2 6 2 8 0"/>
  <path d="M40 36c2 2 6 2 8 0"/>
  <path d="M31 20c2-4 8-4 10 0 2 3-1 7-5 7s-7-4-5-7Z"/>
  <circle cx="36" cy="23" r="1.4" fill="currentColor"/>
  <path d="M30 49c4 2 8 2 12 0"/>
  <path d="M8 26c-2 1-4 3-4 5" opacity=".5"/>
  <path d="M64 26c2 1 4 3 4 5" opacity=".5"/>
</svg>`;

export const DOODLES: Record<string, string> = {
  skeptic: DOODLE_SKEPTIC,
  optimist: DOODLE_OPTIMIST,
  analyst: DOODLE_ANALYST,
  oracle: DOODLE_ORACLE,
};
