import { describe, expect, it } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';

import { buildBoard } from './board.js';
import { CAMPAIGN_LAYOUT } from './layout.js';
import { readCompact, readDetailed } from './testing/render-table.js';

const HIT = 'tt4000001';
const BOMB = 'tt0427340';
const COLORS = { marcus: '#123456', chris: '#654321' };

const boxOfficeOnly = {
  ...contract4,
  ruleset: { ...contract4.ruleset, breakeven_multiplier: 2 },
};

const slice = {
  release_year: 2026,
  latest_date: '2026-08-06',
  movies: [
    {
      imdb_id: HIT,
      gross_td: 80_000_000,
      days_running: 62,
      daily_change: { '2026-06-05': 50_000_000, '2026-06-08': 30_000_000 },
      weekly_gross: { '2026-W23': 50_000_000, '2026-W24': 30_000_000 },
      ratings: { letterboxd: { score: 72, votes: 1200 }, metacritic: { score: 70, votes: 40 } },
      // Awards are facts about the Movie, so they reach a Campaign that does
      // not score them.
      awards: [{
        body: 'oscars', category: 'Best Picture', nominee: 'A Hit', tier: 'top',
        nominated_on: '2026-07-01', won_on: '2026-07-20',
      }],
    },
    {
      imdb_id: BOMB,
      gross_td: 113_775_940,
      days_running: 62,
      daily_change: { '2026-06-05': 22_500_000 },
      weekly_gross: { '2026-W23': 22_500_000 },
      ratings: null,
      awards: [],
    },
  ],
};

describe('a Campaign scoring the box office alone', () => {
  const board = buildBoard(boxOfficeOnly, [slice]);

  it('keeps its compact table', () => {
    expect(readCompact(board, COLORS)).toMatchSnapshot();
  });

  it('keeps its detailed table', () => {
    expect(readDetailed(board, COLORS)).toMatchSnapshot();
  });

  it('keeps its sort menu', () => {
    const start = CAMPAIGN_LAYOUT.indexOf('<ul class="dropdown-menu" id="sort-menu">');
    const menu = CAMPAIGN_LAYOUT.slice(start, CAMPAIGN_LAYOUT.indexOf('</ul>', start));
    expect(menu.replace(/>\s+</g, '><')).toMatchSnapshot();
  });
});
