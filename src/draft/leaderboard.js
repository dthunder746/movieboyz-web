// One card per roster member for the Season on screen: their total, their rank,
// and the Picks they hold.
//
// Ported from the old site's `js/draft/leaderboard.js`. What changed is who the
// cards are for: the old page listed the five names it had in its source, and
// this lists the Campaign's roster, keyed by User id with the published name on
// the front (#52).

import { movieTitleLink } from '../shared/cards.js';
import { colorClass, escapeHtml, signed } from '../shared/format.js';
import { scoreTrigger } from '../shared/score-breakdown.js';

import { scoreFormat } from './score-text.js';
import {
  isAlt, isSeasonalOrAlt, leaderboardForDraft, picksForDraft,
} from './season-helpers.js';
import { getAffectedImdbIds } from './whatif-store.js';

// The fewest rows a card draws, so an empty slot is a gap rather than a shorter
// card.
const MIN_PICK_ROWS = 3;

// A Pick's own figure, signed where the card's total is not.
function pickFigure(pick, view) {
  if (pick.scoreTd == null) return '<span class="text-neu">—</span>';
  const format = scoreFormat(view);
  const text = signed(pick.scoreTd, format(pick.scoreTd));
  const html = isAlt(pick)
    ? `<span class="text-neu" title="An alt scores nothing">${text}</span>`
    : `<span class="${colorClass(pick.scoreTd)}">${text}</span>`;
  return scoreTrigger(html, pick);
}

function pickRow(pick, view, affected) {
  if (!pick) {
    return '<div class="draft-lb-pick">'
      + '<span class="draft-lb-pick-name text-neu">—</span>'
      + '<span class="draft-lb-pick-profit text-neu">—</span>'
      + '</div>';
  }

  if (pick.ghost) {
    return '<div class="draft-lb-pick draft-lb-pick-ghost">'
      + '<span class="draft-lb-pick-name text-neu">(cleared)</span>'
      + '<span class="draft-lb-pick-profit text-neu">—</span>'
      + '</div>';
  }

  const swappedAttr = affected[pick.imdbId] ? ' data-swapped="1"' : '';

  return `<div class="draft-lb-pick"${swappedAttr} title="${escapeHtml(pick.title)}">`
    + `<span class="draft-lb-pick-name">${isAlt(pick) ? 'Alt: ' : ''}${movieTitleLink(pick.imdbId, escapeHtml(pick.title))}</span>`
    + `<span class="draft-lb-pick-profit">${pickFigure(pick, view)}</span>`
    + '</div>';
}

export function buildLeaderboard(view, season, colorMap, mountEl) {
  if (!mountEl) return;

  // Nothing to rank until the Season has been drafted. The year-long Picks on
  // the Winter board are not a draft, which is why this asks for the two types
  // the leaderboard scores rather than for any Pick at all.
  const anySeasonalPicks = picksForDraft(view, season).some(isSeasonalOrAlt);
  if (!anySeasonalPicks) {
    mountEl.innerHTML = '<p class="draft-empty draft-leaderboard-empty">No picks yet — leaderboard will populate after the draft.</p>';
    return;
  }

  const rows = leaderboardForDraft(view, season);
  const affected = getAffectedImdbIds();

  const format = scoreFormat(view);

  const cards = rows.map((row, index) => {
    const totalHtml = `<span class="${colorClass(row.total)}">${format(row.total)}</span>`;
    const slots = Array.from({ length: Math.max(MIN_PICK_ROWS, row.picks.length) }, (_, slot) => row.picks[slot]);
    const hasSwap = row.picks.some((pick) => pick && affected[pick.imdbId]);
    const changedAttr = hasSwap ? ' data-changed="1"' : '';
    const color = colorMap[row.userId] || '#ccc';

    return `<div class="draft-lb-card" data-user="${escapeHtml(row.userId)}"${changedAttr}>`
      + '<div class="draft-lb-head">'
      + '<span class="draft-lb-owner">'
      + `<span class="owner-dot" style="background:${color}"></span>`
      + escapeHtml(row.username ?? row.userId)
      + '</span>'
      + `<span class="draft-lb-rank">#${index + 1}</span>`
      + '</div>'
      + `<div class="draft-lb-total">${totalHtml}</div>`
      + '<div class="draft-lb-picks">'
      + slots.map((pick) => pickRow(pick, view, affected)).join('')
      + '</div>'
      + '</div>';
  }).join('');

  mountEl.innerHTML = `<div class="draft-lb-grid">${cards}</div>`;
}
