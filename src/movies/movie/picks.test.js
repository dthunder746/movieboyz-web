import { describe, expect, it } from 'vitest';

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
