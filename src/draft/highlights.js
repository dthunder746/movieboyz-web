// The strip of tiles over the picks table: the steal, the bust, the best ROI,
// the steadiest Slate and the two ends of the Season.
//
// Ported from the old site's `js/draft/highlights.js`. Everything it decides is
// next door in `season-helpers.js` with a test beside it; this is the markup and
// the gate.

import { movieTitleLink } from '../shared/cards.js';
import {
  escapeHtml, fmt, fmtPct, fmtPoints, fmtPointsAdded, signed,
} from '../shared/format.js';

import { everyHolderHasScored, highlightsForDraft, highlightsGatePicks } from './season-helpers.js';

// The film a tile names, as the way into its page. Every tile but Mr.
// Consistent names one, and that one names a holder instead (#188).
function movieName(highlight) {
  return movieTitleLink(highlight.imdbId, escapeHtml(highlight.movie));
}

function userChip(userId, username, colorMap) {
  const color = colorMap[userId] || '#ccc';
  return `<span class="owner-dot" style="background:${color}"></span>${escapeHtml(username ?? userId)}`;
}

function tile(tone, label, valueHtml, subHtml, tagline) {
  return `<div class="draft-hl-tile draft-hl-${tone}">`
    + `<div class="draft-hl-label">${label}</div>`
    + `<div class="draft-hl-value">${valueHtml}</div>`
    + `<div class="draft-hl-sub">${subHtml}</div>`
    + `<div class="draft-hl-tagline">${tagline}</div>`
    + '</div>';
}

export function buildHighlights(view, season, colorMap, mountEl) {
  if (!mountEl) return;

  const gatePicks = highlightsGatePicks(view, season);
  if (!gatePicks.length) {
    mountEl.innerHTML = '';
    return;
  }

  // Until every holder has a Movie that has opened, the tiles would be ranking
  // Slates on how many of their Picks happen to have come out.
  if (!everyHolderHasScored(gatePicks)) {
    mountEl.innerHTML = '<div class="draft-hl-placeholder">Highlights unlock once every owner has at least one released movie.</div>';
    return;
  }

  const highlights = highlightsForDraft(view, season);
  const format = view.boxOfficeAlone ? fmt : fmtPoints;
  const word = view.boxOfficeAlone ? 'profit' : 'score';
  const rankLabel = view.boxOfficeAlone ? 'Profit rank' : 'Score rank';
  const metacriticScored = view.parts.some((part) => part.key === 'metacritic');
  let html = '';

  if (highlights.steal) {
    html += tile('pos', 'Steal of the Draft',
      movieName(highlights.steal),
      `${userChip(highlights.steal.userId, highlights.steal.username, colorMap)} &middot; Pick #${highlights.steal.draftPick} &rarr; ${rankLabel} #${highlights.steal.rank}`,
      `Lowest pick with the highest ${word}`);
  }
  if (highlights.bust) {
    html += tile('neg', 'Bust of the Draft',
      movieName(highlights.bust),
      `${userChip(highlights.bust.userId, highlights.bust.username, colorMap)} &middot; Pick #${highlights.bust.draftPick} &rarr; ${rankLabel} #${highlights.bust.rank}`,
      `Highest pick with the lowest ${word}`);
  }
  if (metacriticScored && highlights.criticsFavourite) {
    const { userId, username, rating, points } = highlights.criticsFavourite;
    const added = points === null ? '' : ` (${fmtPointsAdded(points)})`;
    html += tile('pos', 'Critics’ Favourite',
      movieName(highlights.criticsFavourite),
      `${userChip(userId, username, colorMap)} &middot; ${rating}${added}`,
      'Best Metacritic rating');
  }
  if (!metacriticScored && highlights.roi) {
    html += tile('pos', 'Highest ROI',
      movieName(highlights.roi),
      `${userChip(highlights.roi.userId, highlights.roi.username, colorMap)} &middot; ${fmtPct(highlights.roi.ratio * 100)}`,
      'Best profit-to-budget multiple');
  }
  if (highlights.mostConsistent) {
    html += tile('pos', 'Mr. Consistent',
      userChip(highlights.mostConsistent.userId, highlights.mostConsistent.username, colorMap),
      `${format(highlights.mostConsistent.range)} range across picks`,
      'Smallest gap between best and worst pick');
  }
  if (highlights.biggestWinner) {
    html += tile('pos', 'Biggest Winner',
      movieName(highlights.biggestWinner),
      `${userChip(highlights.biggestWinner.userId, highlights.biggestWinner.username, colorMap)} &middot; ${signed(highlights.biggestWinner.score, format(highlights.biggestWinner.score))}`,
      `Highest single-pick ${word}`);
  }
  if (highlights.biggestLoser) {
    html += tile('neg', 'Biggest Loser',
      movieName(highlights.biggestLoser),
      `${userChip(highlights.biggestLoser.userId, highlights.biggestLoser.username, colorMap)} &middot; ${signed(highlights.biggestLoser.score, format(highlights.biggestLoser.score))}`,
      `Lowest single-pick ${word}`);
  }

  mountEl.innerHTML = html ? `<div class="draft-hl-strip">${html}</div>` : '';
}
