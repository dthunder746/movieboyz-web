// Reads score figures from a file on contract 3 or contract 4.

import { dateToIsoWeekKey } from './format.js';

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

// What a Movie's Score moved by on each day up to `latestDate`, in whole points,
// adding up to its Score to date. A day it did not move is absent. Empty until
// the Movie has a Score.
export function dailyScore(movie, latestDate) {
  const total = movie.score_td ?? null;
  if (total === null) return {};

  const changes = {};
  let standing = 0;
  for (const day of Object.keys(movie.score ?? {}).filter((d) => d <= latestDate).sort()) {
    const score = Math.round(movie.score[day]);
    if (score !== standing) changes[day] = score - standing;
    standing = score;
  }
  // The series stays at zero for a Movie that opened and took nothing, while its
  // Score to date is the loss of its Breakeven.
  const rest = total - standing;
  if (rest && movie.release_date) {
    changes[movie.release_date] = (changes[movie.release_date] ?? 0) + rest;
  }
  return changes;
}

// A Movie's Score standing on each day it is published for, up to `latestDate`,
// ending on its Score to date. Empty until the Movie has a Score.
export function scoreSeries(movie, latestDate) {
  if ((movie.score_td ?? null) === null) return {};

  const changes = dailyScore(movie, latestDate);
  const published = Object.keys(movie.score ?? {}).filter((day) => day <= latestDate);
  const series = {};
  let standing = 0;
  for (const day of [...new Set([...published, ...Object.keys(changes)])].sort()) {
    standing += changes[day] ?? 0;
    series[day] = standing;
  }
  return series;
}

export function weeklyScore(daily) {
  const weeks = {};
  for (const [day, change] of Object.entries(daily)) {
    const key = dateToIsoWeekKey(day);
    weeks[key] = (weeks[key] ?? 0) + change;
  }
  return weeks;
}

export function slateSeries(user) {
  return user.slate_score ?? user.profit ?? {};
}

export function allTimeFigure(standing) {
  return standing.score ?? standing.profit ?? null;
}
