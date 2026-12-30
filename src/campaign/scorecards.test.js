import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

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

describe('a Campaign scoring more than the box office', () => {
  const [bomb, hit] = everyPart.movies;

  function cards({ rules = {}, movie = {}, ratings = { metacritic: { score: 70 } } } = {}) {
    const campaign = {
      ...everyPart,
      ruleset: { ...everyPart.ruleset, ...rules },
      movies: [bomb, { ...hit, ...movie }],
    };
    const board = buildBoard(campaign, [{
      latest_date: '2026-08-06',
      movies: [
        { imdb_id: hit.imdb_id, gross_td: 80_000_000, ratings, awards: [{
          body: 'oscars', category: 'Best Picture', nominee: 'A Hit', tier: 'top',
          nominated_on: '2026-07-01', won_on: '2026-07-20',
        }] },
        { imdb_id: bomb.imdb_id, gross_td: 113_775_940, ratings: { metacritic: { score: 45 } } },
      ],
    }]);
    buildScorecards(buildStandings(campaign, board), { chris: '#123456', marcus: '#654321' }, board);
    const card = (userId) => strip.innerHTML.split('<div class="scorecard-card')
      .find((html) => html.includes(`data-user="${userId}"`));
    return { chris: card('chris'), marcus: card('marcus') };
  }

  const stats = (html) => [...html.matchAll(
    /scorecard-stat-value[^>]*>([^<]*)<\/div><div class="scorecard-stat-label"[^>]*>([^<]*)</g,
  )].map(([, value, label]) => [label, value]);
  const headings = (html) => [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(([, text]) => text);

  it('explains the Season Total along the top, with a $ on Profit alone', () => {
    const { marcus } = cards();
    expect(stats(marcus)).toEqual([
      ['Profit', '$70.0m'],
      ['Metacritic', '+100.0m'],
      ['Oscars', '+260.0m'],
      ['Diminishing', '-330.0m'],
      ['Bomb impact', '-236.2m'],
      ['Watch bonus', '+10.0m'],
    ]);
    expect(marcus).toMatch(/scorecard-season-total[^>]*>-126\.2m</);
  });

  it('lists the rating with its points, Profit and Score for each Movie', () => {
    const { marcus } = cards();
    expect(headings(marcus)).toEqual(['Movie', 'Metacritic', 'Profit', 'Score']);
    expect(marcus).toContain(
      '70<span class="rating-points text-pos">(+100m)</span></td><td class="text-pos">$70.0m</td>',
    );
    expect(marcus).toMatch(/<button[^>]*score-trigger[^>]*data-detail=[^>]*>.*100\.0m/);
  });

  it('keeps a bomb in the list, with a negative rating figure', () => {
    const { chris } = cards();
    expect(chris).toContain('Masters of the Universe');
    expect(chris).toContain('45<span class="rating-points text-neg">(-150m)</span>');
  });

  it('keeps the points of an odd rate, and gives a rating on the baseline none', () => {
    const points = (value) => cards({
      movie: { score_parts: { ...hit.score_parts, metacritic: { '2026-06-05': value } } },
    }).marcus.match(/rating-points[^>]*>([^<]*)</)[1];
    expect(points(2_500_000)).toBe('(+2.5m)');
    expect(points(0)).toBe('(0)');
  });

  it('dashes an unrated Movie and leaves its points space empty', () => {
    const { score_parts: { metacritic, ...unrated } } = hit;
    const { marcus } = cards({ ratings: null, movie: { score_parts: unrated } });
    expect(marcus).toContain('<span class="text-neu">—</span><span class="rating-points text-neu"></span>');
  });

  it('marks Oscars on the name, with the trophy outside the link', () => {
    expect(cards().marcus).toMatch(
      /<span class="movie-title-text oscar-won">A Hit<\/span><\/a><button[^>]*oscar-trophy/,
    );
  });

  it('has no column for a category that is off', () => {
    const { marcus } = cards({ rules: { metacritic: { on: false }, box_office: { on: false } } });
    expect(headings(marcus)).toEqual(['Movie', 'Score']);
  });
});
