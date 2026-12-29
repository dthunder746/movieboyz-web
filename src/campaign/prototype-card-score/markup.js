// PROTOTYPE, throwaway. Five cards for a Campaign that scores more than the
// box office. They differ in how the Score is explained.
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

function breakdownBar(row) {
  const parts = partList(row);
  const sum = (sign) => parts.reduce((total, { value }) => total + Math.max(0, sign * value), 0);
  const scale = Math.max(sum(1), sum(-1)) || 1;
  const segments = (sign) => parts.filter(({ value }) => sign * value > 0)
    .map(({ key, value }) => `<span class="pcs-seg pcs-${key}" style="width:${(Math.abs(value) / scale * 100).toFixed(1)}%"></span>`)
    .join('');
  return '<div class="pcs-bar">'
    + `<div class="pcs-half pcs-loss">${segments(-1)}</div>`
    + `<div class="pcs-half pcs-gain">${segments(1)}</div>`
    + '</div>'
    + `<div class="pcs-key">${parts.map((part) => `<span><i class="pcs-${part.key}"></i>${part.label} <b>${part.text}</b></span>`).join('')}</div>`;
}

function ledger(row, className) {
  const line = (label, detail, text, value) => `<div class="pcs-line"><span>${label}</span>`
    + `<span class="pcs-detail">${detail}</span><span class="${colorClass(value)}">${text}</span></div>`;
  return `<div class="${className}">`
    + partList(row).map((part) => line(part.label, part.detail, part.text, part.value)).join('')
    + '</div>';
}

// One row per part. `running` starts each bar where the last one ended and adds
// a Score row, which makes it a waterfall; otherwise every bar starts at zero.
function barRows(row, { running }) {
  const parts = partList(row);
  let total = 0;
  const bars = parts.map((part) => {
    const from = running ? total : 0;
    total += part.value;
    return { ...part, from, to: from + part.value };
  });
  if (running) {
    bars.push({
      key: 'total', label: 'Score', detail: '', value: row.scoreTd,
      text: points(row.scoreTd), from: 0, to: row.scoreTd,
    });
  }
  const low = Math.min(0, ...bars.flatMap(({ from, to }) => [from, to]));
  const high = Math.max(0, ...bars.flatMap(({ from, to }) => [from, to]));
  const at = (value) => ((value - low) / (high - low || 1)) * 100;

  return `<div class="pcs-rows" style="--zero:${at(0).toFixed(2)}%">${bars.map((bar) => {
    const tone = bar.key === 'total' ? 'pcs-tone-total' : bar.value < 0 ? 'pcs-tone-neg' : 'pcs-tone-pos';
    const left = at(Math.min(bar.from, bar.to));
    const width = Math.abs(at(bar.to) - at(bar.from));
    return `<div class="pcs-row${bar.key === 'total' ? ' pcs-row-total' : ''}">`
      + `<span class="pcs-name">${bar.label}${bar.detail ? ` <small>${bar.detail}</small>` : ''}</span>`
      + `<span class="pcs-track"><i class="${tone}" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%"></i></span>`
      + `<span class="pcs-value ${colorClass(bar.value)}">${bar.text}</span></div>`;
  }).join('')}</div>`;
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

export function VariantA(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? breakdownBar(row) : '',
  });
}

export function VariantB(row, colorMap, isSelected) {
  const hero = row.parts
    ? `<button type="button" class="pcs-tip hero-profit ${colorClass(row.scoreTd)}"`
      + ` data-bs-title="${escapeHtml(ledger(row, 'pcs-ledger'))}">${points(row.scoreTd)}</button>`
    : plainHero(row);
  return card(row, colorMap, isSelected, { hero, explanation: '' });
}

export function VariantC(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? ledger(row, 'pcs-ledger pcs-inline') : '',
  });
}

export function VariantD(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? barRows(row, { running: false }) : '',
  });
}

export function VariantE(row, colorMap, isSelected) {
  return card(row, colorMap, isSelected, {
    hero: plainHero(row), explanation: row.parts ? barRows(row, { running: true }) : '',
  });
}
