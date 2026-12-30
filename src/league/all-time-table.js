// The All time table's markup. Pure: no DOM.

import {
  colorClass, escapeHtml, fmt, fmtPoints, signed,
} from '../shared/format.js';

import { scoresBeyondTheBoxOffice } from './all-time.js';

export function allTimeNote(rows) {
  const figure = scoresBeyondTheBoxOffice(rows) ? 'score' : 'profit';
  return `Every player who has competed, ranked by all-time ${figure}. Each year's`
    + ` ${figure} is added according to the rules used that year.`;
}

// With no rows, the headings of a League whose years score the box office alone.
export function allTimeHead(rows = []) {
  const beyond = scoresBeyondTheBoxOffice(rows);
  return '<tr>'
    + '<th scope="col" class="league-rank-col">#</th>'
    + '<th scope="col">Player</th>'
    + `<th scope="col" class="league-num-col">All-time ${beyond ? 'score' : 'profit'}</th>`
    + '<th scope="col" class="league-num-col">Gross</th>'
    + '<th scope="col" class="league-num-col">Breakeven</th>'
    + (beyond ? '<th scope="col" class="league-num-col">Beyond the box office</th>' : '')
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
function figureCell(text, tone = '') {
  return `<td class="league-num ${tone}">${escapeHtml(text)}</td>`;
}

function countCell(value) {
  return `<td class="league-num">${value === null ? '—' : escapeHtml(String(value))}</td>`;
}

function allTimeRow(row, beyond) {
  // A bomb passes on its Score, so its columns are in the total's unit.
  const figure = beyond ? fmtPoints : fmt;
  const extra = row.beyondTheBoxOffice;

  return '<tr>'
    + `<th scope="row" class="league-rank">${row.rank}</th>`
    + `<td class="league-user">${escapeHtml(row.username)}</td>`
    // The total is the only coloured figure here, and it is coloured the way
    // the Campaign page colours one, so being in the red reads the same
    // everywhere. The two bomb columns are what moved rather than what was won,
    // and their sign says which way it went rather than how a year is going.
    + figureCell(figure(row.score), colorClass(row.score))
    + figureCell(fmt(row.gross))
    + figureCell(fmt(row.breakeven))
    + (beyond ? figureCell(signed(extra, fmtPoints(extra))) : '')
    + figureCell(figure(row.bombAbsorbed))
    + figureCell(figure(row.bombDealt))
    + countCell(row.moviesPicked)
    + countCell(row.yearsCompeted)
    + '</tr>';
}

export function allTimeBody(rows) {
  const beyond = scoresBeyondTheBoxOffice(rows);
  return rows.map((row) => allTimeRow(row, beyond)).join('');
}
