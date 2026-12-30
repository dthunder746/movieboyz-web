// The League's card: what one Movie looks like on the Campaign's card view.
//
// The grid itself, the sparkline, the week table, the link the title wears and
// every pointer gesture are the shared card view's (`shared/cards.js`).
// What is here is the markup a League puts in a card, ROI meter and all, and
// the rows it is drawn from. The `buildCards` exported here keeps the name the
// page always called, and hands the League markup to the shared `buildCards`,
// imported below as `buildSharedCards` so the two never read as one.
//
// The arithmetic behind the visuals lives in `table-rows.js` (`cardRows`,
// `compareCards`, `roiMeter`).

import {
  colorClass,
  escapeHtml,
  fmt,
  fmtPoints,
  formatFullDate,
  ratingColorClass,
} from '../shared/format.js';
import {
  buildCards as buildSharedCards,
  movieTitleLink,
  plotButton,
  scoreWeekTable,
  weekTable,
  weeklyModule,
  weeklyScoreModule,
} from '../shared/cards.js';

import { mountDetails } from '../shared/details.js';
import { pickOrSeasonIcon, userBadge } from '../shared/icons.js';
import { ratingIconUrl } from '../shared/location.js';
import { oscarNameClass, oscarTrophy } from '../shared/oscar-marker.js';
import { LETTERBOXD_ICON, RATING_SOURCES } from '../shared/ratings.js';
import { scoreTrigger } from '../shared/score-breakdown.js';
import {
  cardRows,
  collectWeekKeys,
  compareCards,
  roiMeter,
  seriesFields,
} from './table-rows.js';

const UNHELD_COLOR = '#6c757d';

// The badge ships with the site (`public/letterboxd.svg`), so the card makes
// no request to a third party for it. Built per render rather than held as a
// constant, because the address hangs off the site root and only the document
// knows where that is (#167).
function ratingChip(score, icon, label, text) {
  return `<span class="rating-chip ${ratingColorClass(score)}">`
    + `<img class="rating-icon" src="${ratingIconUrl(icon)}" alt="${label}" width="14" height="14">`
    + `${text}</span>`;
}

// ── The ROI meter ─────────────────────────────────────────────────────────

// The geometry comes from `roiMeter`; this is only where it goes. The tick is
// break-even and the cap is the +100% mark, both fixed in the CSS, so the only
// thing driven from here is how far each fill reaches.
function roiMeterMarkup(roi) {
  const meter = roiMeter(roi);
  if (!meter) return '';

  const breakout = meter.breakoutPct !== null
    ? `<span class="roi-over" style="width:${meter.breakoutPct.toFixed(1)}%"></span>`
    : '';

  return '<div class="roi-meter">'
    + '<div class="roi-bar">'
    + `<span class="roi-bar-fill ${meter.positive ? 'pos' : 'neg'}"`
    + ` style="width:${meter.fillPct.toFixed(1)}%"></span>`
    + '</div>'
    + '<span class="roi-tick"></span>'
    + '<span class="roi-cap"></span>'
    + breakout
    + '<div class="roi-scale">'
    + '<span class="s-min">-100%</span>'
    + '<span class="s-be">break-even</span>'
    + '<span class="s-max">+100%</span>'
    + '</div>'
    + '</div>';
}

// ── The card ──────────────────────────────────────────────────────────────

// What a card shows where the box office is all its Campaign scores: Profit, ROI
// and Letterboxd, over gross by week.
function boxOfficeFace(row, color) {
  const profit = row.profitTd === null ? '—' : fmt(row.profitTd);
  const profitClass = row.profitTd === null ? 'text-neu' : colorClass(row.profitTd);

  const roiChip = row.roi === null ? ''
    : `<span class="roi-chip ${colorClass(row.roi)}">`
      + `${row.roi > 0 ? '+' : ''}${Math.round(row.roi)}%</span>`;

  const letterboxd = row.ratingLetterboxd;
  const rating = letterboxd === null ? ''
    : ratingChip(letterboxd, LETTERBOXD_ICON, 'Letterboxd', (letterboxd / 20).toFixed(1));

  return {
    hero: `<span class="hero-profit ${profitClass}">${profit}</span>${roiChip}${rating}`,
    meta: row.breakeven ? `  ·  B/E ${fmt(row.breakeven)}` : '',
    bar: roiMeterMarkup(row.roi),
    spark: weeklyModule(row.weeks, color, row.thisWeek),
    rankedOn: 'Profit',
    weeks: weekTable(row.weeks),
  };
}

// What a card shows otherwise: Score and the Ratings that are scored, over Score
// by week.
function scoreFace(row, color, parts) {
  const figure = row.scoreTd === null
    ? '<span class="hero-profit text-neu">—</span>'
    : `<span class="hero-profit ${colorClass(row.scoreTd)}">${fmtPoints(row.scoreTd)}</span>`;

  const ratings = parts.filter((part) => part.source).map((part) => {
    const score = row[`rating_${part.source}`];
    if (score === null) return '';
    const { icon, display } = RATING_SOURCES.find((source) => source.key === part.source);
    return ratingChip(score, icon, part.label, display(score));
  });

  return {
    hero: scoreTrigger(figure, row) + ratings.join(''),
    meta: '',
    bar: '',
    spark: weeklyScoreModule(row.weeks, color, row.thisWeek),
    rankedOn: 'Score',
    weeks: scoreWeekTable(row.weeks),
  };
}

function cardMarkup(row, colorMap, isSelected, board) {
  const unheld = row.userId === null || row.userId === undefined;
  const color = unheld ? UNHELD_COLOR : (colorMap[row.userId] || '#888');
  const holder = unheld ? 'Unowned' : row.username;
  const opened = row.releaseDate === 'TBA' ? 'TBA' : formatFullDate(row.releaseDate);
  const face = board.boxOfficeAlone
    ? boxOfficeFace(row, color)
    : scoreFace(row, color, board.parts);

  // Rank is over the whole Board, so it stays put as the toolbar is worked. A
  // Movie with no published figure has no rank and the line is left out.
  const rankLine = row.rank
    ? `<div class="extra-rank">${face.rankedOn} rank <strong>#${row.rank}</strong> of ${row.rankTotal}</div>`
    : '';

  return `<div class="movie-card${isSelected ? ' is-selected' : ''}${unheld ? ' is-unowned' : ''}"`
    + ` data-imdb-id="${escapeHtml(row.imdbId)}" style="--owner:${color}">`
    + '<div class="movie-card-header">'
    + '<div class="movie-card-title">'
    + pickOrSeasonIcon(row.pickType, row.season)
    + movieTitleLink(
      row.imdbId,
      `<span class="${`movie-title-text ${oscarNameClass(row.oscars)}`.trim()}">${escapeHtml(row.title)}</span>`,
    )
    + oscarTrophy(row.title, row.oscars)
    + '</div>'
    + userBadge(row.userId, row.username, colorMap)
    + plotButton()
    + '</div>'
    + `<div class="movie-card-meta">${escapeHtml(holder)}  ·  Opened ${opened}${face.meta}</div>`
    + `<div class="movie-card-hero">${face.hero}</div>`
    + face.bar
    + (face.spark ? `<div class="movie-card-spark">${face.spark}</div>` : '')
    + '<div class="movie-card-extra d-none">'
    + rankLine
    + face.weeks
    + '</div>'
    + '</div>';
}

export function buildCards(board, colorMap, selection, visibleIds, sortField, sortDir) {
  const weekKeys = collectWeekKeys(board.rows || [], seriesFields(board).weekly);

  mountDetails();

  return buildSharedCards({
    rows: cardRows(board),
    compare: (field, direction) => compareCards(field, direction, weekKeys),
    cardMarkup: (row, isSelected) => cardMarkup(row, colorMap, isSelected, board),
    selection,
    visibleIds,
    sortField,
    sortDir,
  });
}
