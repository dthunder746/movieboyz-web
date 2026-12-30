import { describe, expect, it } from 'vitest';

import { buildBoard } from '../campaign/board.js';
import { buildStandings } from '../campaign/standings.js';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';
import contract4 from '../shared/testing/fixtures/contract-4.json';

import { allTimeBody, allTimeHead, allTimeNote } from './all-time-table.js';
import { buildAllTimeRows } from './all-time.js';
import { buildYearStandings } from './standings.js';
import { standingsTable } from './standings-table.js';

const lines = (markup) => markup.replace(/></g, '>\n<');

const BOX_OFFICE_YEARS = {
  all_time: [
    {
      user_id: 'marcus', username: 'Marcus', score: 2_720_928_321, gross: 4_629_928_320.75,
      breakeven: 1_909_000_000, beyond_the_box_office: 0, bomb_impact_absorbed: -136_325_734,
      bomb_impact_dealt: 15_838_416, movies_picked: 11, years_competed: 1,
    },
    {
      user_id: 'matt', username: 'Matt', score: -40_000_000, gross: 60_000_000,
      breakeven: 100_000_000, beyond_the_box_office: 0, bomb_impact_absorbed: 0,
      bomb_impact_dealt: 0, movies_picked: 2, years_competed: 1,
    },
  ],
};

describe('a League whose years all score the box office alone', () => {
  it('keeps its All time table', () => {
    const rows = buildAllTimeRows(BOX_OFFICE_YEARS);
    expect(lines(allTimeHead(rows) + allTimeBody(rows))).toMatchSnapshot();
  });

  it('keeps a year’s standings', () => {
    expect(lines(standingsTable(contract4))).toMatchSnapshot();
  });
});

// Each row of a table as the text of its cells.
function cells(markup) {
  return markup.split('<tr>').slice(1).map((row) => (
    [...row.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(([, cell]) => cell.replace(/<[^>]*>/g, ''))
  ));
}

describe('a League with a year that scores more than the box office', () => {
  const MIXED_YEARS = {
    all_time: [
      {
        user_id: 'connie', username: 'Connie', score: 1_420_000_000, gross: 2_500_000_000,
        breakeven: 1_200_000_000, beyond_the_box_office: 120_000_000,
        bomb_impact_absorbed: -80_000_000, bomb_impact_dealt: 45_500_000, movies_picked: 22,
        years_competed: 2,
      },
      {
        user_id: 'matt', username: 'Matt', score: 280_000_000, gross: 500_000_000,
        breakeven: 200_000_000, beyond_the_box_office: -20_000_000,
        bomb_impact_absorbed: 0, bomb_impact_dealt: 0, movies_picked: 22, years_competed: 2,
      },
    ],
  };
  const rows = buildAllTimeRows(MIXED_YEARS);

  it('explains the All time score in parts, with a $ on Gross and Breakeven alone', () => {
    expect(cells(allTimeHead(rows) + allTimeBody(rows))).toEqual([
      ['#', 'Player', 'All-time score', 'Gross', 'Breakeven', 'Beyond the box office',
        'Bombs absorbed', 'Bombs dealt', 'Movies picked', 'Years'],
      ['1', 'Connie', '1.420b', '$2.500b', '$1.200b', '+120.0m', '-80.0m', '45.5m', '22', '2'],
      ['2', 'Matt', '280.0m', '$500.0m', '$200.0m', '-20.0m', '0', '0', '22', '2'],
    ]);
  });

  it('shows the column where only one User has anything in it', () => {
    const [connie, matt] = MIXED_YEARS.all_time;
    const landing = { all_time: [{ ...connie, beyond_the_box_office: 0 }, matt] };
    const [head, first] = cells(
      allTimeHead(buildAllTimeRows(landing)) + allTimeBody(buildAllTimeRows(landing)),
    );

    expect(head).toContain('Beyond the box office');
    expect(first[5]).toBe('0');
  });

  it('calls the ranking a score', () => {
    expect(allTimeNote(rows)).toContain('ranked by all-time score');
    expect(allTimeNote(buildAllTimeRows(BOX_OFFICE_YEARS))).toContain('ranked by all-time profit');
  });
});

describe('the standings of a year that scores more than the box office', () => {
  const M = 1e6;
  const DAY = '2027-08-06';
  const on = (names) => Object.fromEntries(names.map((name) => [name, { on: true }]));

  function movie(id, userId, pickType, parts) {
    const score = Object.values(parts).reduce((sum, value) => sum + value, 0) * M;
    return {
      imdb_id: id, title: id, user_id: userId, pick_type: pickType, release_date: '2027-06-05',
      breakeven: 0, score: { [DAY]: score }, score_td: score,
      profit_td: parts.box_office === undefined ? null : parts.box_office * M,
      score_parts: Object.fromEntries(
        Object.entries(parts).map(([key, value]) => [key, { [DAY]: value * M }]),
      ),
    };
  }

  function user(id, slate, bombs, watch = 0) {
    return {
      user_id: id, slate_score: { [DAY]: slate * M }, bomb_impact: { [DAY]: bombs * M },
      watch_bonus: { [DAY]: watch * M }, total: (slate + bombs + watch) * M, slate_roi: 12,
    };
  }

  function year(overrides = {}) {
    return {
      year: 2027,
      latest_date: DAY,
      latest_profit_date: '2027-08-05',
      ruleset: on(['box_office', 'metacritic', 'oscars', 'diminishing_returns']),
      roster: [{ user_id: 'connie', username: 'Connie' }, { user_id: 'matt', username: 'Matt' }],
      movies: [
        movie('hit', 'connie', 'hit', { box_office: 300, metacritic: 100, oscars: 50 }),
        movie('loss', 'connie', 'seasonal', { box_office: -50, metacritic: -120 }),
        movie('own bomb', 'connie', 'bomb', { box_office: -200, metacritic: -90 }),
        movie('bench', 'connie', 'alt', { box_office: 15, metacritic: 40 }),
        movie('their bomb', 'matt', 'bomb', { box_office: -60, metacritic: -20 }),
      ],
      users: [user('matt', 0, -290), user('connie', 280, -80)],
      ...overrides,
    };
  }

  it('explains each total in parts, with a $ on Profit alone', () => {
    expect(cells(standingsTable(year()))).toEqual([
      ['#', 'Player', 'Profit', 'Metacritic', 'Oscars', 'Bombs', 'Total'],
      ['1', 'Connie', '$250.0m', '-20.0m', '+50.0m', '-80.0m', '200.0m'],
      ['2', 'Matt', '$0', '0', '0', '-290.0m', '-290.0m'],
    ]);
  });

  it('is dated to the day its totals stand on', () => {
    expect(standingsTable(year())).toContain(`Scored to ${DAY}.`);
  });

  it('has no Oscars until a nomination', () => {
    const { movies } = year();
    delete movies[0].score_parts.oscars;
    expect(cells(standingsTable(year({ movies })))[0]).not.toContain('Oscars');
  });

  it('shows Diminishing to every User once it applies to one', () => {
    const { movies } = year();
    movies[0].score_parts.diminishing_returns = { [DAY]: -30 * M };
    const [head, connie, matt] = cells(standingsTable(year({ movies })));

    expect(head).toEqual(
      ['#', 'Player', 'Profit', 'Metacritic', 'Oscars', 'Diminishing', 'Bombs', 'Total'],
    );
    expect(connie[5]).toBe('-30.0m');
    expect(matt[5]).toBe('0');
  });

  it('gives any other part that is on its own column, and one that is off none', () => {
    const [head, connie] = cells(standingsTable(year({
      ruleset: { ...on(['letterboxd', 'watch_bonus']), box_office: { on: false } },
      users: [user('connie', 0, -80, 10)],
    })));

    expect(head).toEqual(['#', 'Player', 'Letterboxd', 'Bombs', 'Watch bonus', 'Total']);
    expect(connie[4]).toBe('+10.0m');
  });

  it('keeps Player, Bombs and Total on a phone', () => {
    const [head] = standingsTable(year()).split('</thead>');
    const kept = [...head.matchAll(/<th (?:[^>]*?class="([^"]*)")?[^>]*>([^<]*)/g)]
      .filter(([, classes]) => !classes?.includes('d-none'))
      .map(([, , text]) => text);

    expect(kept).toEqual(['Player', 'Bombs', 'Total']);
  });

  it('agrees with the scorecards', () => {
    for (const campaign of [year(), everyPart]) {
      const league = buildYearStandings(campaign).rows;
      const scorecards = buildStandings(campaign, buildBoard(campaign, [])).rows;
      expect(league.map((row) => row.totalParts)).toEqual(scorecards.map((row) => row.totalParts));
      for (const row of league) {
        expect(row.totalParts.reduce((sum, part) => sum + part.value, 0)).toBe(row.total);
      }
    }
  });
});
