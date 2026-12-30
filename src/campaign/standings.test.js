import { describe, expect, it } from 'vitest';

import { CAMPAIGN_CONTRACTS } from '../shared/testing/contracts.js';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

import { buildBoard } from './board.js';
import { buildStandings, totalSeries } from './standings.js';

// A Campaign artifact trimmed to the fields the Standings read. Two Users, one
// of whom holds the bomb, plus a rostered User with an empty Slate.
//
// Gross and ratings are deliberately absent here: ADR 0008 moved them to the
// Movie slice, so the Standings reach them through the Board join rather than
// off this file. A fixture carrying them would keep passing against a shape
// that no longer ships.
function campaign(overrides = {}) {
  return {
    latest_date: '2026-03-03',
    latest_profit_date: '2026-03-03',
    roster: [
      { user_id: 'marcus', username: 'Marcus' },
      { user_id: 'connie', username: 'Connie' },
      { user_id: 'chris', username: 'Chris' },
    ],
    users: [
      {
        user_id: 'marcus',
        profit: { '2026-03-01': 100, '2026-03-02': 300, '2026-03-03': 400 },
        bomb_impact: { '2026-03-01': -10, '2026-03-02': -20, '2026-03-03': -25 },
        total: 375,
        slate_roi: 10,
      },
      {
        user_id: 'connie',
        profit: { '2026-03-01': 50, '2026-03-02': 60, '2026-03-03': 900 },
        bomb_impact: { '2026-03-01': 0, '2026-03-02': 0, '2026-03-03': 0 },
        total: 900,
        slate_roi: 45,
      },
      {
        user_id: 'chris',
        profit: { '2026-03-01': 0, '2026-03-02': 0, '2026-03-03': 0 },
        bomb_impact: { '2026-03-01': -10, '2026-03-02': -20, '2026-03-03': -25 },
        total: -25,
        slate_roi: null,
      },
    ],
    movies: [
      {
        imdb_id: 'tt1',
        title: 'Released Early',
        user_id: 'marcus',
        pick_type: 'hit',
        season: 'WINTER',
        release_date: '2026-03-01',
        breakeven: 1000,
        profit_td: 400,
        profit: {},
      },
      {
        imdb_id: 'tt2',
        title: 'Still To Come',
        user_id: 'marcus',
        pick_type: 'seasonal',
        season: 'WINTER',
        release_date: '2026-03-13',
        breakeven: 3000,
        profit_td: null,
        profit: {},
      },
      {
        imdb_id: 'tt3',
        title: 'The Bomb',
        user_id: 'connie',
        pick_type: 'bomb',
        season: 'WINTER',
        release_date: '2026-03-02',
        breakeven: 500,
        profit_td: -100,
        profit: {},
      },
      {
        imdb_id: 'tt4',
        title: 'Released Late',
        user_id: 'connie',
        pick_type: 'hit',
        season: 'WINTER',
        release_date: '2026-03-03',
        breakeven: 2000,
        profit_td: 900,
        profit: {},
      },
    ],
    ...overrides,
  };
}

// The Movie slice for the same year: gross, ratings and days running, which is
// everything the Standings need that the Campaign artifact no longer carries.
// Only the released Picks appear, because an unreleased one has no measurements.
function slice(overrides = {}) {
  return {
    release_year: 2026,
    latest_date: '2026-03-03',
    movies: [
      {
        imdb_id: 'tt1',
        gross_td: 1400,
        days_running: 3,
        ratings: { letterboxd: { score: 80, votes: 12 } },
      },
      {
        imdb_id: 'tt3',
        gross_td: 400,
        days_running: 2,
        ratings: { letterboxd: { score: 40, votes: 8 } },
      },
      {
        imdb_id: 'tt4',
        gross_td: 2900,
        days_running: 1,
        ratings: { letterboxd: { score: 60, votes: 5 } },
      },
    ],
    ...overrides,
  };
}

// The Standings read scored figures off the Campaign artifact and measurements
// off the Board, so every case here goes through the same join the page does.
function standings(artifact, slices = [slice()]) {
  return buildStandings(artifact, buildBoard(artifact, slices));
}

function rowFor(result, userId) {
  return result.rows.find((row) => row.userId === userId);
}

describe.each(CAMPAIGN_CONTRACTS)('totalSeries on $contract', ({ publish }) => {
  // The artifact publishes `total` as a single scalar, so the per-day total the
  // chart plots has to come from the two series it does publish. This is a join
  // of published figures, not a re-scoring: the site still computes no Standings.
  it('sums Slate Profit and Bomb Impact per day', () => {
    const [marcus] = publish(campaign()).users;
    expect(totalSeries(marcus)).toEqual({
      '2026-03-01': 90,
      '2026-03-02': 280,
      '2026-03-03': 375,
    });
  });

  it('agrees with the published total at the latest profit date', () => {
    const artifact = publish(campaign());
    for (const user of artifact.users) {
      expect(totalSeries(user)[artifact.latest_profit_date]).toBe(user.total);
    }
  });

  it('treats a day missing from Bomb Impact as no impact', () => {
    const { users: [user] } = publish({ users: [{ profit: { '2026-03-01': 100 }, bomb_impact: {} }] });
    expect(totalSeries(user)).toEqual({
      '2026-03-01': 100,
    });
  });
});

describe.each(CAMPAIGN_CONTRACTS)('buildStandings on $contract', ({ publish }) => {
  it('ranks Users by total, highest first', () => {
    const { rows } = standings(publish(campaign()));
    expect(rows.map((row) => row.userId)).toEqual(['connie', 'marcus', 'chris']);
    expect(rows.map((row) => row.rank)).toEqual([1, 2, 3]);
  });

  it('carries the published total rather than recomputing it', () => {
    expect(rowFor(standings(publish(campaign())), 'marcus').total).toBe(375);
  });

  it('reads Slate Profit and Bomb Impact at the latest profit date', () => {
    const row = rowFor(standings(publish(campaign())), 'marcus');
    expect(row.slateProfit).toBe(400);
    expect(row.bombImpact).toBe(-25);
  });

  it('denormalizes the username from the roster', () => {
    expect(rowFor(standings(publish(campaign())), 'connie').username).toBe('Connie');
  });

  it('keeps a rostered User with an empty Slate', () => {
    const row = rowFor(standings(publish(campaign())), 'chris');
    expect(row.username).toBe('Chris');
    expect(row.released).toEqual([]);
    expect(row.nextPick).toBeNull();
  });

  it('lists released Picks oldest first, excluding the unreleased', () => {
    const row = rowFor(standings(publish(campaign())), 'connie');
    expect(row.released.map((pick) => pick.title)).toEqual(['The Bomb', 'Released Late']);
  });

  it('carries the display fields each released Pick renders', () => {
    const [pick] = rowFor(standings(publish(campaign())), 'marcus').released;
    expect(pick).toMatchObject({
      imdbId: 'tt1',
      title: 'Released Early',
      pickType: 'hit',
      season: 'WINTER',
      releaseDate: '2026-03-01',
      breakeven: 1000,
      grossTd: 1400,
      profitTd: 400,
    });
  });

  // The defect this replaces: gross_td was read off the Campaign artifact,
  // where ADR 0008 no longer puts it, so it was undefined against real output.
  it('takes gross to date off the Movie slice, not the Campaign artifact', () => {
    const artifact = publish(campaign());
    // A Campaign artifact that wrongly still carried the field must not be
    // where the figure comes from.
    artifact.movies[0].gross_td = 99;
    expect(rowFor(standings(artifact), 'marcus').released[0].grossTd).toBe(1400);
  });

  it('leaves gross to date null while the slice has not landed', () => {
    expect(rowFor(standings(publish(campaign()), []), 'marcus').released[0].grossTd).toBeNull();
  });

  it('carries the published Season rather than deriving one from the date', () => {
    const artifact = publish(campaign());
    // A Campaign whose boundaries put early March in SUMMER must render SUMMER,
    // whatever the month alone would suggest.
    artifact.movies[0].season = 'SUMMER';
    expect(rowFor(standings(artifact), 'marcus').released[0].season).toBe('SUMMER');
  });

  it('leaves the Season null when the artifact publishes none', () => {
    const artifact = publish(campaign());
    delete artifact.movies[0].season;
    expect(rowFor(standings(artifact), 'marcus').released[0].season).toBeNull();
  });

  it('names the next unreleased Pick and the days until it', () => {
    const row = rowFor(standings(publish(campaign())), 'marcus');
    expect(row.nextPick.title).toBe('Still To Come');
    expect(row.nextPick.daysUntil).toBe(10);
  });

  it('has no next Pick once every Pick has released', () => {
    expect(rowFor(standings(publish(campaign())), 'connie').nextPick).toBeNull();
  });

  // ROI is read, not worked out (#55). The rule behind it, the bomb exclusion
  // included, is `processor.scoring.slate_roi` and is covered there. What is
  // left here is that the site renders the artifact's figure and invents
  // nothing when there is none.
  it('reads the Slate ROI the artifact publishes', () => {
    expect(rowFor(standings(publish(campaign())), 'connie').roi).toBe(45);
  });

  it('does not re-derive the ROI from the Breakevens on the Board', () => {
    const artifact = publish(campaign());
    // Marcus stands at 10%, which the fixture publishes. Halving both his
    // Breakevens would double a figure worked out here and leaves a published
    // one alone.
    artifact.movies[0].breakeven = 500;
    artifact.movies[1].breakeven = 1500;
    expect(rowFor(standings(artifact), 'marcus').roi).toBe(10);
  });

  it('has no ROI where the artifact publishes none', () => {
    expect(rowFor(standings(publish(campaign())), 'chris').roi).toBeNull();
  });

  // An artifact written before #55 carries no such field at all. The Board
  // already renders against a missing Movie slice, and a missing scalar is the
  // milder version of the same case.
  it('has no ROI where the artifact is older than the field', () => {
    const artifact = publish(campaign());
    delete artifact.users[1].slate_roi;
    expect(rowFor(standings(artifact), 'connie').roi).toBeNull();
  });

  // The scorecard's "Avg. Rating" cell. Letterboxd only, averaged across the
  // Picks that have actually opened: an unreleased Pick carries no audience yet,
  // and letting one in would drag the figure toward whatever pre-release noise
  // the ratings source happened to publish.
  describe('average Letterboxd', () => {
    it('averages the score across a Slate’s released Picks', () => {
      // Connie holds the bomb at 40 and Released Late at 60.
      expect(rowFor(standings(publish(campaign())), 'connie').avgLetterboxd).toBeCloseTo(50);
    });

    it('counts a Pick as released by its measurements, not by its date', () => {
      // Days running is what says a Movie has opened and been measured. A Pick
      // whose slice row has none has nothing to average in yet.
      const withoutRun = slice({
        movies: slice().movies.map((movie) => (
          movie.imdb_id === 'tt3' ? { ...movie, days_running: null } : movie
        )),
      });
      expect(rowFor(standings(publish(campaign()), [withoutRun]), 'connie').avgLetterboxd).toBeCloseTo(60);
    });

    it('skips a released Pick with no Letterboxd score rather than scoring it zero', () => {
      const unrated = slice({
        movies: slice().movies.map((movie) => (
          movie.imdb_id === 'tt3' ? { ...movie, ratings: null } : movie
        )),
      });
      expect(rowFor(standings(publish(campaign()), [unrated]), 'connie').avgLetterboxd).toBeCloseTo(60);
    });

    it('has no average when nothing on the Slate has been rated', () => {
      expect(rowFor(standings(publish(campaign())), 'chris').avgLetterboxd).toBeNull();
      expect(rowFor(standings(publish(campaign()), []), 'marcus').avgLetterboxd).toBeNull();
    });
  });

  it('counts released Picks against the whole Slate', () => {
    const row = rowFor(standings(publish(campaign())), 'marcus');
    expect(row.releasedCount).toBe(1);
    expect(row.pickCount).toBe(2);
  });

  it('treats a Pick with no release date as unreleased and never as next', () => {
    const artifact = publish(campaign());
    artifact.movies[1].release_date = null;
    const row = rowFor(standings(artifact), 'marcus');
    expect(row.releasedCount).toBe(1);
    expect(row.pickCount).toBe(2);
    expect(row.nextPick).toBeNull();
  });

  it('treats an undated Pick as unreleased and never as next', () => {
    // 'TBA' sorts above any real date as a string, so an undated Pick would
    // otherwise become the next release and count down to a date that is not
    // one. The Board rule should keep these off a Campaign now; the old site
    // excluded them explicitly and this stays tolerant of one arriving.
    const artifact = publish(campaign());
    artifact.movies[1].release_date = 'TBA';
    const row = rowFor(standings(artifact), 'marcus');
    expect(row.releasedCount).toBe(1);
    expect(row.pickCount).toBe(2);
    expect(row.nextPick).toBeNull();
  });

  it('measures release against the latest profit date, not the gross date', () => {
    // The two diverge when the newest capture carries gross that has not been
    // scored yet. The old site anchors the Standings on the profit date, and a
    // Pick counted as released before its profit lands would show a released
    // Pick contributing nothing.
    const artifact = publish(campaign({ latest_date: '2026-03-13', latest_profit_date: '2026-03-03' }));
    const row = rowFor(standings(artifact), 'marcus');
    expect(row.releasedCount).toBe(1);
    expect(row.nextPick.title).toBe('Still To Come');
  });
});

describe('the total parts of a Campaign scoring more than the box office', () => {
  const M = 1_000_000;
  const DAY = '2026-08-06';

  function movie(id, userId, pickType, { box_office: profit, ...parts }, score) {
    const series = Object.fromEntries(
      Object.entries({ box_office: profit, ...parts }).map(([key, value]) => [key, { '2026-06-05': value * M }]),
    );
    return {
      imdb_id: id, title: id, user_id: userId, pick_type: pickType, season: 'SUMMER',
      release_date: '2026-06-05', breakeven: 10 * M, score: { '2026-06-05': score * M },
      score_parts: series, score_td: score * M, profit_td: profit * M,
    };
  }

  const user = (id, slate, bomb, watch) => ({
    user_id: id,
    slate_score: { [DAY]: slate * M },
    bomb_impact: { [DAY]: bomb * M },
    watch_bonus: { [DAY]: watch * M },
    total: (slate + bomb + watch) * M,
    slate_roi: null,
  });

  // Marcus holds a reduced hit, a loss, a bomb and an alt. Chris holds the bomb
  // that lands on him.
  function scored(rules = {}, overrides = {}) {
    return {
      ...everyPart,
      ruleset: { ...everyPart.ruleset, ...rules },
      latest_profit_date: '2026-08-05',
      movies: [
        movie('reduced', 'marcus', 'hit', {
          box_office: 300, metacritic: 100, oscars: 50, diminishing_returns: -30,
        }, 420),
        movie('loss', 'marcus', 'seasonal', { box_office: -50, metacritic: -120 }, -170),
        movie('own bomb', 'marcus', 'bomb', { box_office: -200, metacritic: -90 }, -290),
        movie('bench', 'marcus', 'alt', { box_office: 15, metacritic: 40 }, 55),
        movie('their bomb', 'chris', 'bomb', { box_office: -60, metacritic: -20 }, -80),
      ],
      users: [user('marcus', 250, -80, 10), user('chris', 0, -290, 0)],
      ...overrides,
    };
  }

  const partsOf = (artifact, userId) => rowFor(standings(artifact, []), userId).totalParts
    .map(({ label, value }) => [label, value / M]);

  it('add up to the Season Total, with a bomb and a reduced Movie', () => {
    const marcus = rowFor(standings(scored(), []), 'marcus');
    expect(partsOf(scored(), 'marcus')).toEqual([
      ['Profit', 250],
      ['Metacritic', -20],
      ['Oscars', 50],
      ['Diminishing returns', -30],
      ['Bomb impact', -80],
      ['Watch bonus', 10],
    ]);
    expect(marcus.totalParts.reduce((sum, part) => sum + part.value, 0)).toBe(marcus.total);
  });

  it('leave Diminishing returns out for a User it took nothing from', () => {
    expect(partsOf(scored(), 'chris').map(([label]) => label))
      .toEqual(['Profit', 'Metacritic', 'Oscars', 'Bomb impact', 'Watch bonus']);
  });

  it('have no Oscars until a Movie in the Campaign is nominated', () => {
    const artifact = scored();
    delete artifact.movies[0].score_parts.oscars;
    expect(partsOf(artifact, 'marcus').map(([label]) => label)).not.toContain('Oscars');
  });

  it('leave out what the Ruleset has switched off', () => {
    const artifact = scored({
      box_office: { on: false }, metacritic: { on: false }, watch_bonus: { on: false },
    });
    expect(partsOf(artifact, 'marcus').map(([label]) => label))
      .toEqual(['Oscars', 'Diminishing returns', 'Bomb impact']);
  });

  it('are absent where the box office is all that scores', () => {
    expect(rowFor(standings(campaign()), 'marcus').totalParts).toBeNull();
  });

  it('count a Movie released since the latest profit date, as the total does', () => {
    const artifact = scored();
    artifact.movies[1].release_date = DAY;
    expect(rowFor(standings(artifact, []), 'marcus').released.map((pick) => pick.title))
      .toContain('loss');
  });
});
