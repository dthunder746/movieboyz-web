import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';

import { buildBoard } from './board.js';
import { buildCards } from './cards.js';

// The grid is faked the way the shared card view's own test fakes it: the
// builder only ever rewrites `innerHTML` and hangs listeners off the element,
// so holding the markup as a string is enough to assert on what was drawn.
function fakeGrid() {
  return {
    innerHTML: '',
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
}

let grid;

beforeEach(() => {
  grid = fakeGrid();
  vi.stubGlobal('window', { location: { pathname: '/league/movieboyz/2026/' } });
  vi.stubGlobal('document', {
    querySelector: () => null,
    getElementById: (id) => (id === 'movie-cards' ? grid : null),
  });
});

const BOARD = {
  boxOfficeAlone: true,
  rows: [{
    imdbId: 'tt0111161',
    title: 'Heat',
    userId: 'u1',
    username: 'Marcus',
    pickType: 'hit',
    season: 'WINTER',
    releaseDate: '2026-01-10',
    breakeven: 100,
    grossTd: 300,
    profitTd: 200,
    roi: 200,
    weeklyGross: {},
    ratings: {},
  }],
};

function draw(board = BOARD) {
  buildCards(board, { u1: '#123456' }, { has: () => false, toArray: () => [] }, null, null, null);
  return grid.innerHTML;
}

describe('the Campaign card', () => {
  // The name is the way into the Movie's page now, so a reader who is looking
  // at a card is never sent back to the table to find the film again (#188).
  it('makes the card title a link to the Movie page', () => {
    const html = draw();
    expect(html).toContain('<a class="movie-title-link" href="/movies/?id=tt0111161">');
    expect(html).toMatch(/<a class="movie-title-link"[^>]*><span class="movie-title-text">Heat<\/span><\/a>/);
  });

  // The title carries the link, so the line in the expanded area that used to
  // carry it is gone rather than duplicated.
  it('no longer carries a separate way into the Movie page', () => {
    expect(draw()).not.toContain('Open Movie page');
  });

  it('draws the ROI bar where the box office is all that scores', () => {
    expect(draw()).toContain('class="roi-meter"');
  });

  it('draws no bar where the Campaign scores more than the box office', () => {
    const html = draw({ ...BOARD, boxOfficeAlone: false });
    expect(html).not.toContain('roi-meter');
    expect(html).toContain('roi-chip');
  });
});

describe('a Campaign scoring the box office alone', () => {
  const [bomb, hit] = contract4.movies;
  const measured = {
    [hit.imdb_id]: {
      gross_td: 80_000_000,
      weekly_gross: { '2026-W23': 50_000_000, '2026-W24': 30_000_000, '2026-W25': -1_000_000 },
      ratings: { letterboxd: { score: 72, votes: 1200 }, metacritic: { score: 70, votes: 40 } },
      awards: [{
        body: 'oscars', category: 'Best Picture', nominee: 'A Hit', tier: 'top',
        nominated_on: '2026-07-01', won_on: '2026-07-20',
      }],
    },
    [bomb.imdb_id]: { gross_td: 22_500_000, weekly_gross: { '2026-W25': 22_500_000 } },
  };
  const campaign = {
    ...contract4,
    movies: [...contract4.movies, {
      ...hit, imdb_id: 'tt4000009', title: 'Not Out', user_id: null, pick_type: null,
      score: {}, score_parts: {}, score_td: null, profit_td: null,
    }],
  };
  const board = buildBoard(campaign, [{
    release_year: 2026,
    latest_date: '2026-08-06',
    movies: Object.entries(measured).map(([imdb_id, facts]) => ({ imdb_id, ...facts })),
  }]);

  it('keeps its cards', () => {
    expect(board.boxOfficeAlone).toBe(true);
    expect(draw(board).replace(/></g, '>\n<')).toMatchSnapshot();
  });
});
