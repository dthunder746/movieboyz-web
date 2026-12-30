// One Campaign's draft, publishable under two Rulesets. Its Score order and its
// Profit order differ on every surface.

const MILLION = 1e6;

const BOUNDARIES = { WINTER: '2027-01-01', SUMMER: '2027-05-01', FALL: '2027-09-01' };

export const BOX_OFFICE_ONLY = {
  season_boundaries: BOUNDARIES,
  box_office: { on: true },
  metacritic: { on: false, baseline: 60 },
  oscars: { on: false },
  diminishing_returns: { on: false },
};

export const RULES_2027 = {
  season_boundaries: BOUNDARIES,
  box_office: { on: true },
  metacritic: { on: true, baseline: 60 },
  oscars: { on: true },
  diminishing_returns: { on: true },
};

// `parts` and `profit` are in millions. As the processor does, a Movie with no
// diminishing returns publishes a 0 for them.
function movie(id, title, {
  user = null, type = null, pick = null, season = 'WINTER', released = '2027-02-01',
  breakeven = 100, profit = null, rating = null, parts = {}, awards = [],
}) {
  return { id, title, user, type, pick, season, released, breakeven, profit, rating, parts, awards };
}

export const MOVIES = [
  movie('tt1', 'Alpha', { user: 'ann', type: 'seasonal', pick: 1, profit: 300, rating: 45, parts: { metacritic: -150 } }),
  movie('tt2', 'Bravo', { user: 'bo', type: 'seasonal', pick: 2, profit: 50, breakeven: 50, rating: 88, parts: { metacritic: 280 } }),
  movie('tt3', 'Charlie', { user: 'ann', type: 'seasonal', pick: 3, profit: 100, rating: 70, parts: { metacritic: 100 } }),
  movie('tt4', 'Delta', { user: 'bo', type: 'seasonal', pick: 4, profit: 120, rating: 62, parts: { metacritic: 20 } }),
  movie('tt5', 'Echo', { profit: 200, rating: 40, parts: { metacritic: -200 } }),
  movie('tt6', 'Foxtrot', { profit: 10, rating: 90, parts: { metacritic: 300 } }),
  movie('tt7', 'Golf', { released: '2027-04-20' }),
  movie('tt8', 'Hotel', {
    user: 'ann', type: 'hit', pick: 5, season: 'SUMMER', released: '2027-05-02',
    profit: 1000, rating: 80, parts: { metacritic: 200, diminishing_returns: -100 },
  }),
  movie('tt9', 'India', {
    user: 'bo', type: 'bomb', pick: 6, season: 'FALL', released: '2027-09-03', profit: -50, rating: 30,
    parts: { metacritic: -300 },
  }),
];

export function sampleMovie(id, title, overrides) {
  return movie(id, title, overrides);
}

function published(entry, ruleset) {
  const day = entry.released;
  const parts = ruleset.box_office.on && entry.profit !== null ? { box_office: entry.profit } : {};
  for (const [key, value] of Object.entries({ diminishing_returns: 0, ...entry.parts })) {
    if (ruleset[key]?.on) parts[key] = value;
  }
  const score = entry.profit === null
    ? null
    : Object.values(parts).reduce((sum, value) => sum + value, 0) * MILLION;

  return {
    imdb_id: entry.id,
    title: entry.title,
    release_date: day,
    season: entry.season,
    budget: null,
    breakeven: entry.breakeven * MILLION,
    user_id: entry.user,
    pick_type: entry.type,
    draft_pick: entry.pick,
    score: score === null ? {} : { [day]: score },
    score_parts: Object.fromEntries(
      Object.entries(parts).map(([key, value]) => [key, { [day]: value * MILLION }]),
    ),
    score_td: score,
    profit_td: ruleset.box_office.on && entry.profit !== null ? entry.profit * MILLION : null,
  };
}

export function sampleCampaign(ruleset, movies = MOVIES) {
  return {
    contract_version: 4,
    league_slug: 'movieboyz',
    league_name: 'MovieBoyz',
    year: 2027,
    latest_date: '2027-12-01',
    latest_profit_date: '2027-12-01',
    ruleset,
    roster: [{ user_id: 'ann', username: 'Ann' }, { user_id: 'bo', username: 'Bo' }],
    users: [],
    movies: movies.map((entry) => published(entry, ruleset)),
  };
}

export function sampleSlices(movies = MOVIES) {
  return [{
    release_year: 2027,
    latest_date: '2027-12-01',
    movies: movies.map((entry) => ({
      imdb_id: entry.id,
      gross_td: entry.profit === null ? null : (entry.profit + entry.breakeven) * MILLION,
      ratings: { metacritic: { score: entry.rating } },
      awards: entry.awards,
    })),
  }];
}
