// The Movie page's "Picked in" section: a card per Campaign Pick of the Movie,
// each leading to its Campaign.

import { colorClass, escapeHtml, fmt, fmtPoints } from '../../shared/format.js';
import { stateLabel, stateTone } from '../../shared/lifecycle.js';
import { campaignHref } from '../../shared/route.js';
import { scoreTrigger } from '../../shared/score-breakdown.js';

// The Pick types a League can hold a Movie under, in the words the Campaign
// page uses for them. An unrecognised type is shown as the artifact wrote it,
// for the same reason a Lifecycle state is.
const PICK_LABELS = {
  hit: 'Hit',
  seasonal: 'Seasonal',
  alt: 'Alt',
  bomb: 'Bomb',
};

function pickLabel(pickType) {
  // Lowercased first, as `shared/icons.js` lowercases before looking a glyph
  // up. A Pick type that arrives cased differently should not lose its word
  // while keeping its symbol.
  return PICK_LABELS[String(pickType ?? '').toLowerCase()] ?? pickType;
}

function pickCard(pick, root) {
  const href = campaignHref(root, pick.leagueSlug, pick.year);
  const name = pick.leagueName ?? pick.leagueSlug;
  const user = pick.username ?? pick.userId;
  const type = pick.pickType ? ` · ${escapeHtml(pickLabel(pick.pickType))}` : '';
  const draft = pick.draftPick ? ` · pick ${escapeHtml(pick.draftPick)}` : '';

  const campaign = `${escapeHtml(name)} ${escapeHtml(pick.year)}`;
  const state = `<span class="badge ${stateTone(pick.state)} site-nav-badge">${escapeHtml(stateLabel(pick.state))}</span>`;
  const holder = `<div class="movie-pick-user">${escapeHtml(user)}${type}${draft}</div>`;

  if (!pick.boxOfficeAlone) {
    // A button may not sit inside a link, so here the link is the Campaign's
    // name, stretched over the card by the stylesheet, with the Score above it.
    const score = `<span class="${colorClass(pick.scoreTd)}">${fmtPoints(pick.scoreTd)}</span>`;
    return `<div class="movie-pick movie-pick-scored">
        <div class="movie-pick-title">
          <a class="movie-pick-link" href="${escapeHtml(href)}">${campaign}</a>
          ${state}
        </div>
        ${holder}
        <div class="movie-pick-profit">${scoreTrigger(score, pick)}</div>
      </div>`;
  }

  return `<a class="movie-pick" href="${escapeHtml(href)}">
        <div class="movie-pick-title">
          ${campaign}
          ${state}
        </div>
        ${holder}
        <div class="movie-pick-profit ${colorClass(pick.profitTd)}">${escapeHtml(fmt(pick.profitTd))}</div>
      </a>`;
}

export function picksMarkup(picks, root) {
  const heading = '<h2 class="movie-section-heading">Picked in</h2>';

  if (picks.length === 0) {
    return `${heading}<p class="text-muted mb-0">No League has picked this Movie.</p>`;
  }
  const cards = picks.map((pick) => pickCard(pick, root));
  return `${heading}<div class="movie-picks-grid">${cards.join('')}</div>`;
}
