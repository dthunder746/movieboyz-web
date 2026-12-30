// The All time table's markup. Pure: no DOM.

import { colorClass, escapeHtml, fmt } from '../shared/format.js';

export function allTimeHead() {
  return '<tr>'
    + '<th scope="col" class="league-rank-col">#</th>'
    + '<th scope="col">Player</th>'
    + '<th scope="col" class="league-num-col">All-time profit</th>'
    + '<th scope="col" class="league-num-col">Gross</th>'
    + '<th scope="col" class="league-num-col">Breakeven</th>'
    + '<th scope="col" class="league-num-col">Bombs absorbed</th>'
    + '<th scope="col" class="league-num-col">Bombs dealt</th>'
    + '<th scope="col" class="league-num-col">Movies picked</th>'
    + '<th scope="col" class="league-num-col">Years</th>'
    + '</tr>';
}

// No User colours in this table, deliberately. A colour is handed out by
// position within one Campaign's sorted Roster, so there is no such thing as an
// all-time one: the same person would be one colour here and another inside an
// expanded card. The rank and the name carry the row instead.
function moneyCell(value, { coloured = false } = {}) {
  const tone = coloured ? colorClass(value) : '';
  return `<td class="league-num ${tone}">${escapeHtml(fmt(value))}</td>`;
}

function countCell(value) {
  return `<td class="league-num">${value === null ? '—' : escapeHtml(String(value))}</td>`;
}

function allTimeRow(row) {
  return '<tr>'
    + `<th scope="row" class="league-rank">${row.rank}</th>`
    + `<td class="league-user">${escapeHtml(row.username)}</td>`
    // Profit is the only coloured figure here, and it is coloured the way the
    // Campaign page colours Profit, so being in the red reads the same
    // everywhere. The two bomb columns are money moved rather than money won,
    // and their sign says which way it went rather than how a year is going.
    + moneyCell(row.profit, { coloured: true })
    + moneyCell(row.gross)
    + moneyCell(row.breakeven)
    + moneyCell(row.bombAbsorbed)
    + moneyCell(row.bombDealt)
    + countCell(row.moviesPicked)
    + countCell(row.yearsCompeted)
    + '</tr>';
}

export function allTimeBody(rows) {
  return rows.map(allTimeRow).join('');
}
