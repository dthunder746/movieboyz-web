import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  buildCards, markedTitle, movieTitleLink, scoreWeekTable, weekAxisIndexes, weekDeltas, weekTable,
  weeklyModule, weeklyScoreModule,
} from './cards.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('weekAxisIndexes', () => {
  it('labels every bar while there are few enough to fit', () => {
    expect(weekAxisIndexes(1)).toEqual([0]);
    expect(weekAxisIndexes(3)).toEqual([0, 1, 2]);
    expect(weekAxisIndexes(4)).toEqual([0, 1, 2, 3]);
  });

  it('thins the labels out as the run gets longer', () => {
    expect(weekAxisIndexes(10)).toEqual([0, 2, 5, 7, 9]);
    expect(weekAxisIndexes(20)).toHaveLength(6);
  });

  it('always labels the first and the latest bar', () => {
    for (const n of [2, 5, 9, 13, 30]) {
      const idx = weekAxisIndexes(n);
      expect(idx[0]).toBe(0);
      expect(idx.at(-1)).toBe(n - 1);
    }
  });

  it('never labels the same bar twice', () => {
    for (const n of [1, 2, 3, 5, 6, 7, 9, 13]) {
      const idx = weekAxisIndexes(n);
      expect(new Set(idx).size).toBe(idx.length);
    }
  });
});

describe('weekDeltas', () => {
  it('measures each week against the one before it', () => {
    expect(weekDeltas([
      { num: 10, gross: 200 },
      { num: 11, gross: 300 },
      { num: 12, gross: 150 },
    ])).toEqual([
      { num: 10, gross: 200, deltaPct: null },
      { num: 11, gross: 300, deltaPct: 50 },
      { num: 12, gross: 150, deltaPct: -50 },
    ]);
  });

  it('has no delta against a week that took nothing', () => {
    expect(weekDeltas([{ num: 10, gross: 0 }, { num: 11, gross: 500 }])[1].deltaPct).toBeNull();
  });

  it('measures against the size of the drop, not its sign', () => {
    // A revised-down week can read negative. Dividing by the signed figure
    // would flip the delta's sign and show a recovery as a collapse.
    expect(weekDeltas([{ num: 10, gross: -200 }, { num: 11, gross: -100 }])[1].deltaPct).toBe(50);
  });
});

describe('weeklyModule', () => {
  const weeks = [{ num: 10, gross: 200 }, { num: 11, gross: 400 }, { num: 12, gross: 100 }];

  it('draws one bar per week, the latest at full opacity', () => {
    const html = weeklyModule(weeks, '#ff0000', 100);
    const bars = html.match(/<rect [^>]*>/g);
    expect(bars).toHaveLength(3);
    expect(bars.at(-1)).toContain('opacity="1"');
    expect(bars.slice(0, -1).every((bar) => bar.includes('opacity="0.5"'))).toBe(true);
    expect(html).toContain('fill="#ff0000"');
  });

  it('labels the axis with the weeks own numbers', () => {
    const html = weeklyModule(weeks, '#ff0000', 100);
    expect(html).toContain('W10');
    expect(html).toContain('W12');
  });

  it('draws nothing at all for a Movie with no weeks', () => {
    expect(weeklyModule([], '#ff0000', 100)).toBe('');
    expect(weeklyModule(null, '#ff0000', 100)).toBe('');
  });

  it('falls back to the caption alone when there is no shape to draw', () => {
    const solo = weeklyModule([{ num: 10, gross: 0 }], '#ff0000', 500);
    expect(solo).toContain('Gross this week');
    expect(solo).not.toContain('<svg');

    expect(weeklyModule([{ num: 10, gross: 0 }], '#ff0000', null)).toBe('');
  });
});

describe('weeklyScoreModule', () => {
  const weeks = [
    { num: 23, score: -200e6, total: -200e6 },
    { num: 24, score: 100e6, total: -100e6 },
    { num: 25, score: 0, total: -100e6 },
  ];
  const number = (tag, name) => Number(new RegExp(` ${name}="([^"]+)"`).exec(tag)[1]);
  const read = (given) => {
    const html = weeklyScoreModule(given, '#ff0000', -200e6);
    return {
      html,
      zero: number(html.match(/<line [^>]*>/)[0], 'y1'),
      bars: html.match(/<rect [^>]*>/g).map((bar) => ({
        top: number(bar, 'y'), bottom: number(bar, 'y') + number(bar, 'height'),
      })),
    };
  };

  it('draws a gain up from the zero line and a loss down from it', () => {
    const { zero, bars: [loss, gain] } = read(weeks);
    expect(zero).toBeCloseTo(10);
    expect(loss.top).toBeCloseTo(zero);
    expect(loss.bottom).toBeCloseTo(30);
    expect(gain.bottom).toBeCloseTo(zero);
    expect(gain.top).toBeCloseTo(0);
  });

  it('keeps every bar inside the chart, whichever side of zero the weeks fall', () => {
    const signs = [weeks, weeks.map((week) => ({ ...week, score: Math.abs(week.score) })),
      weeks.map((week) => ({ ...week, score: -Math.abs(week.score) })),
      [{ num: 23, score: -900e6 }, { num: 24, score: 1e6 }],
      [{ num: 23, score: 900e6 }, { num: 24, score: -1e6 }]];
    for (const given of signs) {
      const { zero, bars } = read(given);
      expect(zero).toBeGreaterThanOrEqual(0);
      expect(zero).toBeLessThanOrEqual(30);
      for (const { top, bottom } of bars) {
        expect(top).toBeGreaterThanOrEqual(0);
        expect(bottom).toBeLessThanOrEqual(30);
      }
    }
  });

  it('gives this week’s Score in points', () => {
    const { html } = read(weeks);
    expect(html).toContain('Weekly score');
    expect(html).toContain('This week</span>-200.0m');
    expect(html).not.toContain('$');
  });

  it('draws a single week, whether or not it is this week', () => {
    const { zero, bars } = read(weeks.slice(0, 1));
    expect(bars).toHaveLength(1);
    expect(bars[0].top).toBeCloseTo(zero);
    expect(bars[0].bottom).toBeCloseTo(30);

    const past = weeklyScoreModule(weeks.slice(0, 1), '#ff0000', null);
    expect(past).toContain('<rect');
    expect(past).not.toContain('This week');
  });

  it('is nothing for a Movie with no weeks', () => {
    expect(weeklyScoreModule([], '#ff0000', null)).toBe('');
  });
});

describe('scoreWeekTable', () => {
  it('lists each week’s Score and the running total, newest first', () => {
    const html = scoreWeekTable([
      { num: 23, score: -200e6, total: -200e6 }, { num: 24, score: 250e6, total: 50e6 },
    ]);
    const rows = [...html.matchAll(/<tr>(<td.*?)<\/tr>/g)]
      .map((row) => [...row[1].matchAll(/<td[^>]*>([^<]*)/g)].map((cell) => cell[1]));
    expect(rows).toEqual([['#24', '+250.0m', '50.0m'], ['#23', '-200.0m', '-200.0m']]);
  });

  it('says so when a Movie has no Score yet', () => {
    expect(scoreWeekTable([])).toContain('No weekly data yet');
  });
});

describe('weekTable', () => {
  it('lists the weeks newest first with each change against the week before', () => {
    const html = weekTable([
      { num: 10, gross: 200 },
      { num: 11, gross: 300 },
    ]);
    expect(html.indexOf('#11')).toBeLessThan(html.indexOf('#10'));
    expect(html).toContain('+50%');
  });

  it('says so when a Movie has no weekly data yet', () => {
    expect(weekTable([])).toContain('No weekly data yet');
  });
});

describe('movieTitleLink', () => {
  // The class is the contract: the gestures stand off anything carrying it, so
  // a tap on the title navigates rather than expanding the card.
  it('wraps the title markup in a link the card gestures stand off', () => {
    vi.stubGlobal('window', { location: { pathname: '/movies/' } });
    vi.stubGlobal('document', { querySelector: () => null });

    const html = movieTitleLink('tt0111161', '<span class="movie-title-text">Heat</span>');

    expect(html).toContain('class="movie-title-link"');
    expect(html).toContain('<span class="movie-title-text">Heat</span>');
    expect(html).toMatch(/href="[^"]*tt0111161[^"]*"/);
  });

  // Where a film actually lives, asserted where a link to one is written
  // rather than only where the address is composed. The `movie` segment is
  // gone and a card written from the Movies section links back into it (#187).
  it('links into the Movies section carrying the identifier', () => {
    vi.stubGlobal('window', { location: { pathname: '/movies/' } });
    vi.stubGlobal('document', { querySelector: () => null });

    expect(movieTitleLink('tt0111161', 'Heat')).toContain('href="/movies/?id=tt0111161"');
  });
});

describe('markedTitle', () => {
  const movie = { imdbId: 'tt0111161', title: 'Heat & Dust', oscars: null };

  it('links a plain escaped title when there are no Oscars', () => {
    vi.stubGlobal('window', { location: { pathname: '/movies/' } });
    vi.stubGlobal('document', { querySelector: () => null });
    expect(markedTitle(movie)).toBe(movieTitleLink(
      'tt0111161', '<span class="movie-title-text">Heat &amp; Dust</span>',
    ));
  });

  it('marks the name and puts the trophy after the link', () => {
    vi.stubGlobal('window', { location: { pathname: '/movies/' } });
    vi.stubGlobal('document', { querySelector: () => null });
    const oscars = { awards: [{ category: 'Best Picture', nominee: 'Heat', won: true }], won: true, points: 1 };
    const html = markedTitle({ ...movie, oscars });
    expect(html).toContain('class="movie-title-text oscar-won"');
    expect(html.indexOf('oscar-trophy')).toBeGreaterThan(html.indexOf('</a>'));
  });
});

describe('buildCards', () => {
  // The grid the builder is handed is faked rather than a real DOM, so the fake
  // has to model the few operations the builder performs on it: a full rewrite
  // through `innerHTML`, and, for the show-more button, finding it, inserting
  // the next slice of cards in front of it, relabelling it and taking it away.
  // Holding the markup as a string lets a test assert on exactly what was drawn.
  const SHOW_MORE_RE = /<button[^>]*cards-show-more[^>]*>[\s\S]*?<\/button>/;

  function container() {
    const listeners = new Map();
    const repainted = [];
    const grid = {
      innerHTML: '',
      addEventListener: (type, handler) => listeners.set(type, handler),
      listeners,
      repainted,
      // Only the cards actually drawn exist to be found, which is the point of
      // the syncSelection test below.
      querySelectorAll: () => [...grid.innerHTML.matchAll(/data-imdb-id="([^"]+)"/g)]
        .map((match) => ({
          dataset: { imdbId: match[1] },
          classList: { toggle: (name, on) => repainted.push([match[1], name, on]) },
        })),
      querySelector(selector) {
        if (selector !== '.cards-show-more') return null;
        const match = SHOW_MORE_RE.exec(grid.innerHTML);
        if (!match) return null;
        return {
          insertAdjacentHTML(position, html) {
            if (position !== 'beforebegin') return;
            grid.innerHTML = grid.innerHTML.slice(0, match.index)
              + html
              + grid.innerHTML.slice(match.index);
          },
          remove() {
            grid.innerHTML = grid.innerHTML.replace(SHOW_MORE_RE, '');
          },
          set textContent(text) {
            grid.innerHTML = grid.innerHTML.replace(
              SHOW_MORE_RE,
              (button) => button.replace(/>[\s\S]*?<\/button>/, `>${text}</button>`),
            );
          },
        };
      },
    };
    return grid;
  }

  function harness(rows, visibleIds, pageSize) {
    const grid = container();
    vi.stubGlobal('document', { getElementById: (id) => (id === 'movie-cards' ? grid : null) });

    const selected = new Set();
    const cardMarkup = vi.fn((row) => `<div data-imdb-id="${row.imdbId}"></div>`);
    const cards = buildCards({
      rows,
      compare: () => (a, b) => a.imdbId.localeCompare(b.imdbId),
      cardMarkup,
      selection: {
        has: (id) => selected.has(id),
        toArray: () => [...selected],
        toggle: (id) => (selected.has(id) ? selected.delete(id) : selected.add(id)),
      },
      visibleIds,
      pageSize,
    });

    return {
      cards, grid, cardMarkup, selected,
    };
  }

  function drawnIds(grid) {
    return [...grid.innerHTML.matchAll(/data-imdb-id="([^"]+)"/g)].map((match) => match[1]);
  }

  function clickShowMore(grid) {
    grid.listeners.get('click')({
      target: { closest: (selector) => (selector === '.cards-show-more' ? {} : null) },
    });
  }

  const ROWS = [{ imdbId: 'tt1' }, { imdbId: 'tt2' }, { imdbId: 'tt3' }];

  // Ids sort in the order they are made, which keeps the slices predictable.
  function manyRows(n) {
    return Array.from({ length: n }, (unused, i) => ({ imdbId: `tt${String(i).padStart(3, '0')}` }));
  }

  it('draws one card per row, through the markup it was given', () => {
    const { grid, cardMarkup } = harness(ROWS);
    expect(cardMarkup).toHaveBeenCalledTimes(3);
    expect(grid.innerHTML.match(/data-imdb-id/g)).toHaveLength(3);
  });

  it('draws only the rows the filters left visible', () => {
    const { grid, cardMarkup } = harness(ROWS, ['tt1', 'tt3']);
    expect(cardMarkup).toHaveBeenCalledTimes(2);
    expect(grid.innerHTML).not.toContain('tt2');
  });

  it('redraws on a change of what is visible', () => {
    const { cards, cardMarkup, grid } = harness(ROWS, ['tt1']);
    cardMarkup.mockClear();

    cards.setVisibleIds(['tt2', 'tt3']);

    expect(cardMarkup).toHaveBeenCalledTimes(2);
    expect(grid.innerHTML).toContain('tt3');
  });

  it('says so rather than drawing an empty grid', () => {
    const { grid } = harness(ROWS, []);
    expect(grid.innerHTML).toContain('No movies match the current filters.');
  });

  it('is inert when the page carries no card grid', () => {
    vi.stubGlobal('document', { getElementById: () => null });
    expect(buildCards({ rows: ROWS, compare: () => () => 0, cardMarkup: () => '' })).toBeNull();
  });

  describe('show more', () => {
    it('draws the first page only, and offers the rest by the page', () => {
      const { grid, cardMarkup } = harness(manyRows(7), null, 3);

      expect(cardMarkup).toHaveBeenCalledTimes(3);
      expect(drawnIds(grid)).toEqual(['tt000', 'tt001', 'tt002']);
      expect(grid.innerHTML).toContain('cards-show-more');
      expect(grid.innerHTML).toContain('Show 3 more');
    });

    it('offers only what is left when fewer remain than a page', () => {
      const { grid } = harness(manyRows(5), null, 3);
      clickShowMore(grid);

      expect(drawnIds(grid)).toHaveLength(5);
      expect(grid.innerHTML).not.toContain('cards-show-more');
    });

    it('appends the next page without rebuilding the cards already drawn', () => {
      const { grid, cardMarkup } = harness(manyRows(7), null, 3);
      cardMarkup.mockClear();

      clickShowMore(grid);

      // Only the new slice is built, and it lands after what was there.
      expect(cardMarkup).toHaveBeenCalledTimes(3);
      expect(drawnIds(grid)).toEqual(['tt000', 'tt001', 'tt002', 'tt003', 'tt004', 'tt005']);
      expect(grid.innerHTML).toContain('Show 1 more');

      clickShowMore(grid);

      expect(drawnIds(grid)).toHaveLength(7);
      expect(grid.innerHTML).not.toContain('cards-show-more');
    });

    it('draws no button when everything fits on the first page', () => {
      const { grid } = harness(manyRows(3), null, 3);
      expect(grid.innerHTML).not.toContain('cards-show-more');
    });

    it('draws no button behind the empty message', () => {
      const { grid } = harness(manyRows(7), [], 3);
      expect(grid.innerHTML).toContain('No movies match the current filters.');
      expect(grid.innerHTML).not.toContain('cards-show-more');
    });

    it('goes back to the first page on a sort, a filter or a redraw', () => {
      const { cards, grid } = harness(manyRows(7), null, 3);

      clickShowMore(grid);
      cards.setSort('title', 'asc');
      expect(drawnIds(grid)).toHaveLength(3);

      clickShowMore(grid);
      cards.setVisibleIds(null);
      expect(drawnIds(grid)).toHaveLength(3);

      clickShowMore(grid);
      cards.rerender();
      expect(drawnIds(grid)).toHaveLength(3);
    });

    it('starts no card press when the button is pressed', () => {
      vi.useFakeTimers();
      try {
        const { grid } = harness(manyRows(7), null, 3);
        const button = { dataset: {} };
        // The real button answers to its own selector and to nothing else.
        // In particular it is inside no `.movie-card`, so the gesture handler
        // has nothing to take hold of and the press never begins.
        const target = {
          closest: (selector) => (selector === '.cards-show-more' ? button : null),
        };

        grid.listeners.get('pointerdown')({
          isPrimary: true, target, clientX: 0, clientY: 0,
        });

        // Had a press begun, holding it this long would plot the "card" through
        // `selection.toggle`, which this harness does not provide, and the
        // timer would throw.
        expect(() => vi.advanceTimersByTime(1000)).not.toThrow();

        grid.listeners.get('pointerup')({ target });
        expect(drawnIds(grid)).toHaveLength(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it('repaints the drawn cards on a selection change and ignores the rest', () => {
      const { cards, grid, selected } = harness(manyRows(7), null, 3);
      selected.add('tt005'); // plotted from the chart, its card not drawn yet

      expect(() => cards.syncSelection()).not.toThrow();

      expect(grid.repainted.map(([id]) => id)).toEqual(['tt000', 'tt001', 'tt002']);
      expect(grid.repainted.every(([, , on]) => on === false)).toBe(true);
    });
  });

  describe('a press on a card', () => {
    // A press on something inside the card, which is `inside` by selector.
    function press(inside, { holdFor = 0, type = 'pointerup' } = {}) {
      vi.useFakeTimers();
      const { grid, selected } = harness(ROWS);
      const toggled = vi.fn();
      const card = {
        dataset: { imdbId: 'tt1' },
        querySelector: () => ({ classList: { toggle: toggled } }),
      };
      const event = {
        isPrimary: true,
        clientX: 0,
        clientY: 0,
        preventDefault: vi.fn(),
        target: {
          closest: (selector) => {
            if (selector === '.movie-card') return card;
            return selector === inside ? {} : null;
          },
        },
      };
      if (type === 'pointerup') grid.listeners.get('pointerdown')(event);
      vi.advanceTimersByTime(holdFor);
      grid.listeners.get(type)(event);
      vi.useRealTimers();
      return { opened: toggled.mock.calls.length > 0, plotted: selected.has('tt1') };
    }

    it('opens it on a tap and plots it on a hold or a right-click', () => {
      expect(press(null)).toEqual({ opened: true, plotted: false });
      expect(press(null, { holdFor: 600 })).toEqual({ opened: false, plotted: true });
      expect(press(null, { type: 'contextmenu' })).toEqual({ opened: false, plotted: true });
    });

    it('does neither on something with details of its own', () => {
      const none = { opened: false, plotted: false };
      expect(press('[data-detail]')).toEqual(none);
      expect(press('[data-detail]', { holdFor: 600 })).toEqual(none);
      expect(press('[data-detail]', { type: 'contextmenu' })).toEqual(none);
    });
  });
});
