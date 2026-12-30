import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildDraftBoard } from './board.js';
import { buildHighlights } from './highlights.js';
import { buildLeaderboard } from './leaderboard.js';
import { buildPicksTable, buildYearPicksTable } from './picks-table.js';
import {
  BOX_OFFICE_ONLY, MOVIES, RULES_2027, sampleCampaign, sampleMovie, sampleSlices,
} from './testing/sample-campaign.js';
import { buildUnpickedCards, buildYearUnpickedCards } from './unpicked-cards.js';
import { applyToRows } from './whatif-store.js';

const COLORS = { ann: '#123456', bo: '#654321' };
const TODAY = '2027-12-01';

beforeEach(() => {
  vi.stubGlobal('window', { location: { pathname: '/league/movieboyz/2027/draft/' }, innerWidth: 800 });
  vi.stubGlobal('document', { querySelector: () => null });
});

function drawn(build) {
  const mount = { innerHTML: '', querySelectorAll: () => [] };
  build(mount);
  return mount.innerHTML;
}

function viewOf(campaign, slices, swaps = []) {
  const board = buildDraftBoard(campaign, slices);
  return { ...board, ...applyToRows(board.rows, swaps) };
}

const lines = (html) => html.replace(/></g, '>\n<');

describe('a Campaign scoring the box office alone', () => {
  const view = viewOf(sampleCampaign(BOX_OFFICE_ONLY), sampleSlices(), [
    { slotImdbId: 'tt3', replacementImdbId: null, season: 'WINTER' },
  ]);

  it.each([
    ['picks table', (mount) => buildPicksTable(view, 'WINTER', COLORS, mount)],
    ['Hits & Bombs table', (mount) => buildYearPicksTable(view, COLORS, mount)],
    ['Season leaderboard', (mount) => buildLeaderboard(view, 'WINTER', COLORS, mount)],
    ['highlights', (mount) => buildHighlights(view, 'WINTER', COLORS, mount)],
    ['unpicked Movies', (mount) => buildUnpickedCards(view, 'WINTER', TODAY, mount)],
    ['unpicked Movies with none released', (mount) => buildUnpickedCards(view, 'FALL', TODAY, mount)],
    ['candidates for Hits & Bombs', (mount) => buildYearUnpickedCards(view, TODAY, COLORS, mount, null)],
  ])('keeps its %s', (_surface, build) => {
    expect(lines(drawn(build))).toMatchSnapshot();
  });
});

describe('a Campaign scoring more than the box office', () => {
  const NOMINATED = {
    body: 'oscars', category: 'Best Picture', nominee: 'Bravo', nominated_on: '2027-02-10',
  };

  function scored({ rules = {}, movies = MOVIES, swaps = [] } = {}) {
    return viewOf(sampleCampaign({ ...RULES_2027, ...rules }, movies), sampleSlices(movies), swaps);
  }

  const withOscars = MOVIES.map((movie) => (movie.id === 'tt2'
    ? { ...movie, awards: [NOMINATED], parts: { ...movie.parts, oscars: 10 } }
    : movie));

  const text = (html) => html.replace(/<[^>]*>/g, '').trim();
  const headings = (html) => [...html.matchAll(/<th[ >].*?<\/th>/gs)].map(([th]) => text(th)).filter(Boolean);
  const rowOf = (html, id) => html.match(new RegExp(`<tr[^>]*data-imdb="${id}".*?</tr>`, 's'))[0];
  const cells = (row) => [...row.matchAll(/<td.*?<\/td>/gs)].map(([td]) => text(td));
  const picks = (view) => drawn((mount) => buildPicksTable(view, 'WINTER', COLORS, mount));

  describe('the picks table', () => {
    it('shows Score, Profit, each scored part and the Score rank', () => {
      const html = picks(scored());
      expect(headings(html)).toEqual(['#', 'Movie', 'Score', 'Profit', 'Metacritic', 'Diminishing', 'Rank']);
      expect(cells(rowOf(html, 'tt2')).slice(2, 7)).toEqual(['330.0m', '$50.0m', '280.0m', '0', '#1']);
      expect(html).toContain("Score rank within the movie's release season");
    });

    it('shows Oscars once a Movie in the Campaign has been nominated', () => {
      expect(headings(picks(scored()))).not.toContain('Oscars');

      const html = picks(scored({ movies: withOscars }));
      expect(headings(html)).toEqual([
        '#', 'Movie', 'Score', 'Profit', 'Metacritic', 'Oscars', 'Diminishing', 'Rank',
      ]);
      expect(rowOf(html, 'tt2')).toMatch(/oscar-nominated">Bravo<\/span><\/a><button[^>]*oscar-trophy/);
    });

    it('has no column for a category that is off', () => {
      const html = picks(scored({ rules: { box_office: { on: false }, diminishing_returns: { on: false } } }));
      expect(headings(html)).toEqual(['#', 'Movie', 'Score', 'Metacritic', 'Rank']);
    });

    it('opens the breakdown from the Score, and drops every other figure on a small screen', () => {
      const html = picks(scored());
      const row = rowOf(html, 'tt2');
      expect(row).toMatch(/<td class="[^"]*scorecard-score"><button[^>]*score-trigger[^>]*data-detail="[^"]*Breakeven/);

      const kept = html.replace(/<(th|td) class="[^"]*draft-part[^"]*".*?<\/\1>/gs, '');
      expect(headings(kept)).toEqual(['#', 'Movie', 'Score', 'Rank']);
      expect(cells(rowOf(kept, 'tt2')).slice(2, 4)).toEqual(['330.0m', '#1']);
    });

    it('keeps an emptied slot as wide as the rows around it', () => {
      const html = picks(scored({ swaps: [{ slotImdbId: 'tt3', replacementImdbId: null }] }));
      const ghost = html.match(/<tr class="draft-row-ghost.*?<\/tr>/s)[0];
      expect(cells(ghost)).toHaveLength(cells(rowOf(html, 'tt2')).length);
    });

    it('has the same columns on Hits & Bombs, beside the Season', () => {
      const html = drawn((mount) => buildYearPicksTable(scored(), COLORS, mount));
      expect(headings(html)).toEqual([
        '#', 'Movie', 'Season', 'Score', 'Profit', 'Metacritic', 'Diminishing', 'Rank',
      ]);
      expect(cells(rowOf(html, 'tt8')).slice(3, 7)).toEqual(['1.100b', '$1.000b', '200.0m', '-100.0m']);
    });
  });

  describe('the Season leaderboard', () => {
    const board = (view) => drawn((mount) => buildLeaderboard(view, 'WINTER', COLORS, mount));

    it('shows and orders by Score, in points', () => {
      const html = board(scored());
      expect([...html.matchAll(/data-user="(\w+)"/g)].map(([, id]) => id)).toEqual(['bo', 'ann']);
      expect(html).toMatch(/draft-lb-total"><span class="text-pos">470\.0m</);
      expect(html).toContain('+330.0m');
      expect(html.replace(/data-detail="[^"]*"/g, '')).not.toContain('$');
    });
  });

  describe('the highlights', () => {
    const tiles = (view) => {
      const html = drawn((mount) => buildHighlights(view, 'WINTER', COLORS, mount));
      return Object.fromEntries(html.split('<div class="draft-hl-tile').slice(1).map((tile) => {
        const [label, ...rest] = [...tile.matchAll(/draft-hl-(?:label|value|sub|tagline)">(.*?)<\/div>/gs)]
          .map(([, inner]) => text(inner));
        return [label, rest];
      }));
    };

    it('rank on Score and say so', () => {
      expect(tiles(scored())).toEqual({
        'Steal of the Draft': ['Bravo', 'Bo &middot; Pick #2 &rarr; Score rank #1', 'Lowest pick with the highest score'],
        'Bust of the Draft': ['Alpha', 'Ann &middot; Pick #1 &rarr; Score rank #4', 'Highest pick with the lowest score'],
        'Critics’ Favourite': ['Bravo', 'Bo &middot; 88 (+280m)', 'Best Metacritic rating'],
        'Mr. Consistent': ['Ann', '50.0m range across picks', 'Smallest gap between best and worst pick'],
        'Biggest Winner': ['Bravo', 'Bo &middot; +330.0m', 'Highest single-pick score'],
        'Biggest Loser': ['Delta', 'Bo &middot; +140.0m', 'Lowest single-pick score'],
      });
    });

    it('keep Highest ROI where Metacritic is off', () => {
      const shown = tiles(scored({ rules: { metacritic: { on: false } } }));
      expect(shown).toHaveProperty('Highest ROI');
      expect(shown).not.toHaveProperty('Critics’ Favourite');
    });
  });

  it('lists the unpicked Movies by Score, in points', () => {
    const html = drawn((mount) => buildUnpickedCards(scored(), 'WINTER', TODAY, mount));
    expect(headings(html).slice(0, 3)).toEqual(['Movie', 'Score', 'Rank']);
    expect(html.indexOf('Foxtrot')).toBeLessThan(html.indexOf('Echo'));
    expect(cells(rowOf(html, 'tt6'))).toEqual(['Foxtrot', '310.0m', '#2']);
    expect(rowOf(html, 'tt6')).toContain('score-trigger');
  });
});

describe('an alt', () => {
  const alt = sampleMovie('tt0', 'Alternate', { user: 'ann', type: 'alt', pick: 9, profit: 900 });
  const third = sampleMovie('tt10', 'Third', { user: 'ann', type: 'seasonal', pick: 7, profit: 10 });

  it('is listed after three seasonal Picks, and left out of the total', () => {
    const view = viewOf(sampleCampaign(BOX_OFFICE_ONLY, [...MOVIES, third, alt]), []);
    const html = drawn((mount) => buildLeaderboard(view, 'WINTER', COLORS, mount));
    expect(html).toMatch(/draft-lb-pick-name">Alt: <a[^>]*>Alternate<\/a>/);
    expect(html).toMatch(/draft-lb-total"><span class="text-pos">\$410\.0m</);
    expect(html).toMatch(/text-neu" title="An alt scores nothing">\+\$900\.0m</);
  });
});
