// What the overall Standings would be under the reader's what-if swaps: each
// User's published total, plus what the swaps change.
//
// The change is worked out here because the swaps exist only in this browser.
// It mirrors the processor's bomb split and rounding
// (`services/processor/src/processor/scoring.py`).
//
// Pure: no DOM.

// The literal the processor checks `bomb_mode` against
// (`mbz_db.enums.BOMB_SPLIT`). Anything else is savage, including a value
// neither side knows: `bomb_mode` is an unconstrained string upstream, and
// mirroring the expression is the correct behaviour rather than a gap. No
// guard, and the page still draws.
const BOMB_SPLIT = 'split';

// Round half to even, which is what Python's `round` does and what
// `UserFigures.rounded` therefore rounds the published figures with.
// `Math.round` is not the same function: it breaks a tie toward positive
// infinity, so it differs from this on every odd half dollar. The bomb impact
// half lands on an exact half dollar for three of the five Users on today's
// data, so this is a live difference rather than a theoretical one.
export function roundHalfEven(value) {
  const floor = Math.floor(value);
  const fraction = value - floor;

  if (fraction < 0.5) return floor;
  if (fraction > 0.5) return floor + 1;

  // The tie. `floor` and `floor + 1` are one odd and one even, so the even one
  // is whichever of the two it is.
  return floor % 2 === 0 ? floor : floor + 1;
}

// Where a User is in a list of figures, highest first, as a 1-based place.
// Ties break on the name shown, the same way the Season leaderboard's do, so
// the order is one a reader could predict rather than one insertion happened to
// give.
function rankMap(entries) {
  const ordered = [...entries].sort((left, right) => {
    if (right.value !== left.value) return right.value - left.value;
    return String(left.username ?? left.userId).localeCompare(String(right.username ?? right.userId));
  });
  return new Map(ordered.map((entry, index) => [entry.userId, index + 1]));
}

// Each User's total from the Scores of the Movies in `rows`. The Watch bonus is
// not in it, and a `targeted` bomb lands on every other Rostered User, because
// the artifact publishes neither Watches nor Bomb targets.
function rebuiltTotals(board, rows) {
  const roster = (board?.users || []).map((user) => user.userId);

  // The two halves are kept apart all the way to the end, because rounding
  // them separately and adding the results is not the same as rounding their
  // sum, and the published figures are the first of those two.
  const slate = new Map(roster.map((userId) => [userId, 0]));
  const bombImpact = new Map(roster.map((userId) => [userId, 0]));

  for (const row of rows || []) {
    // A Movie nobody holds, or one whose holder has left the roster: neither
    // has anywhere to land, and the second is the Board disagreeing with the
    // roster rather than a figure to invent a row for.
    if (row.userId == null || !slate.has(row.userId)) continue;

    // The published Score already holds every Scoring category and
    // Diminishing returns, so none of them is worked out here.
    const score = row.scoreTd;
    if (score == null) continue;

    const pickType = String(row.pickType ?? '').toLowerCase();
    if (pickType === 'alt') continue;

    if (pickType !== 'bomb') {
      slate.set(row.userId, slate.get(row.userId) + score);
      continue;
    }

    const others = roster.filter((userId) => userId !== row.userId);
    // A one-User roster, where a bomb has nobody to land on. The processor
    // skips it for the same reason: the divisor would be zero.
    if (!others.length) continue;

    const divisor = board?.bombMode === BOMB_SPLIT ? others.length : 1;
    const share = score / divisor;
    for (const other of others) {
      bombImpact.set(other, bombImpact.get(other) + share);
    }
  }

  return new Map(roster.map((userId) => (
    [userId, roundHalfEven(slate.get(userId)) + roundHalfEven(bombImpact.get(userId))]
  )));
}

// The Standings under the reader's swaps, highest total first. A User
// with no published total gets the rebuilt one, and no change.
export function whatifStandings(board, swappedRows = board?.rows) {
  const published = board?.publishedTotals || {};
  const before = rebuiltTotals(board, board?.rows);
  const after = rebuiltTotals(board, swappedRows);

  const totals = (board?.users || []).map(({ userId, username }) => {
    const publishedTotal = published[userId] ?? null;
    const total = publishedTotal === null
      ? after.get(userId)
      : publishedTotal + after.get(userId) - before.get(userId);
    return { userId, username, total, publishedTotal };
  });

  // Rank change is measured over the Users the Campaign actually published a
  // total for, on both sides. A User with no published figure has no place to
  // have moved from, so including them would shift everybody else's move by
  // however many of them there are.
  const scored = totals.filter((row) => row.publishedTotal !== null);
  const publishedRanks = rankMap(scored.map((row) => ({ ...row, value: row.publishedTotal })));
  const whatifRanks = rankMap(scored.map((row) => ({ ...row, value: row.total })));

  const ordered = totals
    .map((row) => ({
      ...row,
      delta: row.publishedTotal === null ? null : row.total - row.publishedTotal,
      // Positive is a move up the table, which is a fall in the place number.
      rankChange: row.publishedTotal === null
        ? null
        : publishedRanks.get(row.userId) - whatifRanks.get(row.userId),
    }))
    .sort((left, right) => {
      if (right.total !== left.total) return right.total - left.total;
      return String(left.username ?? left.userId).localeCompare(String(right.username ?? right.userId));
    });

  // The place the strip shows, which is the row's place in this list and so
  // counts every roster member. Not the same number `rankChange` is measured
  // in: that one is a move within the Users the Campaign published a total
  // for, because a User with no published figure has nowhere to have moved
  // from and would otherwise shift everybody behind them.
  return ordered.map((row, index) => ({ ...row, rank: index + 1 }));
}
