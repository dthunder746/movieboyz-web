// Reads a Movie's Score parts and Awards as they stood on a Campaign's latest
// date.

// The parts beside Profit, in the order they are shown. `source` is the Rating
// a part is scored from (`ratings.js`), and `perUnit` is how much of the stored
// rating makes one unit of the Ruleset's baseline. `heading` is a
// shorter name for a column.
export const SCORE_PARTS = [
  { key: 'rotten_tomatoes', label: 'Rotten Tomatoes', source: 'rt_critic', perUnit: 1 },
  { key: 'metacritic', label: 'Metacritic', source: 'metacritic', perUnit: 1 },
  { key: 'letterboxd', label: 'Letterboxd', source: 'letterboxd', perUnit: 20 },
  { key: 'oscars', label: 'Oscars', award: true },
  { key: 'golden_globes', label: 'Golden Globes', award: true },
  { key: 'sag', label: 'SAG', award: true },
  { key: 'bafta', label: 'BAFTA', award: true },
  { key: 'diminishing_returns', label: 'Diminishing returns', heading: 'Diminishing' },
];

export function partsScored(ruleset) {
  return SCORE_PARTS.filter((part) => ruleset?.[part.key]?.on === true);
}

// Whether the Ruleset scores the box office and nothing else. A contract 3 file
// lists no Scoring categories, because the box office was the only one.
export function scoresBoxOfficeAlone(ruleset) {
  return Object.entries(ruleset ?? {}).every(([name, setting]) => (
    typeof setting?.on !== 'boolean' || setting.on === (name === 'box_office')
  ));
}

export function scoresBoxOffice(ruleset) {
  return scoresBoxOfficeAlone(ruleset) || ruleset.box_office.on;
}

// The scored parts to show, an awards body's only once it has nominated a Movie
// on the Board. `rows` are Board rows, each with its `scoreParts`.
export function partsShown(ruleset, rows) {
  return partsScored(ruleset).filter((part) => (
    !part.award || rows.some((row) => row.scoreParts[part.key] !== null)
  ));
}

function valueOn(series, date) {
  const days = Object.keys(series ?? {}).filter((day) => day <= date).sort();
  return days.length ? series[days.at(-1)] : null;
}

// What each scored part gives a Movie. Null for a part it has nothing in, and
// for every part until it opens.
export function partsToDate(campaign, movie) {
  const opened = (movie.score_td ?? null) !== null;
  return Object.fromEntries(partsScored(campaign.ruleset).map(({ key }) => (
    [key, opened ? valueOn(movie.score_parts?.[key], campaign.latest_date) : null]
  )));
}

// One awards body's Awards for a Movie, wins first. An Award announced after
// the latest date is left out, since the Score does not count it yet.
export function awardsToDate(campaign, measured, body) {
  const latest = campaign.latest_date;
  return (measured?.awards ?? [])
    .filter((award) => award.body === body && award.nominated_on <= latest)
    .map((award) => ({
      category: award.category,
      nominee: award.nominee,
      won: Boolean(award.won_on) && award.won_on <= latest,
    }))
    .sort((a, b) => Number(b.won) - Number(a.won));
}

function counted(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function awardCounts(awards) {
  const wins = awards.filter((award) => award.won).length;
  const nominations = counted(awards.length, 'nomination');
  return wins ? `${nominations}, ${counted(wins, 'win')}` : nominations;
}
