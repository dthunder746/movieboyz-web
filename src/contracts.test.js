import { describe, expect, it } from 'vitest';

import { buildBoard } from './campaign/board.js';
import { buildChartSeries } from './campaign/chart-series.js';
import { buildStandings, totalSeries } from './campaign/standings.js';
import { buildDraftBoard } from './draft/board.js';
import { whatifStandings } from './draft/standings.js';
import { applyToRows } from './draft/whatif-store.js';
import { buildYearStandings } from './league/standings.js';
import { buildMovieView } from './movies/movie/view.js';
import contract3 from './shared/testing/fixtures/contract-3.json';
import contract4 from './shared/testing/fixtures/contract-4.json';
import everyPart from './shared/testing/fixtures/contract-4-every-part.json';

// The fixtures are the processor's own output for one seeded store: Marcus
// holds a Hit, Chris holds a bomb, breakeven is the budget and the Bomb mode is
// `savage`. Contract 4's are copies of `shared/contract/fixtures` in
// movieboyz-platform.
const HIT = 'tt4000001';
const BOMB = 'tt0427340';
const MILLION = 1e6;

function pointsAt(line, dates) {
  return dates.map((date) => line.points.find((point) => point.x === date).y);
}

describe.each([
  ['contract 3', contract3],
  ['contract 4', contract4],
])('a box office only Campaign on %s', (_contract, campaign) => {
  it('draws each Movie from its first day, holding a figure until it moves', () => {
    const { series } = buildChartSeries(campaign, [], [HIT, BOMB]);

    expect(pointsAt(series[0], ['2026-06-04', '2026-06-05', '2026-06-07', '2026-06-08', '2026-08-06']))
      .toEqual([0, 40, 40, 70, 70]);
    expect(pointsAt(series[1], ['2026-06-04', '2026-06-05', '2026-08-05', '2026-08-06']))
      .toEqual([0, -177.5, -177.5, -86.22406]);
  });

  it('draws each User from their Slate and what bombs passed them', () => {
    const { series } = buildChartSeries(campaign, []);
    const marcus = series.find((line) => line.id === 'marcus');

    expect(pointsAt(marcus, ['2026-06-04', '2026-06-05', '2026-06-08', '2026-08-06']))
      .toEqual([0, -137.5, -107.5, -16.22406]);
  });

  it('puts the same figures on the Campaign Standings and the League card', () => {
    const marcus = { userId: 'marcus', total: -16_224_060, slateProfit: 70_000_000, bombImpact: -86_224_060, roi: 700 };

    expect(buildStandings(campaign, buildBoard(campaign, [])).rows[1]).toMatchObject(marcus);
    expect(buildYearStandings(campaign).rows[1]).toMatchObject(marcus);
  });

  it('puts each Movie’s Profit to date and ROI on the Board', () => {
    const { byId } = buildBoard(campaign, []);

    expect(byId.get(HIT)).toMatchObject({ profitTd: 70_000_000, roi: 700 });
    expect(byId.get(BOMB)).toMatchObject({ profitTd: -86_224_060 });
  });

  it('puts Profit to date on the draft Board, whose Scores add up to the published totals', () => {
    const view = buildDraftBoard(campaign);

    expect(view.rows.find((row) => row.imdbId === HIT).profitTd).toBe(70_000_000);
    // Without published totals the Standings are rebuilt from the Movies alone.
    expect(whatifStandings({ ...view, publishedTotals: {} }).map((row) => [row.userId, row.total]))
      .toEqual([['chris', 0], ['marcus', -16_224_060]]);
  });

  it('puts Profit to date on the Movie page', () => {
    const slice = { release_year: 2026, movies: [{ imdb_id: HIT, title: 'A Hit' }] };
    const { picks } = buildMovieView({ imdbId: HIT, slices: [slice], campaigns: [campaign] });

    expect(picks).toMatchObject([{ userId: 'marcus', profitTd: 70_000_000 }]);
  });
});

describe('a Campaign on contract 4 scoring every part', () => {
  it('reaches each User’s published total, Watch bonus included', () => {
    for (const user of everyPart.users) {
      expect(totalSeries(user)[everyPart.latest_profit_date]).toBe(user.total);
    }
    expect(everyPart.users.map((user) => user.total)).toContain(-126_224_060);
  });

  it('gives the League page a list of parts that adds up to each total, the same for every User', () => {
    const { rows } = buildYearStandings(everyPart);

    for (const { total, totalParts } of rows) {
      expect(totalParts.map((part) => part.key)).toEqual([
        'profit', 'metacritic', 'oscars', 'diminishing_returns', 'bomb_impact', 'watch_bonus',
      ]);
      expect(totalParts.reduce((sum, part) => sum + part.value, 0)).toBe(total);
    }
  });

  it('puts the same parts on the League page and the scorecards', () => {
    const league = buildYearStandings(everyPart).rows;
    const scorecards = buildStandings(everyPart, buildBoard(everyPart, [])).rows;
    const [chris, marcus] = league.map((row) => row.totalParts);

    expect(scorecards.map((row) => row.totalParts)).toEqual([
      chris.filter((part) => part.key !== 'diminishing_returns'),
      marcus,
    ]);
  });

  it('draws a Movie’s Score, the figure its Score column carries', () => {
    const { series: [line] } = buildChartSeries(everyPart, [], [HIT]);

    expect(line.points.at(-1).y).toBe(100);
    expect(buildBoard(everyPart, []).byId.get(HIT).scoreTd).toBe(100 * MILLION);
  });

  it('draws a Movie’s Score where the box office is switched off', () => {
    const campaign = structuredClone(everyPart);
    for (const movie of campaign.movies) delete movie.score_parts.box_office;
    const { series: [line] } = buildChartSeries(campaign, [], [HIT]);

    expect(line.points.at(-1).y).toBe(100);
  });
});

describe('what-if Standings in a Campaign scoring every part', () => {
  const FREE = {
    imdb_id: 'ttFree', title: 'Unheld', score_td: 5_000_000, profit_td: 1_000_000,
    user_id: null, pick_type: null, draft_pick: null,
  };

  function totals(board, swaps = []) {
    const usernames = new Map(board.users.map((user) => [user.userId, user.username]));
    const { rows } = applyToRows(board.rows, swaps, usernames);
    return Object.fromEntries(
      whatifStandings(board, rows).map((row) => [row.userId, [row.total, row.delta]]),
    );
  }

  it('shows every User’s published total and no change with no swaps', () => {
    const published = Object.fromEntries(everyPart.users.map((user) => [user.user_id, [user.total, 0]]));

    expect(totals(buildDraftBoard(everyPart))).toEqual(published);
    expect(published.marcus).toEqual([-126_224_060, 0]);
  });

  it('moves a swapped Movie’s whole Score, a bomb’s included', () => {
    const board = buildDraftBoard({ ...everyPart, movies: [...everyPart.movies, FREE] });
    const marcusAfterReplacing = (slotImdbId) => (
      totals(board, [{ slotImdbId, replacementImdbId: 'ttFree' }]).marcus
    );

    expect(marcusAfterReplacing(HIT)).toEqual([-221_224_060, -95_000_000]);
    expect(marcusAfterReplacing(BOMB)).toEqual([115_000_000, 241_224_060]);
  });

  it('comes from Score where the box office is switched off', () => {
    const movies = [...everyPart.movies, FREE].map((movie) => ({ ...movie, profit_td: null }));

    expect(totals(buildDraftBoard({ ...everyPart, movies }), [
      { slotImdbId: HIT, replacementImdbId: 'ttFree' },
    ]).marcus).toEqual([-221_224_060, -95_000_000]);
  });

  it('keeps the published total where a held Movie has no Score to rebuild it from', () => {
    const movies = everyPart.movies.map((movie) => (
      movie.imdb_id === HIT ? { ...movie, score_td: null } : movie
    ));

    expect(totals(buildDraftBoard({ ...everyPart, movies })).marcus).toEqual([-126_224_060, 0]);
  });
});
