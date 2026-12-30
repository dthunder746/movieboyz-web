import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';

import { buildBoard } from './board.js';
import { buildHighlights } from './highlights.js';
import { buildInfoCards } from './info-cards.js';

// The card is faked the way the scorecard strip's test fakes the strip: the
// builder rewrites `innerHTML` and hangs one listener off the element.
let card;

beforeEach(() => {
  card = {
    innerHTML: '',
    addEventListener: () => {},
    querySelectorAll: () => [],
    style: {},
  };
  vi.stubGlobal('window', {
    location: { pathname: '/league/movieboyz/2026/' },
    innerWidth: 1200,
    addEventListener: () => {},
  });
  vi.stubGlobal('document', {
    cookie: '',
    querySelector: () => null,
    getElementById: (id) => (id === 'info-cards' ? card : null),
  });
});

function movie(imdbId, title) {
  return {
    imdbId,
    title,
    userId: 'u1',
    username: 'Marcus',
    pickType: 'hit',
    season: 'WINTER',
    releaseDate: '2026-01-10',
    releasedDigital: '2026-03-01',
    digitalWindowDays: 50,
    profitTd: 200,
    roi: 50,
  };
}

const HIGHLIGHTS = {
  upcoming: [movie('tt1', 'Upcoming One')],
  profitable: [movie('tt2', 'Profitable One')],
  worst: [movie('tt3', 'Worst One')],
  streaming: {
    all: [movie('tt4', 'Streaming One')],
    upcomingDigital: [movie('tt4', 'Streaming One')],
    availableNow: [],
  },
  daily: { label: 'Daily', rows: [{ movie: movie('tt5', 'Daily One'), gross: 10, pctYd: 1, pctLw: 2 }] },
  weekly: { label: 'Weekly', rows: [{ movie: movie('tt6', 'Weekly One'), gross: 10, pctLw: 2 }] },
};

describe('the info tabs', () => {
  // Every tab writes its Movie cell through the one helper, so linking there
  // links all six at once (#188).
  it('links the film name in every tab', () => {
    buildInfoCards(HIGHLIGHTS, { u1: '#123456' });
    for (const [id, title] of [
      ['tt1', 'Upcoming One'], ['tt2', 'Profitable One'], ['tt3', 'Worst One'],
      ['tt4', 'Streaming One'], ['tt5', 'Daily One'], ['tt6', 'Weekly One'],
    ]) {
      expect(card.innerHTML).toContain(`<a class="movie-title-link" href="/movies/?id=${id}">${title}</a>`);
    }
  });
});

describe('a Campaign scoring the box office alone', () => {
  it('keeps its tabs', () => {
    const board = buildBoard(contract4, [{
      release_year: 2026,
      latest_date: '2026-08-06',
      movies: contract4.movies.map((movie) => ({
        imdb_id: movie.imdb_id,
        gross_td: 80_000_000,
        days_running: 62,
        released_digital: '2026-08-01',
        daily_change: { '2026-07-30': 200_000, '2026-08-05': 100_000, '2026-08-06': 150_000 },
        weekly_gross: { '2026-W31': 900_000, '2026-W32': 700_000 },
      })),
    }]);
    buildInfoCards(buildHighlights(board), { chris: '#123456', marcus: '#654321' }, board);
    expect(board.boxOfficeAlone).toBe(true);
    expect(card.innerHTML.replace(/></g, '>\n<')).toMatchSnapshot();
  });
});
