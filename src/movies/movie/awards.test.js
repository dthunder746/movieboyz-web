import { describe, expect, it } from 'vitest';

import { awardsMarkup } from './awards.js';
import { buildMovieView } from './view.js';

function award(body, category, nominee, { won = null, nominated = '2028-01-20' } = {}) {
  return { body, category, nominee, tier: 'other', nominated_on: nominated, won_on: won };
}

function draw(awards) {
  const slice = { release_year: 2027, movies: [{ imdb_id: 'tt1', title: 'A Hit', awards }] };
  return awardsMarkup(buildMovieView({ imdbId: 'tt1', slices: [slice], campaigns: [] }).awards);
}

// Each body as its heading and the text of its rows' cells.
function groups(markup) {
  const text = (html) => html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
  return markup.split('<div class="movie-award-body">').slice(1).map((group) => ({
    heading: text(group.match(/<h3[^>]*>(.*?)<\/h3>/)[1]),
    rows: [...group.split('<tbody>')[1].matchAll(/<tr>(.*?)<\/tr>/g)]
      .map(([, row]) => [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(([, cell]) => text(cell))),
  }));
}

describe('the Awards section', () => {
  it('groups by body, each with its counts and its wins first', () => {
    const markup = draw([
      award('bafta', 'Best Film', 'A Hit', { nominated: '2028-01-10' }),
      award('oscars', 'Best Director', 'Ann'),
      award('oscars', 'Best Picture', 'Bo & Co', { won: '2028-03-12' }),
      award('bafta', 'Best Sound', 'Cy', { nominated: '2028-01-10', won: '2028-02-15' }),
    ]);

    expect(groups(markup)).toEqual([
      {
        heading: 'Oscars · 2 nominations, 1 win',
        rows: [
          ['Won', 'Best Picture', 'Bo & Co', 'Mar 12 2028'],
          ['Nominated', 'Best Director', 'Ann', 'Jan 20 2028'],
        ],
      },
      {
        heading: 'BAFTA · 2 nominations, 1 win',
        rows: [
          ['Won', 'Best Sound', 'Cy', 'Feb 15 2028'],
          ['Nominated', 'Best Film', 'A Hit', 'Jan 10 2028'],
        ],
      },
    ]);
  });

  it('names all four bodies', () => {
    const markup = draw(['sag', 'bafta', 'golden_globes', 'oscars'].map((body) => award(body, 'Best', 'Ann')));

    expect(groups(markup).map((group) => group.heading.split(' · ')[0]))
      .toEqual(['Oscars', 'Golden Globes', 'SAG', 'BAFTA']);
  });

  it('puts the trophy on a win only', () => {
    expect(draw([award('sag', 'Best Ensemble', 'Ann', { won: '2028-02-20' })])).toContain('<svg');
    expect(draw([award('sag', 'Best Ensemble', 'Ann')])).not.toContain('<svg');
  });

  it('is absent for a Movie with no Awards', () => {
    expect(draw([])).toBe('');
    expect(draw(undefined)).toBe('');
  });

  it('escapes what the artifact supplies', () => {
    expect(draw([award('oscars', '<b>Best</b>', '<i>Ann</i>')])).not.toMatch(/<[bi]>/);
  });
});
