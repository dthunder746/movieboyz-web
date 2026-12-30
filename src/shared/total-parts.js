// What a User's total is made of in a Campaign scoring more than the box office.

import { escapeHtml, fmt, fmtPoints, signed } from './format.js';
import { partsShown, partsToDate, scoresBoxOffice, scoresBoxOfficeAlone } from './score-parts.js';

function amountOn(series, date) {
  return series?.[date] ?? 0;
}

// Each User's parts in the order they are shown, by User id, as they stood on
// the latest date. Null where the box office is all that scores. Every User has
// the same parts, with Diminishing returns among them only once it has taken
// something from somebody. Bombs and alts are not part of the Slate Score
// (CONTEXT.md).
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

  const byUser = (campaign.users ?? []).map((user) => {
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
      parts.push({ key, label, heading, value: sum((movie) => movie.scoreParts[key]) });
    }
    parts.push({
      key: 'bomb_impact',
      label: 'Bomb impact',
      value: amountOn(user.bomb_impact, campaign.latest_date),
    });
    if (ruleset.watch_bonus?.on) {
      parts.push({
        key: 'watch_bonus',
        label: 'Watch bonus',
        value: amountOn(user.watch_bonus, campaign.latest_date),
      });
    }
    return [user.user_id, parts];
  });

  const reduced = byUser.some(([, parts]) => parts.some(tookSomething));
  return new Map(reduced
    ? byUser
    : byUser.map(([userId, parts]) => [userId, withoutEmptyDiminishing(parts)]));
}

function tookSomething(part) {
  return part.key === 'diminishing_returns' && part.value !== 0;
}

export function withoutEmptyDiminishing(parts) {
  return parts.filter((part) => part.key !== 'diminishing_returns' || tookSomething(part));
}

// A part's value as text, with a $ on Profit alone.
export function partFigure({ money, value }) {
  return money ? fmt(value) : signed(value, fmtPoints(value));
}

// A part's heading, and the title attribute that gives its full name where the
// heading is shortened.
export function partHeading({ label, heading }) {
  return {
    text: escapeHtml(heading ?? label),
    title: heading ? ` title="${escapeHtml(label)}"` : '',
  };
}
