// Reads score figures from a file on contract 3 or contract 4.

// A Movie's daily money series: its box office part, or its Score where the
// Ruleset has the box office switched off. A day the series does not carry
// holds the figure before it.
export function movieSeries(movie) {
  return movie.score_parts?.box_office ?? movie.score ?? movie.profit ?? {};
}

// A null Score stays null: only a contract 3 file, which has no such key, reads
// Profit instead.
export function movieScoreToDate(movie) {
  return ('score_td' in movie ? movie.score_td : movie.profit_td) ?? null;
}

export function slateSeries(user) {
  return user.slate_score ?? user.profit ?? {};
}

export function allTimeFigure(standing) {
  return standing.score ?? standing.profit ?? null;
}
