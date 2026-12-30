// The Movie page's Awards section: every nomination and win, by awards body.

import { escapeHtml, formatFullDate } from '../../shared/format.js';
import { trophyGlyph } from '../../shared/oscar-marker.js';
import { awardCounts } from '../../shared/score-parts.js';

function awardRow({ category, nominee, won, date }) {
  const result = won
    ? `<span class="movie-award-won oscar-gold">${trophyGlyph(true)}Won</span>`
    : 'Nominated';
  return `<tr><td>${result}</td><td>${escapeHtml(category)}</td>`
    + `<td>${escapeHtml(nominee)}</td><td class="movie-award-date">${formatFullDate(date)}</td></tr>`;
}

function bodyMarkup({ label, awards }) {
  return '<div class="movie-award-body">'
    + `<h3 class="movie-award-heading"><strong>${escapeHtml(label)}</strong> · ${awardCounts(awards)}</h3>`
    + '<table class="movie-award-table"><thead><tr>'
    + '<th><span class="visually-hidden">Result</span></th><th>Category</th><th>Nominee</th><th>Date</th>'
    + `</tr></thead><tbody>${awards.map(awardRow).join('')}</tbody></table></div>`;
}

// Takes the view's `awards`. Empty for a Movie with none.
export function awardsMarkup(bodies) {
  if (bodies.length === 0) return '';
  return '<section class="mb-4"><h2 class="movie-section-heading">Awards</h2>'
    + `<div class="movie-awards-grid">${bodies.map(bodyMarkup).join('')}</div></section>`;
}
