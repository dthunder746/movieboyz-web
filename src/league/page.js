// The League landing page's entry point: it fetches the landing artifact once,
// renders the mega league and the per-year cards out of it, and lazily fetches a
// year's Campaign artifact when a card is expanded.
//
// Everything decided rather than rendered lives next door and has a test beside
// it: the mega-league rows in `all-time.js`, the cards and their leader and
// empty states in `cards.js`, an expanded year's ranking in `standings.js`, and
// whether an expand goes to the network in `accordion.js`. What is left here is
// wiring and markup, which is untested by design as the rest of the site's is.
//
// The page computes no figure the artifact carries. Everything in the mega
// league is summed in the projection and published (spec #58, decision 16), and
// the order is published with it.

import { loadManifest } from '../shared/artifacts.js';
import { escapeHtml, fmtTimestamp } from '../shared/format.js';
import { stateTone } from '../shared/lifecycle.js';
import { mountNav, mountNavPlaceholder } from '../shared/nav.js';
import { renderNotice } from '../shared/notice.js';
import { currentRoot } from '../shared/location.js';
import { createThemeSwitch } from '../shared/theme.js';

import { expansionAction } from './accordion.js';
import { allTimeBody, allTimeHead, allTimeNote } from './all-time-table.js';
import { buildAllTimeRows } from './all-time.js';
import { buildCampaignCards } from './cards.js';
import { LeagueUnavailable, loadCampaignYear, loadLeague } from './data.js';
import { leagueLede, leagueName } from './heading.js';
import { LEAGUE_LAYOUT } from './layout.js';
import { standingsTable } from './standings-table.js';

// The site's own name, which is also this League's. Named so the two readings
// can be told apart where they matter.
const BRAND = 'MovieBoyz';

// ── The mega league ───────────────────────────────────────────────────────

function renderAllTime(landing) {
  const rows = buildAllTimeRows(landing);
  const note = document.getElementById('all-time-note');
  const head = document.getElementById('all-time-head');
  const body = document.getElementById('all-time-rows');
  const empty = document.getElementById('all-time-empty');

  if (note) note.textContent = allTimeNote(rows);
  if (head) head.innerHTML = allTimeHead(rows);
  if (body) body.innerHTML = allTimeBody(rows);
  if (empty) empty.classList.toggle('d-none', rows.length > 0);
  document.querySelector('.league-table-scroll')?.classList.toggle('d-none', rows.length === 0);
}

// ── The per-year cards ────────────────────────────────────────────────────

function leaderLine(card) {
  if (card.empty) return `<span class="league-card-empty">${escapeHtml(card.empty)}</span>`;

  const names = card.leaders.map((leader) => escapeHtml(leader.username)).join(' &amp; ');
  return `<span class="league-card-leader-label">${escapeHtml(card.leaderLabel)}</span>`
    + `<span class="league-card-leader-name">${names}</span>`;
}

function cardHead(card) {
  const summary = `<span class="league-card-year">${escapeHtml(String(card.year))}</span>`
    + `<span class="badge ${stateTone(card.state)} league-card-state">${escapeHtml(card.stateLabel)}</span>`
    + `<span class="league-card-leader">${leaderLine(card)}</span>`;

  // A drafting year has nothing to expand into, so its header is not a control.
  // Anything else is a button, because expanding is what it does.
  if (!card.expandable) return `<div class="league-card-header is-static">${summary}</div>`;

  return `<button class="league-card-header" type="button" aria-expanded="false"`
    + ` aria-controls="year-${escapeHtml(String(card.year))}-body">`
    + '<span class="league-card-toggle" aria-hidden="true"></span>'
    + summary
    + '</button>';
}

function campaignCard(card, root) {
  const href = `${root}${card.path}`;

  return `<article class="league-card" data-year="${escapeHtml(String(card.year))}">`
    + cardHead(card)
    + `<div class="league-card-body" id="year-${escapeHtml(String(card.year))}-body" hidden></div>`
    // Always visible, and outside the header: the way into the full Campaign
    // page is what keeps this page a hub rather than a replacement, and a link
    // nested inside a button is neither.
    + '<div class="league-card-foot">'
    + `<a class="league-card-link" href="${escapeHtml(href)}">Open ${escapeHtml(String(card.year))} →</a>`
    + '</div>'
    + '</article>';
}

// ── Wiring ────────────────────────────────────────────────────────────────

function init({ landing }) {
  createThemeSwitch(() => {});

  const name = leagueName(landing);
  const title = document.getElementById('league-title');
  if (title) title.textContent = name;
  const lede = document.querySelector('.league-lede');
  if (lede) lede.textContent = leagueLede(landing);
  // The house form is "<what> · MovieBoyz", and it reads oddly for the one
  // League whose name is the site's own. The suffix says which site a tab
  // belongs to, and it adds nothing when the name already does.
  document.title = name === BRAND ? name : `${name} · ${BRAND}`;

  renderAllTime(landing);

  const cards = buildCampaignCards(landing);
  const host = document.getElementById('campaign-cards');
  const root = currentRoot();
  if (host) host.innerHTML = cards.map((card) => campaignCard(card, root)).join('');
  document.getElementById('campaigns-empty')?.classList.toggle('d-none', cards.length > 0);

  wireAccordion(host, landing.league_slug);

  const updated = document.getElementById('data-updated');
  if (updated && landing.generated_at) {
    updated.textContent = `Published ${fmtTimestamp(new Date(landing.generated_at))}`;
  }
}

// One fetch per year, kept for the life of the page, so a reader comparing two
// years by toggling between them pays for each of them once. `expansionAction`
// is what reads this and decides; this half only carries the decision out.
function wireAccordion(host, leagueSlug) {
  if (!host) return;
  const cache = new Map();

  host.addEventListener('click', (event) => {
    const header = event.target.closest('.league-card-header');
    if (!header || header.classList.contains('is-static')) return;

    const card = header.closest('.league-card');
    const body = card.querySelector('.league-card-body');
    const year = Number(card.dataset.year);
    const open = header.getAttribute('aria-expanded') !== 'true';

    header.setAttribute('aria-expanded', String(open));
    card.classList.toggle('is-open', open);
    body.hidden = !open;

    const action = expansionAction({ open, entry: cache.get(year) });
    if (action === 'collapse' || action === 'wait') return;
    if (action === 'render') {
      body.innerHTML = standingsTable(cache.get(year).campaign);
      return;
    }

    body.innerHTML = `<p class="league-card-loading">Loading ${year}…</p>`;
    cache.set(year, { status: 'loading' });

    loadCampaignYear(leagueSlug, year)
      .then((campaign) => {
        cache.set(year, { status: 'ready', campaign });
        // Only paint if the card is still open. A reader who collapsed it while
        // the request was out has said they are done with it, and the answer is
        // cached either way.
        if (header.getAttribute('aria-expanded') === 'true') {
          body.innerHTML = standingsTable(campaign);
        }
      })
      .catch((error) => {
        console.warn(`Campaign ${leagueSlug} ${year} did not load`, error);
        cache.set(year, { status: 'failed' });
        if (header.getAttribute('aria-expanded') === 'true') {
          body.innerHTML =
            `<p class="league-card-empty">The ${year} standings could not be loaded. `
            + 'Open the year for its own page.</p>';
        }
      });
  });
}

// ── Load ──────────────────────────────────────────────────────────────────

// No favicon paint. The tab icon is a Campaign's leader, and this page is a
// League rather than one of its years.

export function startLeaguePage({ leagueSlug }) {
  const page = document.getElementById('page');
  if (page) page.innerHTML = LEAGUE_LAYOUT;

  mountNavPlaceholder();
  // Deliberately not awaited: it runs beside the load below. `loadManifest`
  // hands out one promise per page load, so this rides the request the page's
  // own loader is already making (#165).
  loadManifest().then(mountNav, () => mountNav(null));

  loadLeague({ leagueSlug })
    .then(init)
    .catch((error) => {
      // An unpublished landing artifact is an ordinary outcome rather than a
      // fault, and the page has to stay legible and navigable about it (#64).
      const unavailable = error instanceof LeagueUnavailable;
      if (!unavailable) console.error('League landing page failed', error);

      renderNotice({
        manifest: unavailable ? error.manifest : null,
        heading: unavailable && !error.published ? 'No such league' : 'Not published yet',
        message: unavailable && !error.published
          ? `Nothing is published for “${leagueSlug}”. The published years are above.`
          : 'This league’s landing page has not been published yet. Its years are above.',
      });
    });
}
