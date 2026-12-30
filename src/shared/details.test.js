import { beforeEach, describe, expect, it, vi } from 'vitest';

const listeners = {};
const shown = [];
let open = null;

globalThis.document = {
  addEventListener: (type, listener) => { (listeners[type] ??= []).push(listener); },
};
globalThis.window = {
  bootstrap: {
    Popover: class {
      constructor(trigger, options) { this.trigger = trigger; this.options = options; }

      show() { open = this; shown.push(this.options.content); }

      dispose() { open = null; }
    },
  },
};

const { detailTrigger, mountDetails } = await import('./details.js');
mountDetails();
mountDetails();

function trigger(content) {
  const node = { dataset: { detail: content }, matches: () => false };
  node.closest = () => node;
  return node;
}
const elsewhere = { closest: () => null };

function fire(type, target, extra = {}) {
  const event = { target, stopPropagation: vi.fn(), preventDefault: vi.fn(), ...extra };
  for (const listener of listeners[type] ?? []) listener(event);
  return event;
}

function tap(target) {
  fire('pointerover', target, { pointerType: 'touch' });
  fire('pointerdown', target, { pointerType: 'touch' });
  return fire('click', target);
}

beforeEach(() => {
  fire('pointerdown', elsewhere, { pointerType: 'mouse' });
  shown.length = 0;
});

describe('details on a trigger', () => {
  it('open on hover and close when the pointer leaves', () => {
    const score = trigger('breakdown');
    fire('pointerover', score, { pointerType: 'mouse' });
    expect(open.options.content).toBe('breakdown');
    fire('pointerover', elsewhere, { pointerType: 'mouse' });
    expect(open).toBeNull();
  });

  it('open on a tap, and close on a second or on a tap elsewhere', () => {
    const score = trigger('breakdown');
    tap(score);
    expect(open.trigger).toBe(score);
    tap(score);
    expect(open).toBeNull();
    tap(score);
    tap(elsewhere);
    expect(open).toBeNull();
  });

  it('stay open through a mouse click on the trigger', () => {
    const score = trigger('breakdown');
    fire('pointerover', score, { pointerType: 'mouse' });
    fire('pointerdown', score, { pointerType: 'mouse' });
    fire('click', score);
    expect(open.trigger).toBe(score);
  });

  it('move to the next trigger tapped, one open at a time', () => {
    const trophy = trigger('oscars');
    tap(trigger('breakdown'));
    tap(trophy);
    expect(open.trigger).toBe(trophy);
    expect(shown).toEqual(['breakdown', 'oscars']);
  });

  it('keep a click from also selecting the row, and leave other clicks alone', () => {
    expect(tap(trigger('breakdown')).stopPropagation).toHaveBeenCalled();
    expect(tap(elsewhere).stopPropagation).not.toHaveBeenCalled();
  });

  it('close on Escape and on scroll', () => {
    tap(trigger('breakdown'));
    fire('keydown', elsewhere, { key: 'Escape' });
    expect(open).toBeNull();
    tap(trigger('breakdown'));
    fire('scroll', elsewhere);
    expect(open).toBeNull();
  });
});

describe('details on a focused trigger', () => {
  it('stay open as the browser scrolls it into view', () => {
    const score = trigger('breakdown');
    score.matches = () => true;
    fire('focusin', score);
    fire('scroll', elsewhere);
    expect(open.trigger).toBe(score);
    fire('focusout', score);
    expect(open).toBeNull();
  });
});

describe('detailTrigger', () => {
  it('carries its content escaped', () => {
    expect(detailTrigger('10m', '<div class="a">x</div>', { label: 'Score "10m"' }))
      .toBe('<button type="button" class="detail-trigger" aria-label="Score &quot;10m&quot;"'
        + ' data-detail="&lt;div class=&quot;a&quot;&gt;x&lt;/div&gt;">10m</button>');
  });
});
