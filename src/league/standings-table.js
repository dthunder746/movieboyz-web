// The markup of one year's Standings, as an expanded card shows them. Pure: no
// DOM.

import {
  colorClass, escapeHtml, fmt, fmtPct, fmtPoints, signed,
} from '../shared/format.js';
import { buildColorMap } from '../shared/palettes.js';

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

function partHeading(part) {
  const text = part.key === 'bomb_impact' ? 'Bombs' : (part.heading ?? part.label);
  const full = part.heading ? ` title="${part.label}"` : '';
  return `<th scope="col" class="league-num-col${phoneClass(part)}"${full}>${text}</th>`;
}

function partCell(part, row) {
  // A User whose Movies lost nothing to Diminishing returns has no such part.
  const value = row.totalParts.find(({ key }) => key === part.key)?.value ?? 0;
  const figure = part.money ? fmt(value) : signed(value, fmtPoints(value));
  return `<td class="league-num${phoneClass(part)}">${figure}</td>`;
}

function scoreTable(rows, colorMap) {
  // Users differ only in whether they have Diminishing returns, so the longest
  // list names every column.
  const columns = rows
    .map((row) => row.totalParts)
    .reduce((longest, parts) => (parts.length > longest.length ? parts : longest));

  const body = rows.map((row) => '<tr>'
    + `<th scope="row" class="league-rank${NOT_ON_A_PHONE}">${row.rank}</th>`
    + userCell(row, colorMap)
    + columns.map((part) => partCell(part, row)).join('')
    + `<td class="league-num ${colorClass(row.total)}">${fmtPoints(row.total)}</td>`
    + '</tr>');

  return '<table class="table table-sm league-standings">'
    + '<thead><tr>'
    + `<th scope="col" class="league-rank-col${NOT_ON_A_PHONE}">#</th>`
    + '<th scope="col">Player</th>'
    + columns.map(partHeading).join('')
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
