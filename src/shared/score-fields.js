// The figures contract 4 renamed, read from a file on contract 3 or contract 4.

// A Movie's daily money series: its box office part, or its Score where the
// Ruleset has the box office switched off. A day the series does not carry
// holds the figure before it.
export function movieSeries(movie) {
  return movie.score_parts?.box_office ?? movie.score ?? movie.profit ?? {};
}

export function slateSeries(user) {
  return user.slate_score ?? user.profit ?? {};
}

export function allTimeFigure(standing) {
  return standing.score ?? standing.profit ?? null;
}
