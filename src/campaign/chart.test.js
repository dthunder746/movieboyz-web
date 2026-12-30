import { beforeEach, describe, expect, it, vi } from 'vitest';

import contract4 from '../shared/testing/fixtures/contract-4.json';
import everyPart from '../shared/testing/fixtures/contract-4-every-part.json';

import { buildChart } from './chart.js';

const COLORS = { chris: '#123456', marcus: '#654321' };

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null });
  vi.stubGlobal('document', {
    getElementById: () => null,
    documentElement: { getAttribute: () => 'dark' },
  });
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
  vi.stubGlobal('Chart', class {
    constructor(_canvas, config) { this.config = config; }
  });
});

// What the chart says on its last day: each line's name and tooltip figure, and
// a mark on the axis.
function drawn(campaign, users = [], movies = []) {
  const { data, options } = buildChart(campaign, users, movies, COLORS).config;
  return {
    axis: options.scales.y.ticks.callback(-50),
    tooltips: data.datasets.map((dataset) => options.plugins.tooltip.callbacks.label({
      dataset, parsed: dataset.data.at(-1),
    })),
  };
}

describe('the chart of a Campaign scoring the box office alone', () => {
  it('draws money', () => {
    expect(drawn(contract4)).toMatchInlineSnapshot(`
      {
        "axis": "-$50.0m",
        "tooltips": [
          " Chris: $0",
          " Marcus: -$16.2m",
        ],
      }
    `);
    expect(drawn(contract4, ['marcus'])).toMatchInlineSnapshot(`
      {
        "axis": "-$50.0m",
        "tooltips": [
          " A Hit: $70.0m",
        ],
      }
    `);
    expect(drawn(contract4, [], contract4.movies.map((movie) => movie.imdb_id))).toMatchInlineSnapshot(`
      {
        "axis": "-$50.0m",
        "tooltips": [
          " Masters of the Universe: -$86.2m",
          " A Hit: $70.0m",
        ],
      }
    `);
  });
});

describe('the chart of a Campaign scoring more than the box office', () => {
  it('draws Score in points for Users and Movies', () => {
    expect(drawn(everyPart)).toEqual({ axis: '-50.0m', tooltips: [' Chris: 0', ' Marcus: -126.2m'] });
    expect(drawn(everyPart, ['marcus'])).toEqual({ axis: '-50.0m', tooltips: [' A Hit: 100.0m'] });
  });
});
