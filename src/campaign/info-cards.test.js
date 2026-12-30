import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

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
    scoreTd: 200,
    roi: 50,
  };
}

const HIGHLIGHTS = {
  upcoming: [movie('tt1', 'Upcoming One')],
  highest: [movie('tt2', 'Profitable One')],
  lowest: [movie('tt3', 'Worst One')],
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
    buildInfoCards(HIGHLIGHTS, { u1: '#123456' }, { boxOfficeAlone: true });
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

describe('a Campaign scoring more than the box office', () => {
  const [, hit] = everyPart.movies;

  // The hit made money and has a negative Score.
  function tabs() {
    const panned = {
      ...hit,
      score: { '2026-06-05': -30_000_000 },
      score_parts: {
        box_office: { '2026-06-05': 70_000_000 },
        metacritic: { '2026-06-05': -100_000_000 },
      },
      score_td: -30_000_000,
    };
    const loved = { ...hit, imdb_id: 'tt4000002', title: 'Loved' };
    const level = { ...hit, imdb_id: 'tt4000003', title: 'Level', score: { '2026-06-05': 0 }, score_td: 0 };
    const board = buildBoard({ ...everyPart, movies: [panned, loved, level] }, []);
    buildInfoCards(buildHighlights(board), { marcus: '#654321' }, board);
    const pane = (id) => card.innerHTML.split('<div class="info-tab-pane').slice(1)
      .find((html) => html.includes(`data-tab="${id}"`));
    return { highest: pane('profitable'), lowest: pane('worst') };
  }

  const headings = (html) => [...html.matchAll(/<th(?: [^>]*)?>([^<]*)</g)].map(([, text]) => text);
  const titles = (html) => [...html.matchAll(/movie-title-link[^>]*>([^<]*)</g)].map(([, text]) => text);

  it('names the tabs for Score', () => {
    tabs();
    expect(card.innerHTML).toContain('>Highest Scores</button>');
    expect(card.innerHTML).toContain('>Lowest Scores</button>');
    expect(card.innerHTML).not.toContain('Profitable');
  });

  it('splits the Movies by Score, whatever they made', () => {
    const { highest, lowest } = tabs();
    expect(titles(highest)).toEqual(['Loved']);
    expect(titles(lowest)).toEqual(['A Hit']);
  });

  it('shows Movie and Score, with the breakdown on the Score', () => {
    const { highest, lowest } = tabs();
    expect(headings(highest)).toEqual(['Movie', 'Score']);
    expect(highest).toMatch(/<button[^>]*score-trigger[^>]*data-detail=[^>]*><span class="text-pos">100\.0m</);
    expect(lowest).toMatch(/<button[^>]*score-trigger[^>]*data-detail=[^>]*><span class="text-neg">-30\.0m</);
  });
});
