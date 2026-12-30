// One year's Standings, as an expanded card shows them. Pure: no DOM, no
// fetching.
//
// This is the ranking (CONTEXT.md: Standings), read off the Campaign artifact
// alone. What the Campaign page puts around its Standings, each Pick's gross
// and its audience, needs the Movie slices too, and those are a megabyte of
// Movie facts this card does not show.
//
// It does not import `campaign/standings.js` for the same reason that module
// does not import this one. A page group depends on `shared` and on nothing
// beside it (spec #58, decision 24), and the two builders answer different
// questions off the same file. The sort is what they have in common, and six
// lines duplicated beats a dependency that misstates which page owns what.

import { slateSeries } from '../shared/score-fields.js';
import { totalPartsByUser } from '../shared/total-parts.js';

// Highest total first. A User with no published total sorts last rather than to
// the top, which is where an absent figure would otherwise land.
function byTotalDescending(a, b) {
  if (a.total === null && b.total === null) return 0;
  if (a.total === null) return 1;
  if (b.total === null) return -1;
  return b.total - a.total;
}

function valueAt(series, date) {
  const value = (series || {})[date];
  return value === undefined ? null : value;
}

export function buildYearStandings(campaign) {
  const partsByUser = totalPartsByUser(campaign);
  // The box office alone is read on the latest scored day, because the gross can
  // move on a day the Standings do not and the series would be blank there. A
  // Campaign scoring more is read on the latest date, where its totals stand.
  const latestDate = (partsByUser ? campaign.latest_date : campaign?.latest_profit_date) ?? null;

  const usernames = new Map(
    (campaign?.roster ?? []).map((member) => [member.user_id, member.username]),
  );

  const rows = (campaign?.users ?? []).map((user) => ({
    userId: user.user_id,
    username: usernames.get(user.user_id) ?? user.user_id,
    total: user.total ?? null,
    // Held apart, as they are everywhere else: a bomb's Profit lands on every
    // Rostered User except the one who picked it, and a single combined figure
    // could not be explained back to what moved it (CONTEXT.md: Bomb impact).
    slateProfit: valueAt(slateSeries(user), latestDate),
    bombImpact: valueAt(user.bomb_impact, latestDate),
    // Published, not derived. Excluding a bomb's Breakeven from its picker's
    // denominator is a scoring rule, and rules live in the processor
    // (ADR 0003). Absent on an artifact written before the field existed,
    // which reads the same way as a Slate with nothing to divide by.
    roi: user.slate_roi ?? null,
    // Null where the box office is all that scores.
    totalParts: partsByUser?.get(user.user_id) ?? null,
  }));

  rows.sort(byTotalDescending);
  rows.forEach((row, index) => {
    row.rank = index + 1;
  });

  return { latestDate, rows };
}
