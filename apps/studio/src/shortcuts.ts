// The shortcut sheet (press ?): every key the studio answers to, in one small dialog.
const KEYS: [string, string][] = [
  ['R', 'Randomise the seed'],
  ['J  K', 'Next and previous rock (or the arrow keys)'],
  ['1 – 4', 'Lighting: studio, raking, backlit, daylight'],
  ['L', 'Level of detail: auto, 0, 1, 2, 3'],
  ['M', 'Show the rock lit, or one of its maps'],
  ['W', 'Wireframe on and off'],
  ['/', 'Filter the rock list'],
  ['⌘K', 'Command palette'],
  ['⌘Z  ⇧⌘Z', 'Undo and redo'],
  ['?', 'This sheet'],
  ['Esc', 'Close a dialog'],
];
const MOUSE: [string, string][] = [
  ['Drag the stage', 'Turns the rock; up and down changes the view'],
  ['Scroll or pinch', 'Comes closer'],
  ['Double-click a label', 'Resets that value'],
];

export function createShortcuts() {
  const part = (title: string, rows: [string, string][]) => {
    const dl = Object.assign(document.createElement('dl'), { className: 'keys' });
    for (const [k, v] of rows) {
      const row = document.createElement('div');
      const dt = Object.assign(document.createElement('dt'), { textContent: k });
      const dd = Object.assign(document.createElement('dd'), { textContent: v });
      row.append(dt, dd);
      dl.append(row);
    }
    const h = Object.assign(document.createElement('h2'), { textContent: title });
    return [h, dl];
  };
  const box = Object.assign(document.createElement('div'), { className: 'box sheetbox' });
  const close = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: 'Close', ariaLabel: 'Close the shortcut sheet' });
  box.append(Object.assign(document.createElement('h1'), { textContent: 'Shortcuts' }), ...part('Keys', KEYS), ...part('Pointer', MOUSE), close);
  const root = Object.assign(document.createElement('div'), { className: 'palette', hidden: true });
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Keyboard shortcuts');
  root.append(box);
  document.body.append(root);

  let before: Element | null = null;
  const hide = () => { if (root.hidden) return; root.hidden = true; (before as HTMLElement | null)?.focus?.(); };
  const show = () => { before = document.activeElement; root.hidden = false; close.focus(); };
  close.addEventListener('click', hide);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) hide(); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); e.stopPropagation(); hide(); } else if (e.key === 'Tab') { e.preventDefault(); close.focus(); } });
  return { open: show, close: hide, toggle: () => (root.hidden ? show() : hide()), get isOpen() { return !root.hidden; } };
}
