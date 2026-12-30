import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildDraftBoard } from './board.js';
import { buildHighlights } from './highlights.js';
import { buildLeaderboard } from './leaderboard.js';
import { buildPicksTable, buildYearPicksTable } from './picks-table.js';
import { BOX_OFFICE_ONLY, sampleCampaign, sampleSlices } from './testing/sample-campaign.js';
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
