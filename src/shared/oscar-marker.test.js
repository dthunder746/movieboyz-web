import { describe, expect, it } from 'vitest';

import { oscarNameClass, oscarRecord, oscarTrophy } from './oscar-marker.js';
import everyPart from './testing/fixtures/contract-4-every-part.json';

const HIT = everyPart.movies.find((movie) => movie.imdb_id === 'tt4000001');

function award(category, { won = null, nominated = '2026-07-01', body = 'oscars', nominee = 'Someone' } = {}) {
  return { body, category, nominee, tier: 'other', nominated_on: nominated, won_on: won };
}

const record = (awards, campaign = everyPart) => oscarRecord(campaign, HIT, { awards });

const NOMINATED = [award('Best Sound'), award('Best Picture')];
const WON = [award('Best Sound'), award('Best Picture', { won: '2026-07-20' })];

describe('oscarRecord', () => {
  it('is nothing for a Movie with no Oscar nomination', () => {
    expect(record([])).toBeNull();
    expect(record(undefined)).toBeNull();
    expect(record([award('Best Film', { body: 'bafta' })])).toBeNull();
  });

  it('is nothing where the Campaign does not score the Oscars', () => {
    const campaign = {
      ...everyPart, ruleset: { ...everyPart.ruleset, oscars: { ...everyPart.ruleset.oscars, on: false } },
    };
    expect(record(WON, campaign)).toBeNull();
  });

  it('is nothing until the nomination counts towards the Score', () => {
    expect(record([award('Best Picture', { nominated: '2026-08-07' })])).toBeNull();
  });
});

describe('the marker on a name', () => {
  it('is dashed and outlined for a nomination', () => {
    expect(oscarNameClass(record(NOMINATED))).toBe('oscar-nominated');
    expect(oscarTrophy('A Hit', record(NOMINATED))).toContain('fill="none"');
  });

  it('is solid and filled for a win', () => {
    expect(oscarNameClass(record(WON))).toBe('oscar-won');
    expect(oscarTrophy('A Hit', record(WON))).toContain('fill="currentColor"');
  });

  it('stays dashed after a ceremony the Movie won nothing at', () => {
    const afterCeremony = { ...everyPart, latest_date: '2026-12-31' };
    expect(oscarNameClass(record(NOMINATED, afterCeremony))).toBe('oscar-nominated');
  });

  it('is absent from a Movie with no record', () => {
    expect(oscarNameClass(null)).toBe('');
    expect(oscarTrophy('A Hit', null)).toBe('');
  });
});

describe('the details on the trophy', () => {
  // The details travel escaped in an attribute.
  const details = (awards) => oscarTrophy('A Hit', record(awards))
    .match(/data-detail="([^"]*)"/)[1]
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

  it('give the counts and points, then the categories with wins first', () => {
    const text = details(WON).replace(/<[^>]+>/g, '|');
    expect(text).toMatch(/2 nominations, 1 win\|+\+260\.0m/);
    expect(text.indexOf('Best Picture')).toBeLessThan(text.indexOf('Best Sound'));
    expect(text).toMatch(/Best Picture\|+Won/);
  });

  it('name the nominee where a category holds two', () => {
    const text = details([
      award('Best Actor', { nominee: 'Ann' }), award('Best Actor', { nominee: 'Bo' }), award('Best Sound'),
    ]);
    expect(text).toContain('Best Actor (Ann)');
    expect(text).toContain('Best Actor (Bo)');
    expect(text).not.toContain('Best Sound (');
  });

  it('escape what the artifact supplies', () => {
    expect(details([award('<b>Best</b>')])).not.toContain('<b>');
  });
});
