import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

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

describe('a Campaign scoring more than the box office', () => {
  const [, hit] = everyPart.movies;
  const facts = {
    imdb_id: hit.imdb_id,
    gross_td: 80_000_000,
    weekly_gross: { '2026-W23': 50_000_000, '2026-W24': 30_000_000 },
    ratings: {
      letterboxd: { score: 72 }, metacritic: { score: 70 }, rt_critic: { score: 91 },
    },
    awards: [{
      body: 'oscars', category: 'Best Picture', nominee: 'A Hit', tier: 'top',
      nominated_on: '2026-07-01', won_on: '2026-07-20',
    }],
  };
  function card(rules = {}, movie = {}) {
    const campaign = {
      ...everyPart,
      ruleset: { ...everyPart.ruleset, ...rules },
      movies: [{ ...hit, ...movie }],
    };
    return draw(buildBoard(campaign, [{ latest_date: '2026-08-06', movies: [facts] }]));
  }

  it('leads with Score, which opens its breakdown', () => {
    const [, trigger] = /<button([^>]*score-trigger[^>]*>.*?)<\/button>/.exec(card());
    expect(trigger).toContain('100.0m');
    expect(trigger).not.toContain('>$');
    expect(trigger).toContain('data-detail=');
    expect(trigger).toContain('Diminishing returns');
  });

  it('has no bar, ROI, B/E or Letterboxd', () => {
    const html = card();
    for (const gone of ['roi-', 'B/E', 'Letterboxd']) expect(html).not.toContain(gone);
    expect(html).toContain('Marcus  ·  Opened Jun 05 2026</div>');
  });

  it('shows the Ratings that are scored, and none where none are', () => {
    const chips = (html) => [...html.matchAll(/rating-chip[^>]*><img[^>]*alt="([^"]*)"[^>]*>([^<]*)/g)]
      .map(([, name, score]) => [name, score]);
    expect(chips(card())).toEqual([['Metacritic', '70']]);
    expect(chips(card({ rotten_tomatoes: { on: true, baseline: 60 } })))
      .toEqual([['Rotten Tomatoes', '91%'], ['Metacritic', '70']]);
    expect(chips(card({ metacritic: { on: false } }))).toEqual([]);
  });

  it('marks its Oscars on the name, with the trophy outside the link', () => {
    expect(card()).toMatch(
      /<span class="movie-title-text oscar-won">A Hit<\/span><\/a><button[^>]*oscar-trophy/,
    );
    expect(card({ oscars: { on: false } })).not.toContain('oscar');
  });

  it('counts its weeks in Score and gives its Score rank', () => {
    const html = card();
    expect(html).toContain('Weekly score');
    expect(html).toContain('Score rank <strong>#1</strong> of 1');
    expect(html).toContain('<th>Total</th>');
    expect(html).not.toContain('gross');
  });

  it('dashes a Movie that has not opened, with nothing to open', () => {
    const html = card({}, { score: {}, score_parts: {}, score_td: null, profit_td: null });
    expect(html).toContain('<span class="hero-profit text-neu">—</span>');
    expect(html).not.toContain('score-trigger');
    expect(html).toContain('No weekly data yet');
  });
});
