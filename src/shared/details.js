// Details that open from a figure or a symbol, by hover, tap or keyboard focus.
//
// The content rides on the trigger, so one set of listeners serves a page
// however often its tables are redrawn.

import { escapeHtml } from './format.js';

export const DETAIL_TRIGGER = '[data-detail]';

// `inner` and `content` are markup, already escaped where they need it.
export function detailTrigger(inner, content, { label, className = '' }) {
  return `<button type="button" class="${`detail-trigger ${className}`.trim()}"`
    + ` aria-label="${escapeHtml(label)}" data-detail="${escapeHtml(content)}">${inner}</button>`;
}

let mounted = false;
let current = null;
let lastPointer = 'mouse';

function close() {
  current?.popover.dispose();
  current = null;
}

function open(trigger) {
  if (current?.trigger === trigger) return;
  close();
  const popover = new window.bootstrap.Popover(trigger, {
    content: trigger.dataset.detail,
    html: true,
    trigger: 'manual',
    placement: 'auto',
    container: 'body',
    customClass: 'detail-popover',
    // Tabulator replaces cells as it redraws, which would strand a fade out.
    animation: false,
  });
  popover.show();
  current = { trigger, popover };
}

const triggerOf = (event) => event.target.closest?.(DETAIL_TRIGGER) ?? null;

// Safe to call again: a page mounts once.
export function mountDetails() {
  if (mounted || !window.bootstrap?.Popover) return;
  mounted = true;

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    const trigger = triggerOf(event);
    if (trigger) open(trigger);
    else close();
  });

  document.addEventListener('pointerdown', (event) => {
    lastPointer = event.pointerType;
    if (current && triggerOf(event) !== current.trigger) close();
  }, true);

  // On the way down, before Tabulator reads the click as a row selection.
  document.addEventListener('click', (event) => {
    const trigger = triggerOf(event);
    if (!trigger) return;
    event.stopPropagation();
    if (current?.trigger === trigger && lastPointer !== 'mouse') close();
    else open(trigger);
  }, true);

  // `:focus-visible` leaves out the focus a tap gives, which the click handles.
  document.addEventListener('focusin', (event) => {
    const trigger = triggerOf(event);
    if (trigger?.matches(':focus-visible')) open(trigger);
  });
  document.addEventListener('focusout', close);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  // Focus scrolls its trigger into view, which must not close what it opened.
  document.addEventListener('scroll', () => {
    if (!current?.trigger.matches(':focus-visible')) close();
  }, true);
}
