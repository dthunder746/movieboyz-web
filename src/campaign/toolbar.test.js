import { describe, expect, it, vi } from 'vitest';

import { createFilterState } from './filters.js';
import { createToolbar } from './toolbar.js';

function element() {
  const listeners = {};
  return {
    innerHTML: '',
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    getBoundingClientRect: () => ({ height: 0, width: 0 }),
    addEventListener(type, handler) { (listeners[type] ??= []).push(handler); },
    fire(type, event) { for (const handler of listeners[type] ?? []) handler(event); },
    setAttribute() {},
    querySelectorAll: () => [],
    querySelector: () => null,
  };
}

// The filter's row in the panel, as its label and its buttons, and the chip each
// button leaves behind.
function resultFilter(boxOfficeAlone) {
  const read = (press) => {
    const elements = Object.fromEntries(
      ['filters-panel', 'filters-toggle', 'filters-badge', 'filter-chips'].map((id) => [id, element()]),
    );
    vi.stubGlobal('document', { getElementById: (id) => elements[id] });
    const filters = createFilterState({ onChange: () => toolbar.refresh() });
    const toolbar = createToolbar({ filters, users: [], colorMap: {}, board: { boxOfficeAlone } });
    elements['filters-toggle'].fire('click');
    const panel = elements['filters-panel'];
    const row = panel.innerHTML.split('<div class="filter-row">')
      .find((html) => /Profitability|>Score</.test(html));
    const buttons = [...row.matchAll(/<button[^>]*data-([\w-]+)="(\w+)"[^>]*>([^<]*)</g)];
    if (press !== undefined) {
      const [, attribute, value] = buttons[press];
      const key = attribute.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      panel.fire('click', {
        target: {
          closest: (selector) => (
            selector === `[data-${attribute}]` ? { dataset: { [key]: value } } : null
          ),
        },
      });
    }
    return {
      label: row.match(/filter-label">([^<]*)</)[1],
      buttons: buttons.map(([, , , text]) => text),
      chip: elements['filter-chips'].innerHTML.match(/data-label="([^"]*)"/)?.[1] ?? null,
    };
  };
  const { label, buttons } = read();
  return { label, buttons, chips: [read(1).chip, read(2).chip] };
}

describe('the filter on what a Movie has made', () => {
  it('is Profitability where the box office is all that scores', () => {
    expect(resultFilter(true)).toEqual({
      label: 'Profitability',
      buttons: ['All', 'Profitable', 'In the red'],
      chips: ['Profitable', 'In the red'],
    });
  });

  it('is Score where more than the box office scores', () => {
    expect(resultFilter(false)).toEqual({
      label: 'Score',
      buttons: ['All', 'Positive', 'Negative'],
      chips: ['Positive Score', 'Negative Score'],
    });
  });
});
