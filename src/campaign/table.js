// The two Tabulator instances behind the compact and detailed views.
//
// Row data comes from `table-rows.js`, which is where the reshaping and the
// sorting rules are tested. The formatters, the week and day columns and the
// sort orders come from `shared/table-columns.js`, which knows nothing about a
// League, the ratings group among them (#162). What lives here is the
// Campaign's own columns over them: the Movie title with its badge and Pick
// glyph, and the financials.
// Tabulator itself is a CDN global.

import { detailTrigger, mountDetails } from '../shared/details.js';
import { escapeHtml, fmtPoints } from '../shared/format.js';
import { MOVIE_LINK_CLASS, guardMovieLinks, movieUrl } from '../shared/location.js';
import {
  BASE_TABLE_OPTIONS,
  GROSS_WEEKS,
  SCORE_WEEKS,
  buildSortMap,
  compactWeekColumn,
  defaultSort,
  fitGroup,
  makeExpandableGroup,
  moneyCell,
  pointsCell,
  ratingColumns,
  ratingIcon,
  ratingsGroup,
  releaseDateCell,
  roiCell,
  roundedRoiCell,
  signedMoneyCell,
  weekGroup,
} from '../shared/table-columns.js';

import { pickOrSeasonIcon, userBadge } from '../shared/icons.js';
import { oscarNameClass, oscarTrophy } from '../shared/oscar-marker.js';
import { RATING_SOURCES } from '../shared/ratings.js';
import { breakdownMarkup } from '../shared/score-breakdown.js';
import {
  collectDailyDates,
  collectWeekKeys,
  compactRows,
  detailedRows,
  groupDatesByWeek,
  seriesFields,
} from './table-rows.js';

// Both views are the same table with different columns, and the Movies page's
// two are the same table again, so anything a reader would notice switching
// between any of them (where the header sits, whether a row can be picked, how
// the columns are rendered) is the shared base
// (`shared/table-columns.js`). What is left here is this page's own: how many
// rows a page offers.
const TABLE_OPTIONS = {
  ...BASE_TABLE_OPTIONS,
  paginationSizeSelector: [10, 25, 50, 100, true],
};

// ── Shared columns ────────────────────────────────────────────────────────

// The title is the way into the Movie's own page (#63), in both views. A real
// anchor rather than a row-click handler, so the address can be copied, opened
// in a tab and read by a screen reader as the link it is. The badge and the
// Pick glyph stay outside it: they are the League's reading of the Movie, and
// the link is to the Movie itself.
function titleColumn(colorMap, widths) {
  return {
    title: 'Movie',
    field: 'title',
    frozen: true,
    ...widths,
    cssClass: 'col-movie-title',
    formatter(cell) {
      const row = cell.getRow().getData();
      const href = escapeHtml(movieUrl(row.imdbId));
      return userBadge(row.userId, row.username, colorMap)
        + pickOrSeasonIcon(row.pickType, row.season)
        + `<a class="${MOVIE_LINK_CLASS}" href="${href}">`
        + `<span class="${`movie-title-text ${oscarNameClass(row.oscars)}`.trim()}">`
        + `${escapeHtml(cell.getValue())}</span></a>`
        + oscarTrophy(row.title, row.oscars);
    },
    // The trophy opens details of its own. Tabulator skips an empty tooltip but
    // draws a box for `false`.
    tooltip: (event, cell) => (
      event.target?.closest?.('.oscar-trophy') ? '' : cell.getValue()
    ),
  };
}

function releasedColumn(widths) {
  return {
    title: 'Released',
    field: 'releaseDate',
    ...widths,
    // A string sort, which is why an undated Movie carries the literal 'TBA'
    // rather than a null: it has to sort somewhere.
    sorter: 'string',
    formatter: releaseDateCell,
  };
}

// ── Detailed table ────────────────────────────────────────────────────────

function breakevenTooltip(board) {
  return `Breakeven (${board.breakevenMultiplier} × production budget)`;
}

function financialColumns(board) {
  return [
    {
      title: 'B/E',
      field: 'breakeven',
      cssClass: 'week-sep',
      hozAlign: 'right',
      minWidth: 80,
      headerTooltip: breakevenTooltip(board),
      formatter: moneyCell,
      sorter: 'number',
    },
    {
      title: 'Gross TD',
      field: 'grossTd',
      hozAlign: 'right',
      minWidth: 95,
      formatter: moneyCell,
      sorter: 'number',
    },
    {
      title: 'Profit TD',
      field: 'profitTd',
      hozAlign: 'right',
      minWidth: 95,
      formatter: signedMoneyCell,
      sorter: 'number',
    },
    {
      title: 'ROI',
      field: 'roi',
      hozAlign: 'right',
      minWidth: 80,
      headerTooltip: 'Return on Investment: (gross − breakeven) / breakeven',
      formatter: roiCell,
      sorter: 'number',
    },
  ];
}

const weekCounts = (board) => (board.boxOfficeAlone ? GROSS_WEEKS : SCORE_WEEKS);

const hide = (column) => ({ ...column, visible: false });

// A group that opens on its first column, with `behind` under its expander.
function collapsedGroup(title, first, behind, tableRef) {
  return makeExpandableGroup(
    title,
    [{ ...first, cssClass: 'week-sep' }, ...behind.map(hide)],
    behind.map((column) => column.field),
    tableRef,
    false,
  );
}

function scoreGroup(board, tableRef) {
  const points = (title, field) => ({
    title, field, hozAlign: 'right', minWidth: 95, formatter: pointsCell, sorter: 'number',
  });

  const partColumn = (part) => {
    const column = {
      ...points(part.heading ?? part.label, `part_${part.key}`),
      headerTooltip: part.label,
    };
    if (!part.source) return column;
    const source = RATING_SOURCES.find((candidate) => candidate.key === part.source);
    return { ...column, headerTooltip: `${part.label} points`, titleFormatter: () => ratingIcon(source) };
  };

  const behind = board.parts.map(partColumn);
  if (board.boxOfficeScored) {
    behind.unshift({ ...points('Profit', 'profitTd'), formatter: signedMoneyCell });
  }

  return collapsedGroup('Score', points('Score', 'scoreTd'), behind, tableRef);
}

function financialsGroup(board, tableRef) {
  const { breakeven, grossTd, roi } = Object.fromEntries(
    financialColumns(board).map(({ cssClass, ...column }) => [column.field, column]),
  );
  // Wide enough for the group's title and its expander.
  const gross = { ...grossTd, minWidth: 120 };
  if (!board.boxOfficeScored) {
    return { title: 'Financials', columns: [{ ...gross, cssClass: 'week-sep' }] };
  }
  return collapsedGroup('Financials', gross, [breakeven, roi], tableRef);
}

function scoredRatings(board) {
  return board.parts.filter((part) => part.source).map((part) => part.source);
}

function detailedGroups(board, rows, tableRef) {
  if (board.boxOfficeAlone) {
    return [
      ratingsGroup(tableRef),
      { title: 'Financials', columns: financialColumns(board) },
    ].map((group) => fitGroup(group, rows));
  }
  const rated = scoredRatings(board);
  return [
    scoreGroup(board, tableRef),
    financialsGroup(board, tableRef),
    ratingsGroup(tableRef, rated.length ? rated : undefined),
  ].map((group) => fitGroup(group, rows));
}

export function buildDetailedTable(board, colorMap) {
  const rows = detailedRows(board);
  const { weekly, daily } = seriesFields(board);
  const weekKeys = collectWeekKeys(board.rows || [], weekly);
  const dates = collectDailyDates(board.rows || [], daily);
  const counts = weekCounts(board);
  const datesByWeek = groupDatesByWeek(dates);

  const tableRef = { current: null };

  const columns = [
    titleColumn(colorMap, { minWidth: 230 }),
    releasedColumn({ minWidth: 110 }),
    ...detailedGroups(board, rows, tableRef),
  ];

  // Newest week leftmost, so the columns a reader wants are the ones they land
  // on rather than the ones they have to scroll to.
  const hasWeekColumns = dates.length > 0 && weekKeys.length > 0;
  if (hasWeekColumns) {
    const newestFirst = weekKeys.slice().reverse();
    columns.push({
      title: `Weekly ${counts.label}`,
      columns: newestFirst.map(
        (key, index) => weekGroup(key, index === 0, datesByWeek, tableRef, counts),
      ),
    });
  }

  // Every sort below has to name a column that exists, so an unbuilt week group
  // takes its sorts with it.
  const sortableWeeks = hasWeekColumns ? weekKeys : [];
  const initialSort = defaultSort(sortableWeeks);

  // `movie-table` is part of the markup contract both pages carry: the element
  // a Tabulator instance is built into, and what the id-keyed table rules in
  // the stylesheet name.
  const table = new Tabulator('#movie-table', {
    ...TABLE_OPTIONS,
    data: rows,
    columns,
    initialSort,
  });

  guardMovieLinks('movie-table');
  mountDetails();

  tableRef.current = table;

  return { table, initialSort, sortMap: buildSortMap(sortableWeeks, initialSort) };
}

// ── Compact table ─────────────────────────────────────────────────────────

function compactFinancialColumns() {
  return [
    {
      title: 'B/E',
      field: 'breakeven',
      hozAlign: 'right',
      width: 88,
      minWidth: 76,
      formatter: moneyCell,
      sorter: 'number',
    },
    {
      title: 'Total Profit',
      field: 'profitTd',
      hozAlign: 'right',
      width: 110,
      minWidth: 96,
      formatter: signedMoneyCell,
      sorter: 'number',
    },
    {
      title: 'ROI',
      field: 'roi',
      hozAlign: 'right',
      width: 84,
      minWidth: 72,
      formatter: roundedRoiCell,
      sorter: 'number',
    },
  ];
}

function scoreCell(cell) {
  const { title, breakdown, scoreTd } = cell.getRow().getData();
  const figure = pointsCell(cell);
  if (!breakdown) return figure;
  return detailTrigger(figure, breakdownMarkup(title, breakdown), {
    label: `Score ${fmtPoints(scoreTd)}, show the breakdown`,
    className: 'score-trigger',
  });
}

// The Ratings are hidden, there only for the sort menu to order by.
function compactScoreColumns(board) {
  return [
    {
      title: 'Score',
      field: 'scoreTd',
      hozAlign: 'right',
      width: 110,
      minWidth: 96,
      formatter: scoreCell,
      sorter: 'number',
    },
    ...ratingColumns(scoredRatings(board)).filter((column) => column.visible).map(hide),
  ];
}

export function buildCompactTable(board, colorMap) {
  const rows = compactRows(board);
  const weekKeys = collectWeekKeys(board.rows || [], seriesFields(board).weekly);
  const newestFirst = weekKeys.slice().reverse();

  const weekColumns = newestFirst.map((key) => compactWeekColumn(key, weekCounts(board)));

  const columns = [
    titleColumn(colorMap, { width: 224, minWidth: 184 }),
    releasedColumn({ width: 112, minWidth: 104 }),
    ...(board.boxOfficeAlone ? compactFinancialColumns() : compactScoreColumns(board)),
    ...weekColumns,
  ];

  // The same default order as the detailed view, so switching between the two
  // does not reshuffle the page under the reader.
  const initialSort = defaultSort(weekKeys);

  const table = new Tabulator('#movie-table', {
    ...TABLE_OPTIONS,
    data: rows,
    columns,
    initialSort,
  });

  guardMovieLinks('movie-table');
  mountDetails();

  return { table, initialSort, sortMap: buildSortMap(weekKeys, initialSort) };
}
