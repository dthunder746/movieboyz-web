import { describe, expect, it } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

import { buildBoard } from './board.js';
import { CAMPAIGN_LAYOUT } from './layout.js';
import { sortMenuMarkup, sortsFor } from './sort-menu.js';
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

  it('makes its Ratings columns wide enough for a full score', () => {
    const [hit, bomb] = slice.movies;
    const acclaimed = { ...slice, movies: [{ ...hit, ratings: { rt_critic: { score: 100 } } }, bomb] };
    const ratings = readDetailed(buildBoard(boxOfficeOnly, [acclaimed]), COLORS).columns[2];
    const column = ratings.columns.find((candidate) => candidate.title === 'RT Tomatometer');
    expect(column.minWidth).toBeGreaterThanOrEqual('100%'.length * 7 + 28);
  });

  it('makes its Financials columns wide enough for a very large ROI', () => {
    const cheap = {
      ...boxOfficeOnly,
      movies: boxOfficeOnly.movies.map((movie) => ({ ...movie, breakeven: 5_000 })),
    };
    const [, , , financials] = readDetailed(buildBoard(cheap, [slice]), COLORS).columns;
    const roi = financials.columns.find((column) => column.title === 'ROI');
    const widest = Math.max(...roi.cells.map((cell) => cell.replace(/<[^>]*>/g, '').length));
    expect(roi.minWidth).toBeGreaterThanOrEqual(widest * 7 + 28);
    expect(roi.minWidth).toBeGreaterThan(80);
  });

  it('gives a rating with no vote count no tooltip', () => {
    const ratings = readDetailed(board, COLORS).columns[2];
    const metacritic = ratings.columns.find((column) => column.title === 'Metacritic');
    expect(metacritic.tooltips).toContain('');
    expect(metacritic.tooltips).not.toContain(false);
  });

  it('keeps its sort menu', () => {
    const start = CAMPAIGN_LAYOUT.indexOf('<ul class="dropdown-menu" id="sort-menu">');
    const menu = CAMPAIGN_LAYOUT.slice(start, CAMPAIGN_LAYOUT.indexOf('</ul>', start));
    expect(menu.replace(/>\s+</g, '><')).toMatchSnapshot();
  });
});

describe('a Campaign scoring more than the box office', () => {
  const board = buildBoard(everyPart, [slice]);
  const withRules = (rules, campaign = everyPart) => ({
    ...campaign, ruleset: { ...campaign.ruleset, ...rules },
  });
  const groupsOf = (given) => readDetailed(given, COLORS).columns.slice(2);
  const titles = (columns) => columns.map((column) => column.title);
  const shown = (group) => titles(group.columns.filter((column) => column.visible !== false));
  const cellsOf = (columns, title) => columns.find((column) => column.title === title).cells;

  it('has Score in the compact table in place of Profit, B/E and ROI', () => {
    const { columns } = readCompact(board, COLORS);
    expect(titles(columns.filter((column) => column.visible !== false)))
      .toEqual(['Movie', 'Released', 'Score', 'Score Week #32', 'Score Week #30', 'Score Week #27',
        'Score Week #24', 'Score Week #23']);

    const [bomb, hit] = cellsOf(columns, 'Score');
    expect(bomb).toContain('<span class="text-neg">-236.2m</span></button>');
    expect(hit).toContain('<span class="text-pos">100.0m</span></button>');
    expect(hit).toContain('Diminishing returns');
  });

  it('groups the detailed table as Score, Financials, Ratings, then the weeks', () => {
    expect(titles(groupsOf(board))).toEqual(['Score', 'Financials', 'Ratings', 'Weekly Score']);
  });

  it('collapses each group to its leading column', () => {
    const [score, financials, ratings] = groupsOf(board);
    expect(shown(score)).toEqual(['Score']);
    expect(shown(financials)).toEqual(['Gross TD']);
    expect(shown(ratings)).toEqual(['Metacritic']);
  });

  it('expands each group to all it holds', () => {
    const [score, financials, ratings] = groupsOf(board);
    expect(titles(score.columns))
      .toEqual(['Score', 'Profit', 'Metacritic', 'Oscars', 'Diminishing']);
    expect(titles(financials.columns)).toEqual(['Gross TD', 'B/E', 'ROI']);
    expect(titles(ratings.columns)).toHaveLength(6);
  });

  it('gives each part its own points, and Score no breakdown beside them', () => {
    const [{ columns }] = groupsOf(board);
    expect(cellsOf(columns, 'Metacritic')[1]).toBe('<span class="text-pos">100.0m</span>');
    expect(cellsOf(columns, 'Oscars')[0]).toContain('—');
    expect(cellsOf(columns, 'Diminishing')[1]).toBe('<span class="text-neg">-330.0m</span>');
    expect(cellsOf(columns, 'Score')[1]).toBe('<span class="text-pos">100.0m</span>');
  });

  it('has no Oscars column until a Movie in the Campaign is nominated', () => {
    const before = buildBoard({ ...everyPart, latest_date: '2026-06-30' }, [slice]);
    expect(titles(groupsOf(before)[0].columns)).not.toContain('Oscars');
  });

  it('collapses Ratings to Letterboxd where no Rating is scored', () => {
    const oscarsOnly = buildBoard(withRules({ metacritic: { on: false } }), [slice]);
    expect(shown(groupsOf(oscarsOnly)[2])).toEqual(['Letterboxd']);
  });

  it('shows every Rating that is scored', () => {
    const both = buildBoard(withRules({ rotten_tomatoes: { on: true, baseline: 60 } }), [slice]);
    expect(shown(groupsOf(both)[2])).toEqual(['RT Tomatometer', 'Metacritic']);
  });

  it('has no Profit, B/E or ROI with the box office off', () => {
    const noBoxOffice = buildBoard(withRules({ box_office: { on: false } }), [slice]);
    const [score, financials] = groupsOf(noBoxOffice);
    expect(titles(score.columns)).not.toContain('Profit');
    expect(titles(financials.columns)).toEqual(['Gross TD']);
  });

  it('heads a rated part with its symbol, and names every part on hover', () => {
    const [{ columns }] = groupsOf(board);
    const column = (title) => columns.find((candidate) => candidate.title === title);
    expect(column('Metacritic').header).toContain('metacritic.svg');
    expect(column('Metacritic').headerTooltip).toBe('Metacritic points');
    expect(column('Diminishing').headerTooltip).toBe('Diminishing returns');
  });

  it('makes each grouped column wide enough for its widest figure', () => {
    // The stub measures 7px a character, and a cell adds 28px around its text.
    const text = (cell) => cell.replace(/<[^>]*>/g, '');
    const longRoi = buildBoard({
      ...everyPart,
      movies: everyPart.movies.map((movie) => (
        movie.imdb_id === HIT ? { ...movie, breakeven: 50_000 } : movie
      )),
    }, [slice]);
    for (const group of groupsOf(longRoi).slice(0, 3)) {
      for (const column of group.columns) {
        const widest = Math.max(...column.cells.map((cell) => text(cell).length));
        expect(column.minWidth).toBeGreaterThanOrEqual(widest * 7 + 28);
      }
    }
  });

  it('counts its weeks and days in Score, which add up to the Score', () => {
    const weeks = groupsOf(board)[3].columns.map((week) => week.columns[0].columns);
    const [total] = weeks.at(-1);
    expect(total.cells).toEqual([
      '<span class="text-neg">-327.5m</span>', '<span class="text-pos">71.0m</span>',
    ]);
    const opening = weeks.at(-1).find((column) => column.field === 'daily_2026-06-05');
    expect(opening.cells[0]).toBe('<span class="text-neg">-327.5m</span>');
    for (const row of board.rows) {
      const sum = (series) => Object.values(series).reduce((a, b) => a + b, 0);
      expect(sum(row.weeklyScore)).toBe(row.scoreTd);
      expect(sum(row.dailyScore)).toBe(row.scoreTd);
    }
  });

  it('gives the Campaign’s own breakeven multiplier', () => {
    const tooltip = (given) => groupsOf(given)[1].columns.find((c) => c.title === 'B/E').headerTooltip;
    expect(tooltip(board)).toBe('Breakeven (1 × production budget)');
    expect(tooltip(buildBoard(withRules({ breakeven_multiplier: 2.5 }), [slice])))
      .toBe('Breakeven (2.5 × production budget)');
  });

  it('puts the Oscar marker on the name in both tables, with the trophy outside the link', () => {
    for (const { columns } of [readCompact(board, COLORS), readDetailed(board, COLORS)]) {
      const [bomb, hit] = columns[0].cells;
      expect(bomb).not.toContain('oscar');
      expect(hit).toContain('<span class="movie-title-text oscar-won">A Hit</span></a><button');
    }
  });

  it('gives the trophy no title tooltip of its own', () => {
    const { tooltips } = readCompact(board, COLORS, { target: { closest: () => ({}) } }).columns[0];
    expect(tooltips).toEqual(['', '']);
  });

  it('dashes a Movie that has not opened', () => {
    const unopened = {
      ...everyPart,
      movies: everyPart.movies.map((movie) => ({ ...movie, score_td: null, profit_td: null })),
    };
    const { columns } = readCompact(buildBoard(unopened, [slice]), COLORS);
    expect(cellsOf(columns, 'Score')).toEqual(Array(2).fill('<span class="text-neu">—</span>'));
  });

  it('sorts on Score and Metacritic in place of Profit, ROI and Letterboxd', () => {
    const sorts = sortsFor(board);
    expect(sorts.map((sort) => sort.key)).toEqual(['release', 'score', 'week', 'metacritic']);
    expect(sortMenuMarkup(sorts)).toContain('data-sort="metacritic_desc">Metacritic &darr; (highest)');
  });

  it('has a column in both tables for every sort on the menu', () => {
    const fields = (columns) => columns.flatMap((c) => (c.columns ? fields(c.columns) : [c.field]));
    for (const { columns } of [readCompact(board), readDetailed(board)]) {
      const wanted = sortsFor(board).map((sort) => sort.column).filter(Boolean);
      expect(fields(columns)).toEqual(expect.arrayContaining(wanted));
    }
  });
});
