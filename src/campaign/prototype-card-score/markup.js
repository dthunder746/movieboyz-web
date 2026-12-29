// PROTOTYPE, throwaway. Cards for a Campaign that scores more than the
// box office. Both put zero in the centre and use the same scales on every
// card. F has one log scale for all parts. I gives Metacritic and the Oscars a
// linear scale over their own range. J keeps F's scale, with the track cut off
// at the most each part can reach.
import { colorClass, escapeHtml, fmt, formatFullDate, ratingColorClass } from '../../shared/format.js';
import { movieTitleLink, plotButton, weekAxisIndexes } from '../../shared/cards.js';
import { pickOrSeasonIcon, userBadge } from '../../shared/icons.js';
import { ratingIconUrl } from '../../shared/location.js';
import { METACRITIC_BASELINE, METACRITIC_RATE } from './model.js';

const points = (value) => fmt(value).replace('$', '');
const signed = (value, text) => (value > 0 ? `+${text}` : text);

function partList(row) {
  const { profit, rating, metacritic, oscars, diminishing } = row.parts;
  const distance = rating === null ? '' : `${rating} (${signed(rating - 60, String(rating - 60))})`;
  const awards = [
    row.nominations ? `${row.nominations} nom${row.nominations > 1 ? 's' : ''}` : '',
    row.wins ? `${row.wins} win${row.wins > 1 ? 's' : ''}` : '',
  ].filter(Boolean).join(', ');
  return [
    { key: 'profit', label: 'Profit', detail: '', value: profit, text: signed(profit, fmt(profit)) },
    rating === null ? null
      : { key: 'metacritic', label: 'Metacritic', detail: distance, value: metacritic },
    oscars ? { key: 'oscars', label: 'Oscars', detail: awards, value: oscars } : null,
    diminishing ? { key: 'diminishing', label: 'Diminishing', detail: '', value: diminishing } : null,
  ].filter(Boolean).map((part) => ({
    ...part, text: part.text ?? signed(part.value, points(part.value)),
  }));
}

const M = 1e6;
const tone = (value) => (value < 0 ? 'pcs-tone-neg' : 'pcs-tone-pos');

// Each scale turns a size into a share of half the track. `ticks` are the sizes
// marked on both sides of zero.
const LOG_FLOOR = 10 * M;
const LOG_TOP = 2500 * M;
const LOG = {
  share: (size) => Math.log1p(size / LOG_FLOOR) / Math.log1p(LOG_TOP / LOG_FLOOR),
  ticks: [[10 * M, '10m'], [100 * M, '100m'], [1000 * M, '1b']],
};

// Metacritic and the Oscars have limits, and their track stops there. The Oscars
// have no exact limit: this one is a round number near the best real haul.
const FIXED_HALF = METACRITIC_BASELINE * METACRITIC_RATE;
const METACRITIC_MOST = (100 - METACRITIC_BASELINE) * METACRITIC_RATE;
const inMillions = (value) => `${Math.round(value / M)}m`;
const limited = (share, ticks, least, most) => ({
  share,
  ticks,
  least,
  most,
  ends: [least && [-1, least, `−${inMillions(least)}`], [1, most, `+${inMillions(most)}`]].filter(Boolean),
});
const scalesWith = (share, ticks) => ({
  profit: LOG,
  diminishing: LOG,
  metacritic: limited(share, ticks, FIXED_HALF, METACRITIC_MOST),
  oscars: limited(share, ticks, 0, FIXED_HALF),
});
const OWN_SCALES = scalesWith((size) => size / FIXED_HALF, []);
const LOG_WITH_LIMITS = scalesWith(LOG.share, LOG.ticks.slice(0, 2));

// The Oscars cannot go below zero, so they have no left side.
const sidesOf = ({ least }) => (least === 0 ? [1] : [-1, 1]);

function centredBar(value, scale) {
  const share = scale.share(Math.abs(value));
  const over = Math.abs(value) > (scale.most ?? LOG_TOP);
  const width = (over ? scale.share(scale.most ?? LOG_TOP) : share) * 50;
  const side = value < 0 ? 'right' : 'left';
  const ticks = scale.ticks.flatMap(([size]) => sidesOf(scale)
    .map((sign) => `<s style="left:${(50 + sign * scale.share(size) * 50).toFixed(2)}%"></s>`)).join('');
  const range = scale.ends
    ? ` pcs-ranged" style="--from:${50 - scale.share(scale.least) * 50}%;--to:${50 - scale.share(scale.most) * 50}%` : '';
  return `<span class="pcs-centred${range}">${ticks}`
    + `<i class="${tone(value)}${over ? ` pcs-over-${side}` : ''}" style="${side}:50%;width:${width.toFixed(2)}%"></i></span>`;
}

function scaleLabels(scale) {
  const { share, ticks, ends = [] } = scale;
  const label = (at, text) => {
    const shift = at <= 0 ? '0' : at >= 100 ? '-100%' : '-50%';
    return `<span style="left:${at.toFixed(2)}%;transform:translateX(${shift})">${text}</span>`;
  };
  return '<div class="pcs-scale">' + label(50, '0')
    + ticks.flatMap(([size, text]) => sidesOf(scale)
      .map((sign) => label(50 + sign * share(size) * 50, `${sign < 0 ? '−' : '+'}${text}`))).join('')
    + ends.map(([sign, size, text]) => label(50 + sign * share(size) * 50, text)).join('') + '</div>';
}

function centredRows(row, scaleOf, labelEach) {
  return `<div class="pcs-stack">${partList(row).map((part) => '<div class="pcs-item"><div class="pcs-item-text">'
    + `<span class="pcs-name">${part.label}${part.detail ? ` <small>${part.detail}</small>` : ''}</span>`
    + `<span class="pcs-value ${colorClass(part.value)}">${part.text}</span></div>`
    + `${centredBar(part.value, scaleOf(part.key))}${labelEach ? scaleLabels(scaleOf(part.key)) : ''}</div>`).join('')}`
    + `${labelEach ? '' : scaleLabels(LOG)}</div>`;
}

function weeklyScore(row, color) {
  const { weeks } = row;
  if (!weeks.length) return '';
  const caption = '<div class="spark-caption"><span class="spark-cap-label">Weekly score</span>'
    + (row.thisWeek === null ? ''
      : `<span class="spark-cap-val"><span class="spark-cap-wk">This week</span>${signed(row.thisWeek, points(row.thisWeek))}</span>`)
    + '</div>';
  if (weeks.length < 2) return caption;

  const top = Math.max(0, ...weeks.map((week) => week.score));
  const bottom = Math.min(0, ...weeks.map((week) => week.score));
  const span = top - bottom || 1;
  const zero = (top / span) * 30;
  const gap = weeks.length > 24 ? 1 : 2;
  const width = (140 - gap * (weeks.length - 1)) / weeks.length;
  const bars = weeks.map(({ score }, index) => {
    const height = Math.max(0.6, (Math.abs(score) / span) * 30);
    const y = score >= 0 ? zero - height : zero;
    return `<rect x="${(index * (width + gap)).toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}"`
      + ` height="${height.toFixed(1)}" fill="${color}" opacity="${index === weeks.length - 1 ? 1 : 0.5}"/>`;
  }).join('');
  const axis = weekAxisIndexes(weeks.length).map((index) => {
    const centre = ((index * (width + gap) + width / 2) / 140) * 100;
    return `<span style="left:${centre.toFixed(1)}%">W${weeks[index].num}</span>`;
  }).join('');
  return `${caption}<svg class="spark" viewBox="0 0 140 30" preserveAspectRatio="none" aria-hidden="true">${bars}`
    + `<rect x="0" y="${(zero - 0.25).toFixed(2)}" width="140" height="0.5" class="pcs-zero"/></svg>`
    + `<div class="spark-weeks">${axis}</div>`;
}

function weekTable(row) {
  if (!row.weeks.length) return '<div class="extra-empty">No weekly data yet</div>';
  return '<table class="week-table"><thead><tr><th>Week</th><th>Score</th><th>Total</th></tr></thead><tbody>'
    + row.weeks.map((week) => `<tr><td>#${week.num}</td><td class="${colorClass(week.score)}">`
      + `${signed(week.score, points(week.score))}</td><td>${points(week.total)}</td></tr>`).reverse().join('')
    + '</tbody></table>';
}

function card(row, colorMap, isSelected, { hero, explanation }) {
  const unheld = row.userId === null;
  const color = unheld ? '#6c757d' : (colorMap[row.userId] || '#888');
  const rating = row.metacriticRating;
  const opened = row.releaseDate === 'TBA' ? 'TBA' : formatFullDate(row.releaseDate);
  const spark = weeklyScore(row, color);
  return `<div class="movie-card${isSelected ? ' is-selected' : ''}${unheld ? ' is-unowned' : ''}"`
    + ` data-imdb-id="${escapeHtml(row.imdbId)}" style="--owner:${color}">`
    + '<div class="movie-card-header"><div class="movie-card-title">'
    + pickOrSeasonIcon(row.pickType, row.season)
    + movieTitleLink(row.imdbId, `<span class="movie-title-text">${escapeHtml(row.title)}</span>`)
    + `</div>${userBadge(row.userId, row.username, colorMap)}${plotButton()}</div>`
    + `<div class="movie-card-meta">${escapeHtml(unheld ? 'Unowned' : row.username)}  ·  Opened ${opened}`
    + `${row.breakeven ? `  ·  B/E ${fmt(row.breakeven)}` : ''}</div>`
    + `<div class="movie-card-hero">${hero}`
    + (rating === null ? '' : `<span class="rating-chip ${ratingColorClass(rating)}">`
      + `<img class="rating-icon" src="${ratingIconUrl('metacritic.svg')}" alt="Metacritic" width="14" height="14">${rating}</span>`)
    + `</div>${row.parts ? explanation : ''}`
    + (spark ? `<div class="movie-card-spark">${spark}</div>` : '')
    + '<div class="movie-card-extra d-none">'
    + (row.rank ? `<div class="extra-rank">Score rank <strong>#${row.rank}</strong> of ${row.rankTotal}</div>` : '')
    + `${weekTable(row)}</div></div>`;
}

const plainHero = (row) => `<span class="hero-profit ${colorClass(row.scoreTd)}">`
  + `${row.scoreTd === null ? '—' : points(row.scoreTd)}</span>`;

export function VariantF(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? centredRows(row, () => LOG, false) : '',
  });
}

export function VariantI(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? centredRows(row, (key) => OWN_SCALES[key], true) : '',
  });
}

export function VariantJ(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? centredRows(row, (key) => LOG_WITH_LIMITS[key], true) : '',
  });
}
