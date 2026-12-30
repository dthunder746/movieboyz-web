// The Oscar marker: a gold underline on a Movie's name and a trophy after it.

import { detailTrigger } from './details.js';
import { escapeHtml, fmtPoints, signed } from './format.js';
import { awardCounts, awardsToDate, partsToDate } from './score-parts.js';

// A Movie's Oscars, or null where it has none or the Campaign does not score
// them.
export function oscarRecord(campaign, movie, measured) {
  if (campaign.ruleset?.oscars?.on !== true) return null;
  const awards = awardsToDate(campaign, measured, 'oscars');
  if (!awards.length) return null;
  return {
    awards,
    won: awards.some((award) => award.won),
    points: partsToDate(campaign, movie).oscars,
  };
}

export function oscarNameClass(record) {
  if (!record) return '';
  return record.won ? 'oscar-won' : 'oscar-nominated';
}

export function trophyGlyph(filled) {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24"'
    + ` fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"`
    + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>'
    + '<path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>'
    + '<path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>'
    + '<path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';
}

function detailsMarkup(title, { awards, points }) {
  const held = new Map();
  for (const { category } of awards) held.set(category, (held.get(category) ?? 0) + 1);

  const rows = awards.map(({ category, nominee, won }) => {
    const name = held.get(category) > 1 ? `${category} (${nominee})` : category;
    return `<div class="detail-row"><span>${escapeHtml(name)}</span>`
      + `<span${won ? ' class="oscar-gold"' : ''}>${won ? 'Won' : 'Nominated'}</span></div>`;
  });

  return `<div class="detail-title">${escapeHtml(title)}</div>`
    + `<div class="detail-row detail-total"><span>${awardCounts(awards)}</span>`
    + `<span>${points === null ? '' : signed(points, fmtPoints(points))}</span></div>${rows.join('')}`;
}

// The trophy and its details. It goes beside the name's link, not inside it:
// the link is the part of a title that gets cut short.
export function oscarTrophy(title, record) {
  if (!record) return '';
  return detailTrigger(trophyGlyph(record.won), detailsMarkup(title, record), {
    label: `Oscars: ${awardCounts(record.awards)}`,
    className: 'oscar-trophy',
  });
}
