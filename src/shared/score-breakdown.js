// The Score breakdown: how a Movie's published figures make up its Score.

import { detailTrigger } from './details.js';
import { colorClass, escapeHtml, fmt, fmtPoints, signed } from './format.js';
import { RATING_SOURCES } from './ratings.js';
import { awardCounts, awardsToDate, partsScored, partsToDate } from './score-parts.js';

function ratingLabel(part, ruleset, ratings) {
  const score = ratings?.[part.source]?.score ?? null;
  if (score === null) return part.label;

  const { display } = RATING_SOURCES.find((source) => source.key === part.source);
  const distance = score / part.perUnit - ruleset[part.key].baseline;
  const shown = String(Number(distance.toFixed(1)));
  return `${part.label} ${display(score)} (${signed(distance, shown)})`;
}

function partLabel(part, campaign, measured) {
  if (part.source) return ratingLabel(part, campaign.ruleset, measured?.ratings);
  if (!part.award) return part.label;
  const awards = awardsToDate(campaign, measured, part.key);
  return awards.length ? `${part.label}, ${awardCounts(awards)}` : part.label;
}

// The lines from gross to Score, or null for a Movie with no Score yet. Takes
// the Movie as the Campaign file and its slice publish it.
export function scoreBreakdown(campaign, movie, measured) {
  const score = movie.score_td ?? null;
  if (score === null) return null;

  const lines = [];
  const add = (key, label, value, text, total = false) => {
    const plain = key === 'gross' || key === 'breakeven';
    lines.push({ key, label, value, text, total, color: plain ? '' : colorClass(value) });
  };

  const profit = movie.profit_td ?? null;
  if (profit !== null) {
    const gross = measured?.gross_td ?? null;
    if (gross !== null) add('gross', 'Gross', gross, fmt(gross));
    if (movie.breakeven) add('breakeven', 'Breakeven', -movie.breakeven, fmt(movie.breakeven));
    add('profit', 'Profit', profit, signed(profit, fmt(profit)), true);
  }

  const parts = partsToDate(campaign, movie);
  for (const part of partsScored(campaign.ruleset)) {
    const value = parts[part.key];
    if (value === null) continue;
    if (part.key === 'diminishing_returns' && value === 0) continue;
    add(part.key, partLabel(part, campaign, measured), value, signed(value, fmtPoints(value)));
  }

  add('score', 'Score', score, fmtPoints(score), true);
  return lines;
}

export function breakdownMarkup(title, lines) {
  const rows = lines.map((line) => (
    `<div class="detail-row${line.total ? ' detail-total' : ''}">`
    + `<span>${escapeHtml(line.label)}</span>`
    + `<span class="${line.color}">${line.text}</span></div>`
  ));
  return `<div class="detail-title">${escapeHtml(title)}</div>${rows.join('')}`;
}

// A Score that opens its breakdown. `figure` is the Score's own markup.
export function scoreTrigger(figure, { title, scoreTd, breakdown }, className = '') {
  if (!breakdown) return figure;
  return detailTrigger(figure, breakdownMarkup(title, breakdown), {
    label: `Score ${fmtPoints(scoreTd)}, show the breakdown`,
    className: `score-trigger ${className}`.trim(),
  });
}
