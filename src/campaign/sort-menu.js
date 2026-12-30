// The sorts a Campaign's menu offers, shared by its cards and both tables.
//
// `column` is the Tabulator field a sort orders by and `cardField` the card row
// field. The week sort has no fixed column: it follows the latest week.

const RELEASE = {
  key: 'release', label: 'Released', column: 'releaseDate', cardField: 'releaseDate',
  asc: 'oldest', desc: 'newest', ascFirst: true,
};
const WEEK = { key: 'week', label: 'This week', column: null, cardField: 'thisWeek' };

export const BOX_OFFICE_SORTS = [
  RELEASE,
  { key: 'profit', label: 'Profit', column: 'profitTd', cardField: 'profitTd' },
  { key: 'roi', label: 'ROI', column: 'roi', cardField: 'roi' },
  WEEK,
  { key: 'lb', label: 'Letterboxd', column: 'rating_letterboxd', cardField: 'ratingLetterboxd' },
];

export function sortsFor(board) {
  if (board.boxOfficeAlone) return BOX_OFFICE_SORTS;

  const rated = board.parts.filter((part) => part.source).map((part) => ({
    key: part.key,
    label: part.label,
    column: `rating_${part.source}`,
    cardField: `rating_${part.source}`,
  }));
  return [
    RELEASE,
    { key: 'score', label: 'Score', column: 'scoreTd', cardField: 'scoreTd' },
    WEEK,
    ...rated,
  ];
}

// A menu entry's id is its sort's key and direction, as `score_desc`. Null for
// the default order and for a sort this Campaign does not offer.
export function sortById(sorts, id) {
  const [, key, dir] = /^(.+)_(asc|desc)$/.exec(id) ?? [];
  const sort = sorts.find((candidate) => candidate.key === key);
  return sort ? { ...sort, dir } : null;
}

const item = (id, text) => (
  `<li><button class="dropdown-item" type="button" data-sort="${id}">${text}</button></li>`
);

// `weekly` is what the default order's weeks count.
export function sortMenuMarkup(sorts, weekly = 'gross') {
  const entries = sorts.flatMap(({ key, label, asc = 'lowest', desc = 'highest', ascFirst }) => {
    const up = item(`${key}_asc`, `${label} &uarr; (${asc})`);
    const down = item(`${key}_desc`, `${label} &darr; (${desc})`);
    return ascFirst ? [up, down] : [down, up];
  });
  return [
    item('default', `Default (wkly ${weekly})`),
    '<li><hr class="dropdown-divider"></li>',
    ...entries,
  ].join('');
}
