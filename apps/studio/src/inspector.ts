// The inspector: a recipe's controls, built from its schema. Each field of each layer gets a slider, a colour well, a
// switch or a set of choices; its label, step, unit and help line come from core's fieldUi. A faint dot marks a value
// that differs from its default; double-click a label to reset it. Below the layers, the view's own controls (light,
// level of detail, which map is shown). Adapted from Foliage's inspector (same author, MIT), whose controls these are;
// the help line under the panel is as in Texture.io's.
import { fieldUi, LAYERS, schema, type Kind, type Recipe } from '@crag/core';
import { snap } from './state';

/** A schema field as the inspector reads it, its label, step, unit and help from core's fieldUi (kept out of the schema). */
/** One control of a panel: what it is called, what it holds and its range. `names` gives a menu's options other words than their own. */
export interface Spec {
  key: string; label: string; type: string; min?: number; max?: number; step?: number; unit?: string; help?: string;
  default: number | string | boolean; options?: readonly string[]; names?: Readonly<Record<string, string>>;
}
type Value = number | string | boolean;
export type Where = 'root' | (typeof LAYERS)[number];

export interface InspectorApi {
  edit(where: Where, key: string, value: Value): void;
  randomise(): void;
  reset(): void;
  setSeed(seed: number): void;
  /** The kinds of rock a shape can be given (each a recipe to take the rock from), and giving it one. */
  rocks: readonly { id: string; name: string }[];
  setRock(id: string): void;
  /** Which of `rocks` a recipe's rock is (its id), or '' if it is none of them. */
  rockOf(recipe: Recipe): string;
  view: {
    light: string; lights: readonly string[]; level: string; levels: readonly string[]; show: string; shows: readonly string[]; wire: boolean; whole: boolean; piece: string; pieces: readonly string[]; detail: string; details: readonly string[];
    setLight(v: string): void; setLevel(v: string): void; setShow(v: string): void; setWire(v: boolean): void; setWhole(v: boolean): void; setPiece(v: string): void; setDetail(v: string): void;
    /** How wet the lit rock looks, 0 to 1. Left out on a `shot` page, so the row is not drawn and the gate's pictures stay as they were. */
    wet?: number; setWet?(v: number): void;
  };
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k === 'dataset') Object.assign(n.dataset, v); else (n as unknown as Record<string, unknown>)[k] = v;
  n.append(...kids);
  return n;
};
let uid = 0;
const decimals = (step = 0.01) => Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
const HEX = /^#?([0-9a-f]{6})$/i;

interface Control { set(v: Value): void }
type Built = { row: HTMLElement } & Control;

/** A label (double-click to reset) and a control; `changed` lights the faint dot. */
function rowOf(spec: Pick<Spec, 'label' | 'help'>, id: string, control: HTMLElement, reset: () => void): { row: HTMLElement; mark(changed: boolean): void } {
  const label = el('label', { htmlFor: id, title: `${spec.help ? `${spec.help} ` : ''}(Double-click to reset.)` }, spec.label);
  if (spec.help) label.dataset.help = spec.help;
  label.addEventListener('dblclick', (e) => { e.preventDefault(); reset(); });
  const row = el('div', { className: 'row' }, label, control);
  return { row, mark: (c) => row.classList.toggle('changed', c) };
}

/** A slider with its number beside it, as every panel of the studio has them. */
export function sliderRow(spec: Spec, onInput: (v: number) => void): Built {
  const id = `f${++uid}`, min = spec.min ?? 0, max = spec.max ?? 1, step = spec.step ?? 0.01, dp = decimals(step);
  const range = el('input', { type: 'range', id, min: String(min), max: String(max), step: String(step) });
  const val = el('input', { type: 'text', className: 'val', inputMode: 'decimal', autocomplete: 'off', spellcheck: false, ariaLabel: spec.label });
  const unit = spec.unit ? ` ${spec.unit}` : '';
  let current = Number(spec.default);
  const paint = (v: number) => {
    current = v;
    range.value = String(v);
    range.style.setProperty('--p', `${((v - min) / (max - min || 1)) * 100}%`);
    if (document.activeElement !== val) val.value = v.toFixed(dp) + unit;
    mark(v !== spec.default);
  };
  const { row, mark } = rowOf(spec, id, el('div', { className: 'slider' }, range, val), () => { paint(Number(spec.default)); onInput(Number(spec.default)); });
  range.addEventListener('input', () => { const v = Number(range.value); paint(v); onInput(v); });
  val.addEventListener('focus', () => { val.value = current.toFixed(dp); val.select(); });
  val.addEventListener('blur', () => { val.value = current.toFixed(dp) + unit; });
  val.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') val.blur();
    else if (e.key === 'Escape') { val.value = current.toFixed(dp); val.blur(); }
    e.stopPropagation();
  });
  val.addEventListener('change', () => {
    const n = parseFloat(val.value);
    if (Number.isFinite(n)) { const v = snap(n, min, max, step); paint(v); onInput(v); }
  });
  return { row, set: (v) => paint(Number(v)) };
}

function colourRow(spec: Spec, onInput: (v: string) => void): Built {
  const id = `f${++uid}`;
  const well = el('input', { type: 'color', id, className: 'well' });
  const hex = el('input', { type: 'text', className: 'hex', maxLength: 7, autocomplete: 'off', spellcheck: false, ariaLabel: `${spec.label} hex` });
  let current = String(spec.default);
  const paint = (v: string) => { current = v.toLowerCase(); well.value = current; hex.value = current; mark(current !== String(spec.default).toLowerCase()); };
  const { row, mark } = rowOf(spec, id, el('div', { className: 'colour' }, well, hex), () => { paint(String(spec.default)); onInput(String(spec.default)); });
  well.addEventListener('input', () => { paint(well.value); onInput(current); });
  hex.addEventListener('keydown', (e) => { if (e.key === 'Enter') hex.blur(); e.stopPropagation(); });
  hex.addEventListener('change', () => {
    const m = HEX.exec(hex.value.trim());
    if (m) { paint(`#${m[1]}`); onInput(current); } else hex.value = current;
  });
  return { row, set: (v) => paint(String(v)) };
}

function toggleRow(spec: Spec, onInput: (v: boolean) => void): Built {
  const id = `f${++uid}`;
  const sw = el('button', { type: 'button', id, className: 'switch', role: 'switch' });
  let on = Boolean(spec.default);
  const paint = (v: boolean) => { on = v; sw.setAttribute('aria-checked', String(v)); mark(v !== spec.default); };
  const { row, mark } = rowOf(spec, id, el('div', { className: 'toggle' }, sw), () => { paint(Boolean(spec.default)); onInput(Boolean(spec.default)); });
  sw.addEventListener('click', () => { paint(!on); onInput(on); });
  return { row, set: (v) => paint(Boolean(v)) };
}

/** A choice: a few short words side by side, or a menu. */
export function enumRow(spec: Spec, onInput: (v: string) => void): Built {
  const id = `f${++uid}`, options = spec.options ?? [];
  const name = (o: string) => spec.names?.[o] ?? o.charAt(0).toUpperCase() + o.slice(1);
  let paint: (v: string) => void;
  let control: HTMLElement;
  if (options.length <= 4 && options.join('').length <= 22) { // (a few short words sit side by side; more or longer ones would be cut, so they take a menu)
    control = el('div', { className: 'segments', role: 'radiogroup', id, ariaLabel: spec.label });
    const buttons = options.map((o) => el('button', { type: 'button', role: 'radio', textContent: name(o) }));
    buttons.forEach((b, i) => b.addEventListener('click', () => { paint(options[i]); onInput(options[i]); }));
    control.append(...buttons);
    paint = (v) => { buttons.forEach((b, i) => { b.setAttribute('aria-checked', String(options[i] === v)); b.tabIndex = options[i] === v ? 0 : -1; }); mark(v !== spec.default); };
  } else {
    const select = el('select', { id }, ...options.map((o) => el('option', { value: o, textContent: name(o) })));
    select.addEventListener('change', () => { paint(select.value); onInput(select.value); });
    control = select;
    paint = (v) => { select.value = v; mark(v !== spec.default); };
  }
  const { row, mark } = rowOf(spec, id, control, () => { paint(String(spec.default)); onInput(String(spec.default)); });
  return { row, set: (v) => paint(String(v)) };
}

const build = (spec: Spec, onInput: (v: Value) => void): Built => {
  if (spec.type === 'colour') return colourRow(spec, onInput);
  if (spec.type === 'bool' || spec.type === 'boolean') return toggleRow(spec, onInput);
  if (spec.type === 'enum' || spec.options) return enumRow(spec, onInput);
  return sliderRow(spec, onInput);
};

const GROUPS: [Where, string][] = [['form', 'Form'], ['fabric', 'Fabric'], ['break', 'Break'], ['weather', 'Weather'], ['surface', 'Surface']];

export interface Inspector {
  render(recipe: Recipe): void;
  sync(recipe: Recipe): void;
}

export function createInspector(host: HTMLElement, api: InspectorApi): Inspector {
  let rockC: HTMLSelectElement | null = null, lastRock = '';
  const open = new Map<string, boolean>();
  let bound: { where: Where; key: string; c: Control; spec: Spec }[] = [];
  let builtKind: Kind | null = null;
  let seedInput: HTMLInputElement;
  let lightC: Built, levelC: Built, showC: Built, wireC: Built, wholeC: Built, pieceC: Built, detailC: Built, wetC: Built | undefined;
  // The help line: what the control under the pointer (or with the focus) does.
  const help = el('p', { className: 'help', textContent: '' });
  help.setAttribute('aria-live', 'polite');
  const tell = (e: Event) => {
    const row = (e.target as HTMLElement).closest?.('.row');
    help.textContent = (row?.querySelector('label') as HTMLElement | null)?.dataset.help ?? '';
  };
  host.addEventListener('pointerover', tell);
  host.addEventListener('focusin', tell);

  const group = (title: string, ...kids: HTMLElement[]) => {
    const d = el('details', { className: 'group', open: open.get(title) ?? true }, el('summary', {}, title), ...kids);
    d.addEventListener('toggle', () => open.set(title, d.open));
    return d;
  };
  const bind = (where: Where, spec: Spec) => {
    const b = build(spec, (v) => api.edit(where, spec.key, v));
    bound.push({ where, key: spec.key, c: b, spec });
    return b.row;
  };

  const rockGroup = () => {
    seedInput = el('input', { type: 'text', className: 'seed', inputMode: 'numeric', autocomplete: 'off', ariaLabel: 'Seed' });
    const commit = (n: number) => { if (Number.isInteger(n) && n >= 0 && n <= 4294967295) api.setSeed(n); else seedInput.value = seedInput.dataset.v ?? ''; };
    seedInput.addEventListener('change', () => commit(Number(seedInput.value.trim() || NaN)));
    seedInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') seedInput.blur();
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); commit(Number(seedInput.dataset.v) + (e.key === 'ArrowUp' ? 1 : -1)); }
      e.stopPropagation();
    });
    const step = (d: number, text: string, label: string) => el('button', { type: 'button', className: 'step', textContent: text, ariaLabel: label, onclick: () => commit(Number(seedInput.dataset.v) + d) });
    const seedLabel = el('label', { htmlFor: 'seed' }, 'Seed');
    seedLabel.dataset.help = 'The number every random choice in the rock comes from. The same recipe and seed always build the same rock.';
    const seedRow = el('div', { className: 'row' }, seedLabel, el('div', { className: 'seedbox' }, step(-1, '−', 'Previous seed'), seedInput, step(1, '+', 'Next seed')));
    seedInput.id = 'seed';
    const actions = el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'button', onclick: api.randomise, title: 'A new seed (R)' }, 'Randomise', el('kbd', {}, 'R')),
      el('button', { type: 'button', className: 'button quiet', onclick: api.reset, title: "Restore the rock's recipe file" }, 'Reset'));
    // The kind of rock: any of the rocks there are, put on this shape (the shape, its seed and its blocks' sizes stay).
    // (the first line stands for a rock that is none of the listed ones: one whose surface has been edited by hand)
    const rockSelect = rockC = el('select', { id: 'rock-type' }, el('option', { value: '', textContent: 'Its own' }), ...api.rocks.map((r) => el('option', { value: r.id, textContent: r.name })));
    rockSelect.addEventListener('change', () => { if (rockSelect.value) api.setRock(rockSelect.value); else rockSelect.value = lastRock; });
    const rockLabel = el('label', { htmlFor: 'rock-type' }, 'Rock type');
    rockLabel.dataset.help = 'Gives this shape another kind of rock: its colours and surface, how its beds lie, how worn and how rough it is. The shape, its seed, the size of its blocks and its covers (moss, snow, a water line) stay as they are. Undo takes it back.';
    const rockRow = el('div', { className: 'row' }, rockLabel, rockSelect);
    return group('Rock', rockRow, seedRow, actions);
  };

  const viewGroup = () => {
    lightC = enumRow({ key: 'light', label: 'Light', type: 'enum', options: api.view.lights, default: 'studio', help: 'How the stage is lit (keys 1 to 4). Raking light shows relief best.' }, (v) => api.view.setLight(v));
    levelC = enumRow({ key: 'level', label: 'Level', type: 'enum', options: api.view.levels, default: 'auto', help: 'Which level of detail is drawn (L): auto picks by distance, 0 is the fullest.' }, (v) => api.view.setLevel(v));
    showC = enumRow({ key: 'show', label: 'Show', type: 'enum', options: api.view.shows, default: 'lit', help: 'The rock lit, or one of its baked maps laid bare (M): colour, normal, data (occlusion red, roughness green) or height.' }, (v) => api.view.setShow(v));
    wireC = toggleRow({ key: 'wire', label: 'Wireframe', type: 'bool', default: false, help: 'Draws the triangles\' edges (W).' }, (v) => api.view.setWire(v));
    wholeC = toggleRow({ key: 'whole', label: 'Below ground', type: 'bool', default: false, help: 'Shows the part of the piece under the ground line, which is buried when it is stood on land.' }, (v) => api.view.setWhole(v));
    pieceC = enumRow({ key: 'piece', label: 'Piece', type: 'enum', options: api.view.pieces, default: 'first', help: 'For a cliff recipe with more than one variant, which of its kit is shown: the first piece, every piece in a row (the walls and the cap joined, then the nose, the corner by itself), or one piece by name.' }, (v) => api.view.setPiece(v));
    detailC = enumRow({ key: 'detail', label: 'Detail', type: 'enum', options: api.view.details, default: '100%', help: 'How much of each level\'s triangle budget is spent. 100% is the full budget; 50% gives levels of about half the triangles, for a game that needs lighter rock. The maps keep their size. "Export for game" writes what is chosen here.' }, (v) => api.view.setDetail(v));
    wetC = api.view.setWet ? sliderRow({ key: 'wetView', label: 'Wet (view)', type: 'number', min: 0, max: 1, step: 0.05, default: 0, help: 'Wets the rock as seen, with no new build: darker and glossier, as after rain. 0 is the rock as baked.' }, (v) => api.view.setWet!(v)) : undefined;
    return group('View', lightC.row, levelC.row, showC.row, ...(wetC ? [wetC.row] : []), wireC.row, wholeC.row, pieceC.row, detailC.row);
  };

  const sync = (recipe: Recipe) => {
    if (rockC) rockC.value = lastRock = api.rockOf(recipe);
    const r = recipe as unknown as Record<string, Record<string, Value> | Value>;
    for (const { where, key, c, spec } of bound) {
      const v = where === 'root' ? r[key] : (r[where] as Record<string, Value> | undefined)?.[key];
      c.set((v ?? spec.default) as Value);
    }
    lightC.set(api.view.light); levelC.set(api.view.level); showC.set(api.view.show); wireC.set(api.view.wire); wholeC.set(api.view.whole); pieceC.set(api.view.piece); detailC.set(api.view.detail); wetC?.set(api.view.wet ?? 0);
    if (document.activeElement !== seedInput) seedInput.value = String(recipe.seed);
    seedInput.dataset.v = String(recipe.seed);
  };
  const render = (recipe: Recipe) => {
    if (builtKind !== recipe.kind) {
      builtKind = recipe.kind;
      bound = [];
      const s = schema(recipe.kind) as unknown as Record<string, readonly Spec[]>;
      const layer = (w: Where, title: string) => group(title, ...s[w].map((f) => bind(w, { ...f, ...fieldUi(recipe.kind, w, f as never) })));
      host.replaceChildren(rockGroup(), ...GROUPS.filter(([w]) => s[w]?.length).map(([w, title]) => layer(w, title)), viewGroup(), help);
    }
    sync(recipe);
  };
  return { render, sync };
}
