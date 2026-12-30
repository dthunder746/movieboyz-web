// The draft order for one Season: every slot, in the order it was taken.
//
// Ported from the old site's `js/draft/picks-table.js`. The cells the swap
// animation writes into carry a class rather than being found by position, which
// is the one change to the markup and is explained where the page uses them.

import { escapeHtml, fmt, fmtPct, fmtPoints, colorClass } from '../shared/format.js';
import { markedTitle, movieTitleLink } from '../shared/cards.js';
import { pickIcon, userBadge } from '../shared/icons.js';
import { scoreTrigger } from '../shared/score-breakdown.js';

import { SEASON_LABEL } from './board.js';
import { picksForDraft } from './season-helpers.js';
import {
  isYearTab,
  lockedOnBoard,
  scoreRanksEverySeason,
  yearLongPicks,
  YEAR_TAB,
  YEAR_TAB_LABEL,
} from './year-picks.js';

const DASH = '<span class="text-neu">—</span>';

function rankTip(view) {
  return `${view.boxOfficeAlone ? 'Profit' : 'Score'} rank within the movie's release season`;
}

function figure(value, format) {
  if (value == null) return DASH;
  return `<span class="${colorClass(value)}">${format(value)}</span>`;
}

function roiCell(profit, breakeven) {
  if (profit == null || breakeven == null || breakeven === 0) {
    return DASH;
  }
  return figure((profit / breakeven) * 100, fmtPct);
}

function rankCell(rank) {
  if (rank == null) return DASH;
  return `<span class="text-neu">#${rank}</span>`;
}

// The figures between a Pick's name and its rank. `draft-part` marks the ones a
// small screen drops.
function figureColumns(view) {
  const profit = { heading: 'Profit', cell: (pick) => figure(pick.profitTd, fmt) };

  if (view.boxOfficeAlone) {
    return [
      {
        heading: 'B/E',
        className: 'text-end',
        cell: (pick) => (pick.breakeven != null ? fmt(pick.breakeven) : DASH),
      },
      { ...profit, className: 'text-end cell-profit' },
      {
        heading: 'ROI',
        className: 'text-end cell-roi',
        cell: (pick) => roiCell(pick.profitTd, pick.breakeven),
      },
    ];
  }

  return [
    {
      heading: 'Score',
      className: 'text-end scorecard-score',
      cell: (pick) => scoreTrigger(figure(pick.scoreTd, fmtPoints), pick),
    },
    ...(view.boxOfficeScored
      ? [{ ...profit, className: 'text-end cell-profit draft-part', headClass: 'text-end draft-part' }]
      : []),
    ...view.parts.map((part) => ({
      heading: part.heading ?? part.label,
      tip: part.heading ? part.label : '',
      className: 'text-end draft-part',
      headClass: 'text-end draft-part',
      cell: (pick) => figure(pick.scoreParts[part.key], fmtPoints),
    })),
  ];
}

function titleHtml(pick, view) {
  if (view.boxOfficeAlone) {
    return `<span class="draft-pick-title">${movieTitleLink(pick.imdbId, escapeHtml(pick.title))}</span>`;
  }
  return `<span class="draft-pick-title scorecard-movie-name">${markedTitle(pick)}</span>`;
}

// An emptied slot. It keeps its place in the draft order so it can be filled
// again, which is why it renders as a row rather than disappearing.
function ghostRow(slot, columns, colorMap, tab) {
  const titleAttr = slot.clearedTitle ? ` title="Cleared: ${escapeHtml(slot.clearedTitle)}"` : '';
  const seasonCell = isYearTab(tab) ? `<td>${DASH}</td>` : '';

  return `<tr class="draft-row-ghost draft-row-swappable" data-kind="slot-ghost"
      data-user="${escapeHtml(slot.userId ?? '')}"
      data-pick-type="${escapeHtml(slot.pickType ?? '')}"
      data-draft-pick="${escapeHtml(slot.draftPick ?? '')}"
      data-cleared-imdb="${escapeHtml(slot.clearedImdbId ?? '')}"${titleAttr}>
      <td class="text-end">${slot.draftPick}</td>
      <td>${userBadge(slot.userId, slot.username, colorMap)}<span class="draft-row-ghost-label">— cleared —</span></td>
      ${seasonCell}
      ${columns.map(({ className }) => `<td class="${className}">${DASH}</td>`).join('\n      ')}
      <td class="text-end">${DASH}</td>
      <td class="cell-clear"></td>
    </tr>`;
}

// One slot. Whether it is locked is the board's reading of the Pick rather than
// the Pick itself: a hit is frozen on the Winter board and editable on the year
// tab, and it is the same row both times (`year-picks.js`).
function pickRow(pick, view, columns, ranks, colorMap, tab) {
  const locked = lockedOnBoard(pick, tab);

  const classes = locked
    ? 'draft-row-dimmed draft-row-locked'
    : 'draft-row-swappable';

  const clearCell = locked
    ? '<td class="cell-clear"></td>'
    : '<td class="cell-clear"><button type="button" class="draft-clear-pick" aria-label="Clear pick">×</button></td>';

  // The Season the Movie opens in, which is the one thing about a year-long
  // Pick the Winter board cannot show: that board is already a Season.
  const seasonCell = isYearTab(tab)
    ? `<td class="cell-season"><span class="text-neu">${escapeHtml(SEASON_LABEL[pick.season] || pick.season || '—')}</span></td>`
    : '';

  return `<tr class="${classes}" data-imdb="${escapeHtml(pick.imdbId)}"
      data-user="${escapeHtml(pick.userId ?? '')}"
      data-pick-type="${escapeHtml(pick.pickType ?? '')}" data-kind="slot">
      <td class="text-end">${pick.draftPick}</td>
      <td class="cell-title" title="${escapeHtml(pick.title)}">${userBadge(pick.userId, pick.username, colorMap)}${pickIcon(pick.pickType, pick.season)}${titleHtml(pick, view)}</td>
      ${seasonCell}
      ${columns.map(({ className, cell }) => `<td class="${className}">${cell(pick)}</td>`).join('\n      ')}
      <td class="text-end" title="${rankTip(view)}">${rankCell(ranks[pick.imdbId])}</td>
      ${clearCell}
    </tr>`;
}

function columnHeader({ heading, headClass = 'text-end', tip }) {
  return `<th class="${headClass}"${tip ? ` title="${tip}"` : ''}>${heading}</th>`;
}

// The card both tables are drawn in. They differ in their heading, in what the
// `#` column's tooltip says and in whether they carry a Season column, which
// the tab answers, and in nothing else, so they share the markup.
function tableCard(rowsHtml, view, columns, { heading, pickTip, tab }) {
  const seasonHeader = isYearTab(tab) ? '<th>Season</th>' : '';
  const pickTipAttr = pickTip ? ` title="${pickTip}"` : '';

  return `<div class="info-tab-card draft-picks-card">
    <div class="draft-unpicked-header">${heading}</div>
    <div class="draft-picks-wrap">
      <table class="draft-picks-table">
        <thead><tr>
          <th class="text-end"${pickTipAttr}>#</th>
          <th>Movie</th>
          ${seasonHeader}
          ${columns.map(columnHeader).join('\n          ')}
          <th class="text-end" title="${rankTip(view)}">Rank</th>
          <th class="cell-clear" aria-hidden="true"></th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  </div>`;
}

export function buildPicksTable(view, season, colorMap, mountEl) {
  if (!mountEl) return;

  const picks = picksForDraft(view, season);
  if (!picks.length) {
    mountEl.innerHTML = '<p class="draft-empty">Draft hasn’t happened yet — check back after the picks are made.</p>';
    return;
  }

  // A Pick is ranked against the Season its Movie opened in, which is not
  // always the Season it was drafted in: a `hit` sits on the Winter board
  // whenever its film comes out. One lookup over all three answers that,
  // because a Movie is in exactly one of them.
  const ranks = scoreRanksEverySeason(view);
  const columns = figureColumns(view);

  const rows = picks
    .map((pick) => (pick.ghost
      ? ghostRow(pick, columns, colorMap, season)
      : pickRow(pick, view, columns, ranks, colorMap, season)))
    .join('');

  mountEl.innerHTML = tableCard(rows, view, columns, {
    heading: `${SEASON_LABEL[season] || season} Draft Order`,
    pickTip: '',
    tab: season,
  });
}

// The year tab's board: the ten Picks that are not bound to a Season, hits then
// bombs, each carrying the Season its Movie opens in (#89). The `#` column is
// still the Winter draft pick, which is where all ten were taken, and it is
// only unique within that draft: pick 7 exists on all three boards.
export function buildYearPicksTable(view, colorMap, mountEl) {
  if (!mountEl) return;

  // The page does not call this with an empty board: `renderYearTab` answers
  // that case for the whole page before it gets here.
  const picks = yearLongPicks(view);

  const ranks = scoreRanksEverySeason(view);
  const columns = figureColumns(view);

  const rows = picks
    .map((pick) => (pick.ghost
      ? ghostRow(pick, columns, colorMap, YEAR_TAB)
      : pickRow(pick, view, columns, ranks, colorMap, YEAR_TAB)))
    .join('');

  mountEl.innerHTML = tableCard(rows, view, columns, {
    heading: `${YEAR_TAB_LABEL} — Winter Draft`,
    pickTip: 'Winter draft pick number',
    tab: YEAR_TAB,
  });
}
