// The level switch: the rock on the stage as a game would draw it at three ranges, so a game maker sees what they
// would ship before they export.
//   Detailed    level 0 at its full budget: what stands beside the player
//   Game near   level 0 of the Game ready build (the Detail menu's share, 50% unless another was chosen)
//   Game far    a low level of that build: level 2, or level 3 (the lowest, the far outline), by the Far row
// It is the Detail menu and the Level menu under three names: choosing one sets both, and it follows them when they
// are set elsewhere. "At its distance" stands the camera at eye height at the range that form is meant for, which
// goes by the rock's size (a pebble is not looked at from where a cliff is), so it is seen at the size on screen a
// game would show it at; off, the stage fits the rock again.
// The control and its styles follow Foliage's levels.ts (same author, MIT). It is not made in a `shot` page.
import type { Stage } from '@crag/three';
import type { Command } from './palette';

export type Form = 'detailed' | 'near' | 'far';
const FORMS: { id: Form; name: string; title: string }[] = [
  { id: 'detailed', name: 'Detailed', title: 'Level 0 at its full budget: the rock as drawn beside the player' },
  { id: 'near', name: 'Game near', title: 'Level 0 of the Game ready build: fewer triangles, the same maps' },
  { id: 'far', name: 'Game far', title: 'A low level of the Game ready build, as drawn far off' },
];
const EYE = 1.7; // (metres: where a game's camera stands)

export interface LevelsDeps {
  host: HTMLElement;
  stage: Stage;
  /** The Detail menu's setting ('100%', '50%', ...) and the Level menu's ('auto', '0' to '3'). */
  detail(): string; level(): string;
  /** The share Game ready builds at ('50%' unless another was chosen). */
  gameDetail(): string;
  setDetail(v: string): void; setLevel(v: string): void;
  /** The rock's largest dimension, metres. */
  size(): number;
  /** Triangles on the stage now, and the side of the maps of the level on show (0 before a full build). */
  triangles(): number; maps(): number;
}
export interface Levels {
  form(): Form;
  set(form: Form): void;
  setFar(level: 2 | 3): void;
  atDistance(): boolean;
  setAtDistance(on: boolean): void;
  /** The range a form is seen from, metres, for the rock on show. */
  range(form?: Form): number;
  /** Brings the control up to date with the menus and the rock on show. */
  sync(): void;
  commands(): Command[];
}

export function createLevels(d: LevelsDeps): Levels {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  let far: 2 | 3 = 2, distant = false;
  const form = (): Form => { const l = d.level(); return l === '2' || l === '3' ? 'far' : d.detail() === '100%' ? 'detailed' : 'near'; };
  // (how far off each form is meant for: a couple of paces from a boulder and a little over a cliff's own height
  // from a cliff; five times the rock's size; twenty times)
  const range = (f: Form = form()) => { const s = Math.max(0.05, d.size()); return Math.round(f === 'detailed' ? Math.max(2.5, 1.2 * s) : f === 'near' ? Math.max(8, 5 * s) : Math.max(30, 20 * s)); };

  const root = el('div', { className: 'levels' });
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Level of detail');
  root.addEventListener('pointerdown', (e) => e.stopPropagation()); // (so pressing a button does not turn the rock)
  const seg = el('div', { className: 'segments' });
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', 'Level');
  const buttons = FORMS.map((f) => { const b = el('button', { type: 'button', textContent: f.name, title: f.title }); b.setAttribute('role', 'radio'); b.addEventListener('click', () => set(f.id)); return b; });
  seg.append(...buttons);
  // (a radio group: one stop for Tab, the arrow keys move along it)
  seg.addEventListener('keydown', (ev) => {
    const to = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!to) return;
    ev.preventDefault(); ev.stopPropagation();
    const i = (FORMS.findIndex((f) => f.id === form()) + to + FORMS.length) % FORMS.length;
    set(FORMS[i].id); buttons[i].focus();
  });
  const dist = el('button', { type: 'button', className: 'chip', textContent: 'At its distance', title: 'Stand the camera at eye height, as far off as this form is meant to be seen from' });
  dist.addEventListener('click', () => setAtDistance(!distant));
  const farRow = el('div', { className: 'row' });
  const farChips = ([2, 3] as const).map((n) => { const b = el('button', { type: 'button', className: 'chip', textContent: `level ${n}`, title: n === 3 ? 'The lowest level: the far outline' : 'The level above the lowest' }); b.addEventListener('click', () => setFar(n)); return b; });
  farRow.append('Far: ', ...farChips);
  const out = el('p', { className: 'readout' });
  out.setAttribute('role', 'status');
  root.append(el('div', { className: 'row' }, seg, dist), farRow, out);
  d.host.append(root);

  const fmt = new Intl.NumberFormat('en');
  const readout = () => {
    const tris = d.triangles(), maps = d.maps(), f = form();
    let t = tris ? `${fmt.format(tris)} triangles · ${d.stage.stats().calls} draw calls` : 'building…';
    if (maps) t += ` · maps ${maps} px`;
    if (f !== 'detailed') t += ` · ${d.detail()} of each level's budget`;
    if (distant) t += ` · seen from ${range(f)} m`;
    if (out.textContent !== t) out.textContent = t;
  };
  const paint = () => {
    const f = form();
    buttons.forEach((b, i) => { const me = FORMS[i].id === f; b.setAttribute('aria-checked', String(me)); b.tabIndex = me ? 0 : -1; });
    dist.setAttribute('aria-pressed', String(distant));
    farRow.hidden = f !== 'far';
    if (f === 'far') far = d.level() === '3' ? 3 : 2;
    farChips.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 2 === far)));
    d.stage.setRange(distant ? range(f) : null, EYE);
    readout();
  };
  function set(f: Form) {
    if (f === form()) return;
    // (the level first: a change of detail builds the rock again, and it is then shown at the level chosen)
    d.setLevel(f === 'far' ? String(far) : '0');
    const want = f === 'detailed' ? '100%' : d.detail() === '100%' ? d.gameDetail() : d.detail();
    if (want !== d.detail()) d.setDetail(want);
    paint();
  }
  function setFar(n: 2 | 3) { far = n; if (form() === 'far') d.setLevel(String(n)); paint(); }
  function setAtDistance(on: boolean) { distant = on; paint(); }
  d.stage.onFrame(readout);
  paint();
  return {
    form, set, setFar, atDistance: () => distant, setAtDistance, range, sync: paint,
    commands: () => [
      ...FORMS.map((f): Command => ({ id: `form:${f.id}`, title: `Show: ${f.name}`, group: 'View', run: () => set(f.id) })),
      { id: 'at-distance', title: distant ? 'Show close up' : 'Show at its distance', group: 'View', run: () => setAtDistance(!distant) },
    ],
  };
}
