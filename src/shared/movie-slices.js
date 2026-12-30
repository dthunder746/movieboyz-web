// The Movie slices a Board needs: which years, fetching them, and looking a
// Movie up across them.

import { fetchArtifact } from './artifacts.js';

function releaseYear(movie) {
  const date = movie.release_date;
  if (!date || date === 'TBA') return null;
  const year = parseInt(date.slice(0, 4), 10);
  return Number.isNaN(year) ? null : year;
}

// Which slices this Board actually needs, intersected with what the manifest
// says exists. The Board's own dates are not enough on their own: a Pick can be
// held from a year the platform has never published a slice for, and asking for
// it would be a guaranteed 404.
export function sliceYearsToFetch(campaign, availableYears) {
  const published = new Set(availableYears || []);
  const wanted = new Set();
  for (const movie of campaign.movies || []) {
    const year = releaseYear(movie);
    if (year !== null && published.has(year)) wanted.add(year);
  }
  return [...wanted].sort((a, b) => a - b);
}

// The slices a Campaign needs, fetched together. A slice that fails is not
// fatal: the Board renders from the Campaign artifact alone and simply shows
// the measurement columns empty, which is the same state as a slice that has
// not been generated yet.
//
// `inFlight` carries any slice already requested speculatively, keyed by year.
// The manifest still decides what is asked for: a speculative slice for a year
// the manifest does not publish is dropped rather than rendered, so what the
// Board joins against does not depend on how the request was ordered.
export async function fetchSlices(campaign, movieYears, inFlight = new Map()) {
  const years = sliceYearsToFetch(campaign, movieYears);
  const settled = await Promise.allSettled(
    years.map(
      (year) => inFlight.get(year) ?? fetchArtifact(`movies/${year}.json`),
    ),
  );

  const slices = [];
  for (const [index, result] of settled.entries()) {
    if (result.status === 'fulfilled') slices.push(result.value);
    else console.warn(`Movie slice ${years[index]} did not load`, result.reason);
  }
  return slices;
}

// One lookup across every slice. Slices are keyed by release year and a Board
// spans several, so a Movie's measurements can come from any of them.
export function measurementsById(slices) {
  return new Map(
    (slices || []).flatMap((slice) => (slice.movies || []).map((movie) => [movie.imdb_id, movie])),
  );
}
