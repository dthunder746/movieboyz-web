// PROTOTYPE, throwaway. Re-scores the live 2026 Board under the 2027 rules.
// Oscar results are invented.
const M = 1e6;
const NOMINATION = 10 * M;
const BEST_PICTURE = 250 * M;
const MAJOR = 50 * M;
const OTHER = 10 * M;
export const METACRITIC_RATE = 10 * M;
export const METACRITIC_BASELINE = 60;

// Nominations, then what each win pays.
const INVENTED_OSCARS = {
  'The Odyssey': [9, [BEST_PICTURE, OTHER]],
  'Project Hail Mary': [4, [OTHER]],
  'Sense and Sensibility': [2, []],
  'Dune: Part Three': [5, [MAJOR]],
  'The Invite': [1, []],
};
const NOMINATIONS_WEEK = '2027-W03';
const CEREMONY_WEEK = '2027-W10';

// Films worth looking at, put first in the default order.
const EXAMPLES = [
  'Focker-In-Law', 'Project Hail Mary', 'Street Fighter',
  'Spider-Man: Brand New Day', 'Supergirl: Woman of Tomorrow', 'The Odyssey',
];

function dampen(score) {
  if (score <= 1000 * M) return score;
  return 1000 * M + 0.5 * (Math.min(score, 1500 * M) - 1000 * M)
    + 0.1 * Math.max(0, score - 1500 * M);
}

function weekOf(isoDate) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

function weeksBetween(from, to) {
  const out = [];
  let [year, week] = from.split('-W').map(Number);
  for (;;) {
    const key = `${year}-W${String(week).padStart(2, '0')}`;
    if (key > to) return out;
    out.push(key);
    week += 1;
    if (week > (year === 2026 ? 53 : 52)) { week = 1; year += 1; }
  }
}

function partsAt(row, gross, oscars) {
  const profit = gross - (row.budget ?? 0);
  const rating = row.ratings?.metacritic?.score ?? null;
  const metacritic = rating === null ? 0 : (rating - METACRITIC_BASELINE) * METACRITIC_RATE;
  const raw = profit + metacritic + oscars;
  const score = dampen(raw);
  return { profit, rating, metacritic, oscars, diminishing: score - raw, score };
}

export function scoredRows(board, afterOscars) {
  const weeklyKeys = board.rows.flatMap((row) => Object.keys(row.weeklyGross)).sort();
  const latestWeek = weeklyKeys.at(-1);
  const thisWeek = afterOscars ? CEREMONY_WEEK : latestWeek;

  const rows = board.rows.map((row) => {
    const base = {
      ...row,
      releaseDate: row.releaseDate || 'TBA',
      breakeven: row.budget,
      ratingLetterboxd: row.ratings?.letterboxd?.score ?? null,
      metacriticRating: row.ratings?.metacritic?.score ?? null,
      nominations: 0, wins: 0, parts: null, scoreTd: null, weeks: [], thisWeek: null,
    };
    if (row.profitTd === null || row.grossTd === null || !row.releaseDate) return base;

    const [nominations, wins] = (afterOscars && INVENTED_OSCARS[row.title]) || [0, []];
    const winPoints = wins.reduce((sum, value) => sum + value, 0);
    const oscarsAt = (week) => (week >= NOMINATIONS_WEEK ? nominations * NOMINATION : 0)
      + (week >= CEREMONY_WEEK ? winPoints : 0);

    const opened = weekOf(row.releaseDate);
    const lastGross = Object.keys(row.weeklyGross).sort().at(-1) ?? opened;
    const end = nominations ? CEREMONY_WEEK : (lastGross > opened ? lastGross : opened);

    let previous = 0;
    const weeks = weeksBetween(opened, end).map((week) => {
      const gross = week >= lastGross ? row.grossTd
        : Object.entries(row.weeklyGross)
          .reduce((sum, [key, value]) => (key <= week ? sum + value : sum), 0);
      const { score } = partsAt(row, gross, oscarsAt(week));
      const gained = score - previous;
      previous = score;
      return { key: week, num: Number(week.split('-W')[1]), score: gained, total: score };
    });

    const parts = partsAt(row, row.grossTd, oscarsAt(end));
    return {
      ...base, nominations, wins: wins.length, parts, weeks,
      scoreTd: parts.score,
      thisWeek: weeks.find((week) => week.key === thisWeek)?.score ?? null,
    };
  });

  const ranked = rows.filter((row) => row.scoreTd !== null)
    .sort((left, right) => right.scoreTd - left.scoreTd);
  ranked.forEach((row, index) => { row.rank = index + 1; row.rankTotal = ranked.length; });
  return rows;
}

const FIELD = { profitTd: 'scoreTd', roi: 'scoreTd', ratingLetterboxd: 'metacriticRating' };

export function compareRows(field, direction) {
  if (!field || field === 'default') {
    const place = (row) => {
      const index = EXAMPLES.indexOf(row.title);
      if (index !== -1) return index;
      if (row.scoreTd === null) return 300;
      return row.userId === null ? 200 : 100;
    };
    return (left, right) => place(left) - place(right)
      || (right.scoreTd ?? 0) - (left.scoreTd ?? 0);
  }
  const key = FIELD[field] ?? field;
  const sign = direction === 'asc' ? 1 : -1;
  return (left, right) => {
    if (left[key] == null) return right[key] == null ? 0 : 1;
    if (right[key] == null) return -1;
    return (left[key] < right[key] ? -1 : left[key] > right[key] ? 1 : 0) * sign;
  };
}
