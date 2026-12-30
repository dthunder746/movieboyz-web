// How the draft page writes a Score. In a Campaign scoring the box office alone
// a Score is its Profit, so it reads as money and is called profit.

import { fmt, fmtPoints } from '../shared/format.js';

export function scoreFormat({ boxOfficeAlone }) {
  return boxOfficeAlone ? fmt : fmtPoints;
}

export function scoreWord({ boxOfficeAlone }) {
  return boxOfficeAlone ? 'profit' : 'score';
}

export function rankLabel(view) {
  return view.boxOfficeAlone ? 'Profit rank' : 'Score rank';
}

export function rankTip(view) {
  return `${rankLabel(view)} within the movie's release season`;
}
