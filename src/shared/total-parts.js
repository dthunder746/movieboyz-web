// What a User's total is made of in a Campaign scoring more than the box office.

import { partsShown, partsToDate, scoresBoxOffice, scoresBoxOfficeAlone } from './score-parts.js';

function valueAt(series, date) {
  return series?.[date] ?? 0;
}

// Each User's parts in the order they are shown, by User id, as they stood on
// the latest date. Null where the box office is all that scores. Bombs and alts
// are not part of the Slate Score (CONTEXT.md).
export function totalPartsByUser(campaign) {
  const ruleset = campaign?.ruleset;
  if (scoresBoxOfficeAlone(ruleset)) return null;

  const movies = (campaign.movies ?? []).map((movie) => ({
    userId: movie.user_id,
    pickType: movie.pick_type,
    profitTd: movie.profit_td,
    scoreParts: partsToDate(campaign, movie),
  }));
  const shown = partsShown(ruleset, movies);

  return new Map((campaign.users ?? []).map((user) => {
    const scored = movies.filter(({ userId, pickType }) => (
      userId === user.user_id && pickType !== 'bomb' && pickType !== 'alt'
    ));
    const sum = (figure) => scored.reduce((total, movie) => total + (figure(movie) ?? 0), 0);

    const parts = [];
    if (scoresBoxOffice(ruleset)) {
      parts.push({
        key: 'profit', label: 'Profit', money: true, value: sum((movie) => movie.profitTd),
      });
    }
    for (const { key, label, heading } of shown) {
      const value = sum((movie) => movie.scoreParts[key]);
      if (key === 'diminishing_returns' && value === 0) continue;
      parts.push({ key, label, heading, value });
    }
    parts.push({
      key: 'bomb_impact',
      label: 'Bomb impact',
      value: valueAt(user.bomb_impact, campaign.latest_date),
    });
    if (ruleset.watch_bonus?.on) {
      parts.push({
        key: 'watch_bonus',
        label: 'Watch bonus',
        value: valueAt(user.watch_bonus, campaign.latest_date),
      });
    }
    return [user.user_id, parts];
  }));
}
