// The markup of one year's Standings, as an expanded card shows them. Pure: no
// DOM.

import {
  colorClass, escapeHtml, fmt, fmtPct, fmtPoints,
} from '../shared/format.js';
import { buildColorMap } from '../shared/palettes.js';
import { partFigure, partHeading } from '../shared/total-parts.js';

import { buildYearStandings } from './standings.js';

function userCell(row, colorMap) {
  const color = colorMap[row.userId] || '#888';

  return '<td class="league-user">'
    + `<span class="owner-dot" style="background:${escapeHtml(color)}"></span>`
    + escapeHtml(row.username)
    + '</td>';
}

function profitRow(row, colorMap) {
  return '<tr>'
    + `<th scope="row" class="league-rank">${row.rank}</th>`
    + userCell(row, colorMap)
    + `<td class="league-num">${escapeHtml(fmt(row.slateProfit))}</td>`
    + `<td class="league-num">${escapeHtml(fmt(row.bombImpact))}</td>`
    + `<td class="league-num">${row.roi === null ? '—' : escapeHtml(fmtPct(row.roi))}</td>`
    + `<td class="league-num ${colorClass(row.total)}">${escapeHtml(fmt(row.total))}</td>`
    + '</tr>';
}

function profitTable(rows, colorMap) {
  return '<table class="table table-sm league-standings">'
    + '<thead><tr>'
    + '<th scope="col" class="league-rank-col">#</th>'
    + '<th scope="col">Player</th>'
    + '<th scope="col" class="league-num-col">Picks total</th>'
    + '<th scope="col" class="league-num-col">Bombs</th>'
    + '<th scope="col" class="league-num-col">ROI</th>'
    + '<th scope="col" class="league-num-col">Total</th>'
    + '</tr></thead>'
    + `<tbody>${rows.map((row) => profitRow(row, colorMap)).join('')}</tbody>`
    + '</table>';
}

// ── A Campaign scoring more than the box office ───────────────────────────

const NOT_ON_A_PHONE = ' d-none d-sm-table-cell';

const phoneClass = (part) => (part.key === 'bomb_impact' ? '' : NOT_ON_A_PHONE);

function headingCell(part) {
  const { text, title } = partHeading(part);
  return `<th scope="col" class="league-num-col${phoneClass(part)}"${title}>`
    + `${part.key === 'bomb_impact' ? 'Bombs' : text}</th>`;
}

function partCell(part) {
  return `<td class="league-num${phoneClass(part)}">${partFigure(part)}</td>`;
}

function scoreTable(rows, colorMap) {
  const body = rows.map((row) => '<tr>'
    + `<th scope="row" class="league-rank${NOT_ON_A_PHONE}">${row.rank}</th>`
    + userCell(row, colorMap)
    + row.totalParts.map(partCell).join('')
    + `<td class="league-num ${colorClass(row.total)}">${fmtPoints(row.total)}</td>`
    + '</tr>');

  return '<table class="table table-sm league-standings">'
    + '<thead><tr>'
    + `<th scope="col" class="league-rank-col${NOT_ON_A_PHONE}">#</th>`
    + '<th scope="col">Player</th>'
    + rows[0].totalParts.map(headingCell).join('')
    + '<th scope="col" class="league-num-col">Total</th>'
    + '</tr></thead>'
    + `<tbody>${body.join('')}</tbody>`
    + '</table>';
}

export function standingsTable(campaign) {
  const { latestDate, rows } = buildYearStandings(campaign);
  if (rows.length === 0) return '<p class="league-card-empty">Nobody was rostered in this year.</p>';

  // The colours a Campaign's own page uses, so an expanded card and the year it
  // links to agree about who is who. They are per Campaign by construction,
  // which is why the mega league above has none.
  const colorMap = buildColorMap(rows.map((row) => row.userId));

  const table = rows[0].totalParts ? scoreTable(rows, colorMap) : profitTable(rows, colorMap);

  return table
    + (latestDate
      ? `<p class="league-card-measured">Scored to ${escapeHtml(latestDate)}.</p>`
      : '');
}
