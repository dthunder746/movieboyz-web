import { describe, expect, it } from 'vitest';

import { CAMPAIGN_CONTRACTS } from '../shared/testing/contracts.js';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

import { buildProfitSeries } from './profit-series.js';

const MILLION = 1e6;

// Marcus is scored from the first day, Connie only from the second, so the
// padding of a shorter series is visible. Marcus's Slate holds one Pick with a
// gappy Profit series and one that has not released.
function campaign() {
  return {
    latest_profit_date: '2026-03-04',
    roster: [
      { user_id: 'marcus', username: 'Marcus' },
      { user_id: 'connie', username: 'Connie' },
    ],
    users: [
      {
        user_id: 'marcus',
        profit: { '2026-03-01': 0, '2026-03-02': 2 * MILLION, '2026-03-03': 2 * MILLION, '2026-03-04': 5 * MILLION },
        bomb_impact: { '2026-03-01': 0, '2026-03-02': 0, '2026-03-03': 0, '2026-03-04': -MILLION },
        total: 4 * MILLION,
      },
      {
        user_id: 'connie',
        profit: { '2026-03-02': MILLION, '2026-03-03': MILLION, '2026-03-04': MILLION },
        bomb_impact: { '2026-03-02': 0, '2026-03-03': 0, '2026-03-04': 0 },
        total: MILLION,
      },
    ],
    movies: [
      {
        imdb_id: 'tt1',
        title: 'The Gappy One',
        user_id: 'marcus',
        pick_type: 'hit',
        release_date: '2026-03-02',
        profit: { '2026-03-02': 2 * MILLION, '2026-03-04': 5 * MILLION },
      },
      {
        imdb_id: 'tt2',
        title: 'Not Out Yet',
        user_id: 'marcus',
        pick_type: 'seasonal',
        release_date: '2026-04-01',
        profit: {},
      },
      {
        imdb_id: 'tt3',
        title: "Connie's Pick",
        user_id: 'connie',
        pick_type: 'hit',
        release_date: '2026-03-02',
        profit: { '2026-03-02': MILLION, '2026-03-03': MILLION, '2026-03-04': MILLION },
      },
    ],
  };
}

function seriesFor(result, label) {
  return result.series.find((entry) => entry.label === label);
}

describe.each(CAMPAIGN_CONTRACTS)('buildProfitSeries with no User selected on $contract', ({ publish }) => {
  it('plots every User as a total line', () => {
    const result = buildProfitSeries(publish(campaign()), []);
    expect(result.mode).toBe('users');
    expect(result.series.map((entry) => entry.label)).toEqual(['Marcus', 'Connie']);
  });

  it('plots the total in millions, Slate Profit plus Bomb Impact', () => {
    const result = buildProfitSeries(publish(campaign()), []);
    expect(seriesFor(result, 'Marcus').points.map((point) => point.y)).toEqual([0, 2, 2, 4]);
  });

  it('spans every date, leaving a null where a User has no figure yet', () => {
    const result = buildProfitSeries(publish(campaign()), []);
    expect(result.dates).toEqual(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04']);
    expect(seriesFor(result, 'Connie').points.map((point) => point.y)).toEqual([null, 1, 1, 1]);
  });

  it('marks the date each Pick released against the User who holds it', () => {
    const result = buildProfitSeries(publish(campaign()), []);
    // Index 1 is 2026-03-02. The unreleased Pick contributes no marker.
    expect(seriesFor(result, 'Marcus').releaseMarkers).toEqual({ 1: 'The Gappy One' });
    expect(seriesFor(result, 'Connie').releaseMarkers).toEqual({ 1: "Connie's Pick" });
  });
});

describe.each(CAMPAIGN_CONTRACTS)('buildProfitSeries with one User selected on $contract', ({ publish }) => {
  it('plots that User\'s Slate a Pick at a time', () => {
    const result = buildProfitSeries(publish(campaign()), ['marcus']);
    expect(result.mode).toBe('slate');
    expect(result.series.map((entry) => entry.label)).toEqual(['The Gappy One']);
  });

  it('carries the last published Profit forward across a gap', () => {
    const result = buildProfitSeries(publish(campaign()), ['marcus']);
    // Null before release, then 2m held through the missing 03-03, then 5m.
    expect(seriesFor(result, 'The Gappy One').points.map((point) => point.y)).toEqual([null, 2, 2, 5]);
  });

  it('drops a Pick with no published Profit rather than drawing an empty line', () => {
    const result = buildProfitSeries(publish(campaign()), ['marcus']);
    expect(seriesFor(result, 'Not Out Yet')).toBeUndefined();
  });

  it('puts no release markers on Slate lines', () => {
    const result = buildProfitSeries(publish(campaign()), ['marcus']);
    expect(seriesFor(result, 'The Gappy One').releaseMarkers).toEqual({});
  });
});

describe.each(CAMPAIGN_CONTRACTS)('buildProfitSeries with several Users selected on $contract', ({ publish }) => {
  it('plots total lines for exactly those Users', () => {
    const result = buildProfitSeries(publish(campaign()), ['connie', 'marcus']);
    expect(result.mode).toBe('users');
    expect(result.series.map((entry) => entry.label)).toEqual(['Marcus', 'Connie']);
  });

  it('ignores a selected User who is not in the Campaign', () => {
    const result = buildProfitSeries(publish(campaign()), ['connie', 'nobody']);
    expect(result.series.map((entry) => entry.label)).toEqual(['Connie']);
  });

  it('stays on the Slate view when the one selected User is unrecognised', () => {
    // Rather than falling back to plotting everybody, which would read as a
    // deselection the viewer did not make.
    const result = buildProfitSeries(publish(campaign()), ['nobody']);
    expect(result.mode).toBe('slate');
    expect(result.series).toEqual([]);
  });
});

// Selecting rows in the table plots exactly those Movies, whoever holds them.
// It is the only mode that can put two Users' Picks on the same chart, so it
// takes priority over the User selection rather than intersecting with it.
describe.each(CAMPAIGN_CONTRACTS)('buildProfitSeries with Movies selected on $contract', ({ publish }) => {
  it('plots exactly the Movies selected', () => {
    const result = buildProfitSeries(publish(campaign()), [], ['tt3', 'tt1']);
    expect(result.mode).toBe('movies');
    expect(result.series.map((entry) => entry.label)).toEqual(["Connie's Pick", 'The Gappy One']);
  });

  it('keeps the order they were selected in, so the colours hold still', () => {
    const result = buildProfitSeries(publish(campaign()), [], ['tt1', 'tt3']);
    expect(result.series.map((entry) => entry.id)).toEqual(['tt1', 'tt3']);
  });

  it('overrides a User selection rather than narrowing it', () => {
    const result = buildProfitSeries(publish(campaign()), ['marcus'], ['tt3']);
    expect(result.mode).toBe('movies');
    expect(result.series.map((entry) => entry.label)).toEqual(["Connie's Pick"]);
  });

  it('carries the last published Profit forward across a gap', () => {
    const result = buildProfitSeries(publish(campaign()), [], ['tt1']);
    expect(seriesFor(result, 'The Gappy One').points.map((point) => point.y)).toEqual([null, 2, 2, 5]);
  });

  it('drops a selected Pick with no published Profit', () => {
    const result = buildProfitSeries(publish(campaign()), [], ['tt1', 'tt2']);
    expect(result.series.map((entry) => entry.id)).toEqual(['tt1']);
  });

  it('ignores a selected id the Board does not carry', () => {
    const result = buildProfitSeries(publish(campaign()), [], ['tt1', 'tt404']);
    expect(result.series.map((entry) => entry.id)).toEqual(['tt1']);
  });

  it('puts no release markers on Movie lines', () => {
    const result = buildProfitSeries(publish(campaign()), [], ['tt1']);
    expect(seriesFor(result, 'The Gappy One').releaseMarkers).toEqual({});
  });

  it('falls back to the User modes when nothing is selected', () => {
    expect(buildProfitSeries(publish(campaign()), [], []).mode).toBe('users');
    expect(buildProfitSeries(publish(campaign()), ['marcus'], []).mode).toBe('slate');
  });

  it('stays on the Movie view when every selected id is unrecognised', () => {
    // The alternative would silently switch back to plotting Users, which reads
    // as a deselection the viewer did not make.
    const result = buildProfitSeries(publish(campaign()), [], ['tt404']);
    expect(result.mode).toBe('movies');
    expect(result.series).toEqual([]);
  });
});

describe.each(CAMPAIGN_CONTRACTS)('buildProfitSeries before any User is scored on $contract', ({ publish }) => {
  it('keeps every day on the axis, holding a figure through the days nothing moved', () => {
    const early = campaign();
    early.movies[0].profit = {
      '2026-02-26': 0, '2026-02-27': 0, '2026-02-28': 0, '2026-03-02': 2 * MILLION,
    };
    const result = buildProfitSeries(publish(early), [], ['tt1']);

    expect(result.dates).toEqual([
      '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04',
    ]);
    expect(result.series[0].points.map((point) => point.y)).toEqual([0, 0, 0, 0, 2, 2, 2]);
  });
});

describe.each(CAMPAIGN_CONTRACTS)('buildProfitSeries trim on $contract', ({ publish }) => {
  it('opens the view a day before the first figure that is not zero', () => {
    // Marcus sits at zero on 03-01, so the opening view starts at 03-01 rather
    // than showing a flat lead-in.
    expect(buildProfitSeries(publish(campaign()), []).trim.initialMin).toBe('2026-03-01');
  });

  it('bounds panning a day either side of the plotted range', () => {
    const { trim } = buildProfitSeries(publish(campaign()), []);
    expect(trim.limitMin).toBe('2026-02-28');
    expect(trim.limitMax).toBe('2026-03-04');
  });

  it('leaves the trim unset when there is nothing to plot', () => {
    const empty = { ...publish(campaign()), users: [], movies: [] };
    const { trim, dates } = buildProfitSeries(empty, []);
    expect(dates).toEqual([]);
    expect(trim).toEqual({ initialMin: null, limitMin: null, limitMax: null });
  });
});

describe('buildProfitSeries in a Campaign scoring more than the box office', () => {
  const [bomb, hit] = everyPart.movies;
  const lineOf = (movie, rules = {}) => {
    const scored = {
      ...everyPart, ruleset: { ...everyPart.ruleset, ...rules }, movies: [bomb, { ...hit, ...movie }],
    };
    return buildProfitSeries(scored, ['marcus']).series[0]?.points ?? null;
  };
  const at = (points, date) => points.find((point) => point.x === date).y;

  it("draws each Movie's Score, ending on its published Score", () => {
    const { series } = buildProfitSeries(everyPart, [], [bomb.imdb_id, hit.imdb_id]);
    expect(series.map((line) => line.points.at(-1))).toEqual([
      { x: '2026-08-06', y: -236.22406 },
      { x: '2026-08-06', y: 100 },
    ]);
  });

  it('starts at the first day of Score and holds it between changes', () => {
    const points = lineOf();
    expect(at(points, '2026-06-04')).toBe(0);
    expect(at(points, '2026-06-05')).toBe(71);
    expect(at(points, '2026-06-07')).toBe(71);
    expect(at(points, '2026-06-08')).toBe(74);
  });

  it('shows the lost Breakeven of a Movie that took nothing from its release', () => {
    const points = lineOf({ score: { '2026-06-04': 0 }, score_td: -10 * MILLION });
    expect(at(points, '2026-06-04')).toBe(0);
    expect(at(points, '2026-06-05')).toBe(-10);
    expect(points.at(-1).y).toBe(-10);
  });

  it('stops at the latest date', () => {
    const points = lineOf({ score: { ...hit.score, '2026-09-01': 500 * MILLION } });
    expect(points.at(-1)).toEqual({ x: '2026-08-06', y: 100 });
  });

  it('draws no line for a Movie with no Score yet', () => {
    expect(lineOf({ score: { '2026-06-04': 0 }, score_td: null })).toBeNull();
  });

  it('draws Score with the box office off', () => {
    const points = lineOf(
      { score: { '2026-06-05': 100 * MILLION }, score_td: 100 * MILLION, profit_td: null },
      { box_office: { on: false } },
    );
    expect(points.at(-1).y).toBe(100);
  });
});
