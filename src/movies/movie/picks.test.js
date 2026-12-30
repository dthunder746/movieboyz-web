import { describe, expect, it } from 'vitest';

import everyPart from '../../shared/testing/fixtures/contract-4-every-part.json';
import contract4 from '../../shared/testing/fixtures/contract-4.json';

import { picksMarkup } from './picks.js';
import { buildMovieView } from './view.js';

const HIT = 'tt4000001';

const slice = (measured = {}) => ({
  release_year: 2026, latest_date: '2026-08-06', movies: [{ imdb_id: HIT, title: 'A Hit', ...measured }],
});

function draw(campaigns, measured) {
  const { picks } = buildMovieView({ imdbId: HIT, slices: [slice(measured)], campaigns });
  return picksMarkup(picks, '../');
}

describe('Picked in, for a Campaign scoring the box office alone', () => {
  it('keeps its card', () => {
    expect(draw([contract4])).toMatchSnapshot();
  });
});

describe('Picked in, for a Campaign scoring more than the box office', () => {
  const MEASURED = {
    gross_td: 80_000_000,
    ratings: { metacritic: { score: 70 } },
    awards: [{
      body: 'oscars', category: 'Best Picture', nominee: 'Someone', tier: 'top', nominated_on: '2026-07-01', won_on: '2026-07-20',
    }],
  };
  const cards = (markup) => markup.split(/(?=<(?:a|div) class="movie-pick[ "])/).slice(1);
  const text = (markup) => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

  it('shows Score for that Campaign and Profit for one scoring the box office alone', () => {
    const [scored, boxOffice] = cards(draw([contract4, { ...everyPart, year: 2027 }], MEASURED));

    expect(text(scored)).toContain('Movieboyz 2027');
    expect(text(scored)).toContain(' 100.0m ');
    expect(text(boxOffice)).toContain('Movieboyz 2026');
    expect(text(boxOffice)).toContain(' $70.0m ');
  });

  it('opens the breakdown shared with the Campaign page', () => {
    const details = draw([everyPart], MEASURED).match(/data-detail="([^"]*)"/)[1];

    expect(details).toContain('A Hit');
    expect(details).toContain('Metacritic 70 (+10)');
    expect(details).toContain('Oscars, 1 nomination, 1 win');
  });

  // A link takes every tap inside it, so the Score has to sit outside.
  it('keeps the Score out of the link to the Campaign', () => {
    const [link] = draw([everyPart], MEASURED).match(/<a [\s\S]*?<\/a>/g);

    expect(link).toContain('href="../league/movieboyz/2026/"');
    expect(link).not.toContain('<button');
    expect(draw([everyPart], MEASURED)).toContain('<button');
  });

  it('shows a dash with nothing to open for a Movie with no Score', () => {
    const unopened = {
      ...everyPart,
      movies: everyPart.movies.map((movie) => ({ ...movie, score_td: null, profit_td: null })),
    };

    expect(text(draw([unopened], MEASURED))).toContain('—');
    expect(draw([unopened], MEASURED)).not.toContain('<button');
  });
});
