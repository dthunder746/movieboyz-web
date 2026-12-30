// The markup of one year's Standings, as an expanded card shows them. Pure: no
// DOM.

import { colorClass, escapeHtml, fmt, fmtPct } from '../shared/format.js';
import { buildColorMap } from '../shared/palettes.js';

import { buildYearStandings } from './standings.js';

function standingsRow(row, colorMap) {
  const color = colorMap[row.userId] || '#888';

  return '<tr>'
    + `<th scope="row" class="league-rank">${row.rank}</th>`
    + '<td class="league-user">'
    + `<span class="owner-dot" style="background:${escapeHtml(color)}"></span>`
    + escapeHtml(row.username)
    + '</td>'
    + `<td class="league-num">${escapeHtml(fmt(row.slateProfit))}</td>`
    + `<td class="league-num">${escapeHtml(fmt(row.bombImpact))}</td>`
    + `<td class="league-num">${row.roi === null ? '—' : escapeHtml(fmtPct(row.roi))}</td>`
    + `<td class="league-num ${colorClass(row.total)}">${escapeHtml(fmt(row.total))}</td>`
    + '</tr>';
}

export function standingsTable(campaign) {
  const { latestDate, rows } = buildYearStandings(campaign);
  if (rows.length === 0) return '<p class="league-card-empty">Nobody was rostered in this year.</p>';

  // The colours a Campaign's own page uses, so an expanded card and the year it
  // links to agree about who is who. They are per Campaign by construction,
  // which is why the mega league above has none.
  const colorMap = buildColorMap(rows.map((row) => row.userId));

  return '<table class="table table-sm league-standings">'
    + '<thead><tr>'
    + '<th scope="col" class="league-rank-col">#</th>'
    + '<th scope="col">Player</th>'
    + '<th scope="col" class="league-num-col">Picks total</th>'
    + '<th scope="col" class="league-num-col">Bombs</th>'
    + '<th scope="col" class="league-num-col">ROI</th>'
    + '<th scope="col" class="league-num-col">Total</th>'
    + '</tr></thead>'
    + `<tbody>${rows.map((row) => standingsRow(row, colorMap)).join('')}</tbody>`
    + '</table>'
    + (latestDate
      ? `<p class="league-card-measured">Scored to ${escapeHtml(latestDate)}.</p>`
      : '');
}
