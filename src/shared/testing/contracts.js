// Runs one suite against both contracts the site reads. A suite types its
// artifact in contract 3's shape and passes it through `publish`, which returns
// it as that contract would publish it for a League scoring the box office alone.

function byChange(series) {
  const recorded = {};
  let previous;
  for (const date of Object.keys(series).sort()) {
    if (series[date] !== previous) recorded[date] = series[date];
    previous = series[date];
  }
  return recorded;
}

function movieOn4({ profit, ...movie }) {
  if (profit === undefined) return movie;
  return {
    ...movie,
    score: byChange(profit),
    score_parts: { box_office: byChange(profit) },
    score_td: movie.profit_td ?? null,
  };
}

function userOn4({ profit, ...user }) {
  if (profit === undefined) return user;
  const noBonus = Object.fromEntries(Object.keys(profit).map((date) => [date, 0]));
  return { ...user, slate_score: profit, watch_bonus: noBonus };
}

function campaignOn4(campaign) {
  return {
    ...campaign,
    contract_version: 4,
    movies: (campaign.movies ?? []).map(movieOn4),
    users: (campaign.users ?? []).map(userOn4),
  };
}

function landingOn4(landing) {
  return {
    ...landing,
    contract_version: 4,
    all_time: landing.all_time.map(({ profit, ...row }) => (
      profit === undefined ? row : { ...row, score: profit }
    )),
  };
}

export const CAMPAIGN_CONTRACTS = [
  { contract: 'contract 3', publish: (campaign) => campaign },
  { contract: 'contract 4', publish: campaignOn4 },
];

export const LANDING_CONTRACTS = [
  { contract: 'contract 3', publish: (landing) => landing },
  { contract: 'contract 4', publish: landingOn4 },
];
