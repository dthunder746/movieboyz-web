import { describe, expect, it } from 'vitest';

import { breakdownMarkup, scoreBreakdown } from './score-breakdown.js';
import everyPart from './testing/fixtures/contract-4-every-part.json';

const HIT = everyPart.movies.find((movie) => movie.imdb_id === 'tt4000001');
const BOMB = everyPart.movies.find((movie) => movie.imdb_id === 'tt0427340');

function oscar(category, wonOn = null, nominatedOn = '2026-07-01') {
  return {
    body: 'oscars', category, nominee: 'Someone', tier: 'other', nominated_on: nominatedOn, won_on: wonOn,
  };
}

const REDUCED = {
  gross_td: 80_000_000,
  ratings: { metacritic: { score: 70 } },
  awards: [oscar('Best Picture', '2026-07-20')],
};
const LOSS = { gross_td: 113_775_940, ratings: { metacritic: { score: 45 } }, awards: [] };

const lines = (movie, measured, campaign = everyPart) => scoreBreakdown(campaign, movie, measured)
  .map((line) => [line.label, line.text]);

describe('scoreBreakdown', () => {
  it('runs from gross to Score, with a line for what Diminishing returns took', () => {
    expect(lines(HIT, REDUCED)).toEqual([
      ['Gross', '$80.0m'],
      ['Breakeven', '$10.0m'],
      ['Profit', '+$70.0m'],
      ['Metacritic 70 (+10)', '+100.0m'],
      ['Oscars, 1 nomination, 1 win', '+260.0m'],
      ['Diminishing returns', '-330.0m'],
      ['Score', '100.0m'],
    ]);
  });

  it('shows a negative Score, and no line for a part the Movie has nothing in', () => {
    expect(lines(BOMB, LOSS)).toEqual([
      ['Gross', '$113.8m'],
      ['Breakeven', '$200.0m'],
      ['Profit', '-$86.2m'],
      ['Metacritic 45 (-15)', '-150.0m'],
      ['Score', '-236.2m'],
    ]);
  });

  it.each([['reduced', HIT, REDUCED], ['negative', BOMB, LOSS]])(
    'has lines that add up to a %s Score',
    (_name, movie, measured) => {
      const value = Object.fromEntries(
        scoreBreakdown(everyPart, movie, measured).map((line) => [line.key, line.value]),
      );
      const { gross, breakeven, profit, score, ...parts } = value;
      expect(gross + breakeven).toBe(profit);
      expect(Object.values(parts).reduce((sum, part) => sum + part, profit)).toBe(score);
    },
  );

  it('takes each part as it stood on the latest date', () => {
    const early = { ...everyPart, latest_date: '2026-07-05' };
    const movie = { ...HIT, score_td: 75_000_000 };
    expect(lines(movie, REDUCED, early)).toEqual([
      ['Gross', '$80.0m'],
      ['Breakeven', '$10.0m'],
      ['Profit', '+$70.0m'],
      ['Metacritic 70 (+10)', '+100.0m'],
      ['Oscars, 1 nomination', '+10.0m'],
      ['Diminishing returns', '-105.0m'],
      ['Score', '75.0m'],
    ]);
  });

  it('takes Profit from the published figure, not the box office series', () => {
    const movie = {
      ...BOMB,
      score_parts: { box_office: { '2026-06-05': 0 } },
      profit_td: -200_000_000,
      score_td: -200_000_000,
    };
    expect(lines(movie, { ...LOSS, gross_td: 0 })).toEqual([
      ['Gross', '$0'], ['Breakeven', '$200.0m'], ['Profit', '-$200.0m'], ['Score', '-200.0m'],
    ]);
  });

  it('leaves out the Breakeven of a Movie with no known budget', () => {
    const movie = {
      ...HIT, breakeven: null, profit_td: 80_000_000, score_td: 80_000_000, score_parts: {},
    };
    expect(lines(movie, REDUCED).map(([label]) => label)).toEqual(['Gross', 'Profit', 'Score']);
  });

  it('names a rated part alone until its Rating is read', () => {
    expect(lines(HIT, { ...REDUCED, ratings: null })[3]).toEqual(['Metacritic', '+100.0m']);
  });

  it('shows no money with the box office off', () => {
    const campaign = {
      ...everyPart, ruleset: { ...everyPart.ruleset, box_office: { on: false } },
    };
    const movie = {
      ...HIT, breakeven: null, profit_td: null, score_td: 100_000_000,
      score_parts: { metacritic: { '2026-06-05': 100_000_000 } },
    };
    expect(lines(movie, REDUCED, campaign)).toEqual([
      ['Metacritic 70 (+10)', '+100.0m'], ['Score', '100.0m'],
    ]);
  });

  it('reads Letterboxd against its baseline in stars', () => {
    const campaign = {
      ...everyPart,
      ruleset: { ...everyPart.ruleset, letterboxd: { on: true, rate: 20_000_000, baseline: 3 } },
    };
    const movie = { ...HIT, score_parts: { letterboxd: { '2026-06-05': 120_000_000 } } };
    const measured = { ...REDUCED, ratings: { letterboxd: { score: 72 } } };
    expect(lines(movie, measured, campaign)).toContainEqual(['Letterboxd 3.6 (+0.6)', '+120.0m']);
  });

  it('has nothing for a Movie that has not opened', () => {
    expect(scoreBreakdown(everyPart, { ...HIT, score_td: null, profit_td: null }, REDUCED)).toBeNull();
  });
});

describe('breakdownMarkup', () => {
  it('colours each gain and loss, and leaves gross and Breakeven plain', () => {
    const markup = breakdownMarkup('A Bomb', scoreBreakdown(everyPart, BOMB, LOSS));
    expect(markup).toContain('<span class="">$113.8m</span>');
    expect(markup).toContain('<span class="">$200.0m</span>');
    expect(markup).toContain('<span class="text-neg">-$86.2m</span>');
    expect(markup).toContain('<span class="text-neg">-150.0m</span>');
    expect(breakdownMarkup('A Hit', scoreBreakdown(everyPart, HIT, REDUCED)))
      .toContain('<span class="text-pos">+100.0m</span>');
  });

  it('escapes the title it is headed by', () => {
    const markup = breakdownMarkup('Tom & <Jerry>', scoreBreakdown(everyPart, HIT, REDUCED));
    expect(markup).toContain('Tom &amp; &lt;Jerry&gt;');
    expect(markup).not.toContain('<Jerry>');
  });
});
