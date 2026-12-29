// PROTOTYPE, throwaway: platform issue #229, "what replaces the ROI bar on a
// card?" Cards beside today's, switchable via `?variant=`, on the 2026
// Campaign page. Add `&oscars=1` for invented Oscar results.
import { buildCards as buildSharedCards } from '../../shared/cards.js';
import { buildCards as buildTodayCards } from '../cards.js';
import { compareRows, scoredRows } from './model.js';
import {
  VariantD, VariantF, VariantG, VariantH,
} from './markup.js';
import './prototype.css';

const VARIANTS = {
  now: { name: "Today's card, 2026 rules" },
  D: { name: 'Before: own scale per card', markup: VariantD },
  F: { name: 'Zero centred, log scale', markup: VariantF },
  G: { name: 'Zero centred, stops at 250m', markup: VariantG },
  H: { name: 'One bar for the Score', markup: VariantH },
};
const KEYS = Object.keys(VARIANTS);
const params = () => new URLSearchParams(window.location.search);

export const prototypeOn = import.meta.env.DEV && params().has('variant');

const currentKey = () => (VARIANTS[params().get('variant')] ? params().get('variant') : 'G');
const afterOscars = () => params().get('oscars') === '1';

export function buildPrototypeCards(board, colorMap, selection, visibleIds, sortField, sortDir) {
  const { markup } = VARIANTS[currentKey()];
  if (!markup) return buildTodayCards(board, colorMap, selection, visibleIds, sortField, sortDir);

  return buildSharedCards({
    rows: scoredRows(board, afterOscars()),
    compare: compareRows,
    cardMarkup: (row, isSelected) => markup(row, colorMap, isSelected),
    selection, visibleIds, sortField, sortDir,
  });
}

export function mountSwitcher(redraw) {
  const bar = document.createElement('div');
  bar.className = 'pcs-switcher';
  document.body.append(bar);

  function paint() {
    const key = currentKey();
    bar.innerHTML = '<button data-step="-1" aria-label="Previous">←</button>'
      + `<span>${key === 'now' ? '' : `${key}: `}${VARIANTS[key].name}</span>`
      + '<button data-step="1" aria-label="Next">→</button>'
      + (key === 'now' ? '' : `<button data-oscars>${afterOscars() ? 'After the Oscars (invented)' : 'As of today'}</button>`);
  }
  function go(changes) {
    const next = params();
    for (const [name, value] of Object.entries(changes)) next.set(name, value);
    window.history.replaceState(null, '', `?${next}`);
    paint();
    redraw();
  }
  function step(by) {
    go({ variant: KEYS[(KEYS.indexOf(currentKey()) + by + KEYS.length) % KEYS.length] });
  }

  bar.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.step) step(Number(button.dataset.step));
    else go({ oscars: afterOscars() ? '0' : '1' });
  });
  document.addEventListener('keydown', (event) => {
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  });
  paint();
  document.getElementById('movie-cards').scrollIntoView();
}
