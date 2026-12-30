import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';

import { buildBoard } from './board.js';
import { buildScorecards } from './scorecards.js';
import { buildStandings } from './standings.js';

// The strip is faked rather than mounted: the builder rewrites the element's
// `innerHTML` and hangs one listener off it, so the markup it drew is all a
// test needs to read.
let strip;

beforeEach(() => {
  strip = {
    innerHTML: '',
    classList: { add: () => {}, remove: () => {} },
    addEventListener: () => {},
  };
  vi.stubGlobal('window', { location: { pathname: '/league/movieboyz/2026/' } });
  vi.stubGlobal('document', {
    cookie: '',
    querySelector: () => null,
    getElementById: (id) => (id === 'weekend-strip' ? strip : null),
  });
});

const STANDINGS = {
  rows: [{
    userId: 'u1',
    username: 'Marcus',
    rank: 1,
    total: 200,
    slateProfit: 200,
    bombImpact: 0,
    avgLetterboxd: 70,
    roi: 50,
    released: [{
      imdbId: 'tt0111161',
      title: 'Heat',
      pickType: 'hit',
      season: 'WINTER',
      breakeven: 100,
      grossTd: 300,
      profitTd: 200,
    }],
    nextPick: {
      imdbId: 'tt0222222',
      title: 'The Next One',
      pickType: 'alt',
      season: 'SPRING',
      daysUntil: 12,
    },
  }],
};

function draw() {
  buildScorecards(STANDINGS, { u1: '#123456' });
  return strip.innerHTML;
}

describe('the scorecard strip', () => {
  it('links every released Pick to its Movie page', () => {
    expect(draw()).toContain('<a class="movie-title-link" href="/movies/?id=tt0111161">Heat</a>');
  });

  it('links the Next footer to the Movie page', () => {
    expect(draw()).toContain('<a class="movie-title-link" href="/movies/?id=tt0222222">The Next One</a>');
  });
});

describe('a Campaign scoring the box office alone', () => {
  const [bomb, hit] = contract4.movies;
  const campaign = {
    ...contract4,
    movies: [...contract4.movies, {
      ...hit, imdb_id: 'tt4000009', title: 'Not Out', release_date: '2026-09-01',
      score: {}, score_parts: {}, score_td: null, profit_td: null,
    }],
  };
  const board = buildBoard(campaign, [{
    release_year: 2026,
    latest_date: '2026-08-06',
    movies: [{
      imdb_id: hit.imdb_id,
      gross_td: 80_000_000,
      days_running: 62,
      ratings: { letterboxd: { score: 72 }, metacritic: { score: 70 } },
      awards: [{
        body: 'oscars', category: 'Best Picture', nominee: 'A Hit', tier: 'top',
        nominated_on: '2026-07-01', won_on: '2026-07-20',
      }],
    }, { imdb_id: bomb.imdb_id, gross_td: 113_775_940, days_running: 62 }],
  }]);

  it('keeps its scorecards', () => {
    buildScorecards(buildStandings(campaign, board), { chris: '#123456', marcus: '#654321' });
    expect(board.boxOfficeAlone).toBe(true);
    expect(strip.innerHTML.replace(/></g, '>\n<')).toMatchSnapshot();
  });
});
