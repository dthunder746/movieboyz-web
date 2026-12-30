import { describe, expect, it } from 'vitest';

import { sliceYearsToFetch } from './movie-slices.js';

const CAMPAIGN = {
  movies: [
    { release_date: '2026-03-01' },
    { release_date: '2025-11-01' },
    { release_date: '2026-06-01' },
  ],
};

describe('sliceYearsToFetch', () => {
  it('asks for every release year the Board covers', () => {
    expect(sliceYearsToFetch(CAMPAIGN, [2025, 2026, 2027])).toEqual([2025, 2026]);
  });

  it('leaves out a year the manifest does not publish', () => {
    // A Pick released in a year with no slice must not become a 404. The
    // manifest is the authority on what exists, not the Board's dates.
    expect(sliceYearsToFetch(CAMPAIGN, [2026])).toEqual([2026]);
  });

  it('is empty when the manifest publishes no slices at all', () => {
    expect(sliceYearsToFetch(CAMPAIGN, [])).toEqual([]);
  });

  it('ignores a Movie with no release date', () => {
    expect(sliceYearsToFetch({ movies: [{ release_date: null }] }, [2026])).toEqual([]);
  });
});
