import { describe, expect, it } from 'vitest';

import { buildDraftBoard } from './board.js';
import { buildStandingsStrip } from './standings-strip.js';
import { whatifStandings } from './standings.js';
import { applyToRows } from './whatif-store.js';
import { BOX_OFFICE_ONLY, RULES_2027, sampleCampaign } from './testing/sample-campaign.js';

const WATCH_NOTE = 'The Watch bonus stays as published, whatever you swap.';
const BOMB_NOTE = 'A swapped bomb counts against every other player.';

// Bo's bomb is cleared, which lifts Ann's total.
function strip(ruleset) {
  const board = buildDraftBoard({
    ...sampleCampaign(ruleset),
    users: [{ user_id: 'ann', total: 2_000_000 }, { user_id: 'bo', total: 1_000_000 }],
  });
  const { rows } = applyToRows(board.rows, [{ slotImdbId: 'tt9', replacementImdbId: null }]);
  const mount = { innerHTML: '' };
  buildStandingsStrip(board, whatifStandings(board, rows), {}, mount, { enabled: true });
  return mount.innerHTML;
}

function note(ruleset) {
  return strip(ruleset).match(/draft-standings-note">(.*?)</)?.[1] ?? null;
}

describe('the what-if Standings strip', () => {
  it('writes totals and changes as money where the box office is all that scores', () => {
    const html = strip(BOX_OFFICE_ONLY);
    expect(html).toContain('>$52.0m<');
    expect(html).toContain('>+$50.0m<');
  });

  it('writes them without a $ where more than the box office scores', () => {
    const html = strip(RULES_2027);
    expect(html).toContain('>352.0m<');
    expect(html).toContain('>+350.0m<');
    expect(html).not.toContain('$');
  });

  it('says what is approximate only for the rules that are on', () => {
    const watchBonus = { watch_bonus: { on: true } };

    expect(note({ ...RULES_2027, ...watchBonus })).toBe(WATCH_NOTE);
    expect(note({ ...RULES_2027, bomb_mode: 'targeted' })).toBe(BOMB_NOTE);
    expect(note({ ...RULES_2027, ...watchBonus, bomb_mode: 'targeted' })).toBe(`${WATCH_NOTE} ${BOMB_NOTE}`);
  });

  it.each(['split', 'savage'])('says nothing with the Watch bonus off and %s bombs', (bombMode) => {
    expect(note({ ...RULES_2027, bomb_mode: bombMode, watch_bonus: { on: false } })).toBeNull();
  });
});
