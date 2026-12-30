import { describe, expect, it } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';

import { allTimeBody, allTimeHead } from './all-time-table.js';
import { buildAllTimeRows } from './all-time.js';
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
