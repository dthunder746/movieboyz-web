// PROTOTYPE, throwaway. Cards for a Campaign that scores more than the
// box office. D scales each card to itself; F, G and H put zero in the centre
// and use one scale on every card.
import { colorClass, escapeHtml, fmt, formatFullDate, ratingColorClass } from '../../shared/format.js';
import { movieTitleLink, plotButton, weekAxisIndexes } from '../../shared/cards.js';
import { pickOrSeasonIcon, userBadge } from '../../shared/icons.js';
import { ratingIconUrl } from '../../shared/location.js';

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

function ledger(row, className) {
  const line = (label, detail, text, value) => `<div class="pcs-line"><span>${label}</span>`
    + `<span class="pcs-detail">${detail}</span><span class="${colorClass(value)}">${text}</span></div>`;
  return `<div class="${className}">`
    + partList(row).map((part) => line(part.label, part.detail, part.text, part.value)).join('')
    + '</div>';
}

// The first D: every card has its own scale, so zero moves from card to card.
function ownScaleRows(row) {
  const parts = partList(row);
  const low = Math.min(0, ...parts.map(({ value }) => value));
  const high = Math.max(0, ...parts.map(({ value }) => value));
  const at = (value) => ((value - low) / (high - low || 1)) * 100;
  return `<div class="pcs-rows" style="--zero:${at(0).toFixed(2)}%">${parts.map((part) => {
    const left = at(Math.min(0, part.value));
    const width = Math.abs(at(part.value) - at(0));
    return '<div class="pcs-row">'
      + `<span class="pcs-name">${part.label}${part.detail ? ` <small>${part.detail}</small>` : ''}</span>`
      + `<span class="pcs-track"><i class="${tone(part.value)}" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%"></i></span>`
      + `<span class="pcs-value ${colorClass(part.value)}">${part.text}</span></div>`;
  }).join('')}</div>`;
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
const linearTo = (limit, ticks) => ({ share: (size) => size / limit, ticks });
const PARTS_LINEAR = linearTo(250 * M, [[125 * M, '125m'], [250 * M, '250m']]);
const SCORE_LINEAR = linearTo(500 * M, [[250 * M, '250m'], [500 * M, '500m']]);

function centredBar(value, scale) {
  const share = scale.share(Math.abs(value));
  const over = share > 1;
  const width = Math.min(share, 1) * 50;
  const side = value < 0 ? 'right' : 'left';
  const ticks = scale.ticks.flatMap(([size]) => [-1, 1]
    .map((sign) => `<s style="left:${(50 + sign * scale.share(size) * 50).toFixed(2)}%"></s>`)).join('');
  return `<span class="pcs-centred">${ticks}`
    + `<i class="${tone(value)}${over ? ` pcs-over-${side}` : ''}" style="${side}:50%;width:${width.toFixed(2)}%"></i></span>`;
}

function scaleLabels({ share, ticks }) {
  const label = (at, text) => {
    const shift = at <= 0 ? '0' : at >= 100 ? '-100%' : '-50%';
    return `<span style="left:${at.toFixed(2)}%;transform:translateX(${shift})">${text}</span>`;
  };
  return '<div class="pcs-scale">' + label(50, '0')
    + ticks.map(([size, text]) => label(50 - share(size) * 50, `−${text}`)
      + label(50 + share(size) * 50, `+${text}`)).join('') + '</div>';
}

function centredRows(row, scale) {
  return `<div class="pcs-stack">${partList(row).map((part) => '<div class="pcs-item"><div class="pcs-item-text">'
    + `<span class="pcs-name">${part.label}${part.detail ? ` <small>${part.detail}</small>` : ''}</span>`
    + `<span class="pcs-value ${colorClass(part.value)}">${part.text}</span></div>`
    + `${centredBar(part.value, scale)}</div>`).join('')}${scaleLabels(scale)}</div>`;
}

function scoreBar(row) {
  return `<div class="pcs-stack pcs-single">${centredBar(row.scoreTd, SCORE_LINEAR)}${scaleLabels(SCORE_LINEAR)}</div>`
    + ledger(row, 'pcs-ledger pcs-inline');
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

export function VariantD(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? ownScaleRows(row) : '',
  });
}

export function VariantF(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? centredRows(row, LOG) : '',
  });
}

export function VariantG(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? centredRows(row, PARTS_LINEAR) : '',
  });
}

export function VariantH(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? scoreBar(row) : '',
  });
}
