import { describe, expect, it } from 'vitest';

import { buildBoard } from './campaign/board.js';
import { buildProfitSeries } from './campaign/profit-series.js';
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
    const { series } = buildProfitSeries(campaign, [], [HIT, BOMB]);

    expect(pointsAt(series[0], ['2026-06-04', '2026-06-05', '2026-06-07', '2026-06-08', '2026-08-06']))
      .toEqual([0, 40, 40, 70, 70]);
    expect(pointsAt(series[1], ['2026-06-04', '2026-06-05', '2026-08-05', '2026-08-06']))
      .toEqual([0, -177.5, -177.5, -86.22406]);
  });

  it('draws each User from their Slate and what bombs passed them', () => {
    const { series } = buildProfitSeries(campaign, []);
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

  it('puts Profit to date on the draft Board, whose Standings match the published totals', () => {
    const view = buildDraftBoard(campaign);

    expect(view.rows.find((row) => row.imdbId === HIT).profitTd).toBe(70_000_000);
    expect(whatifStandings(view).map((row) => [row.userId, row.total, row.delta]))
      .toEqual([['chris', 0, 0], ['marcus', -16_224_060, 0]]);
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

  it('draws a Movie’s box office part, the figure its Profit column carries', () => {
    const { series: [line] } = buildProfitSeries(everyPart, [], [HIT]);

    expect(line.points.at(-1).y).toBe(70);
    expect(buildBoard(everyPart, []).byId.get(HIT).profitTd).toBe(70 * MILLION);
  });

  it('draws a Movie’s Score where the box office is switched off', () => {
    const campaign = structuredClone(everyPart);
    for (const movie of campaign.movies) delete movie.score_parts.box_office;
    const { series: [line] } = buildProfitSeries(campaign, [], [HIT]);

    expect(line.points.at(-1).y).toBe(100);
  });
});

describe('what-if Standings on contract 4 with the Watch bonus off', () => {
  function withoutWatchBonus() {
    const campaign = structuredClone(everyPart);
    campaign.ruleset.watch_bonus.on = false;
    for (const user of campaign.users) {
      user.total -= user.watch_bonus[campaign.latest_profit_date];
      delete user.watch_bonus;
    }
    return campaign;
  }

  function totals(view) {
    return whatifStandings(view).map((row) => [row.userId, row.total, row.delta]);
  }

  it('shows no change with no swaps', () => {
    expect(totals(buildDraftBoard(withoutWatchBonus())))
      .toEqual([['chris', 0, 0], ['marcus', -136_224_060, 0]]);
  });

  it('moves a swapped Movie’s whole Score, a bomb’s included', () => {
    const campaign = withoutWatchBonus();
    campaign.movies.push({
      imdb_id: 'ttFree', title: 'Unheld', score_td: 5_000_000, profit_td: 1_000_000,
      user_id: null, pick_type: null, draft_pick: null,
    });
    const view = buildDraftBoard(campaign);
    const usernames = new Map(view.users.map((user) => [user.userId, user.username]));
    const marcusAfterReplacing = (slotImdbId) => {
      const { rows } = applyToRows(
        view.rows, [{ slotImdbId, replacementImdbId: 'ttFree' }], usernames,
      );
      return whatifStandings({ ...view, rows }).find((row) => row.userId === 'marcus').total;
    };

    expect(marcusAfterReplacing(HIT)).toBe(-231_224_060);
    expect(marcusAfterReplacing(BOMB)).toBe(105_000_000);
  });

  it('comes from Score where the box office is switched off', () => {
    const campaign = withoutWatchBonus();
    for (const movie of campaign.movies) movie.profit_td = null;

    expect(totals(buildDraftBoard(campaign)))
      .toEqual([['chris', 0, 0], ['marcus', -136_224_060, 0]]);
  });

  it('adds nothing for a Movie whose Score is null', () => {
    const campaign = withoutWatchBonus();
    campaign.movies.find((movie) => movie.imdb_id === HIT).score_td = null;

    expect(whatifStandings(buildDraftBoard(campaign)).find((row) => row.userId === 'marcus').total)
      .toBe(-236_224_060);
  });
});
