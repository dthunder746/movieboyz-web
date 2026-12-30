// Builds a Campaign table without a browser and reads back what it would show.

function element() {
  const children = [];
  return {
    style: {},
    dataset: {},
    children,
    getContext: () => ({ measureText: (text) => ({ width: text.length * 7 }) }),
    appendChild: (child) => { children.push(child); },
    addEventListener() {},
  };
}

globalThis.document = {
  createElement: element,
  getElementById: () => null,
  querySelector: () => null,
  addEventListener() {},
};
globalThis.window = { location: { pathname: '/league/movieboyz/2026/' } };

let options = null;
globalThis.Tabulator = class {
  constructor(_selector, given) { options = given; }
};

const { buildCompactTable, buildDetailedTable } = await import('../table.js');

function cellFor(row, field) {
  return { getValue: () => row[field], getRow: () => ({ getData: () => row }) };
}

// What a title formatter puts in the header: its markup, or its text parts.
function header(column) {
  if (!column.titleFormatter) return column.title;
  const made = column.titleFormatter();
  if (typeof made === 'string') return made;
  return [made.textContent ?? made.innerHTML, ...made.children.map((child) => child.textContent)];
}

function readColumn(column, rows) {
  const { formatter, titleFormatter, tooltip, columns, ...settings } = column;
  if (columns) {
    return { ...settings, header: header(column), columns: columns.map((c) => readColumn(c, rows)) };
  }
  return {
    ...settings,
    header: header(column),
    cells: rows.map((row) => {
      const cell = cellFor(row, column.field);
      return formatter ? formatter(cell) : cell.getValue();
    }),
    ...(tooltip && { tooltips: rows.map((row) => tooltip({}, cellFor(row, column.field))) }),
  };
}

function read(build, board, colorMap) {
  const { initialSort, sortMap } = build(board, colorMap);
  const { columns, data, ...settings } = options;
  return { settings, initialSort, sortMap, columns: columns.map((c) => readColumn(c, data)) };
}

export const readCompact = (board, colorMap = {}) => read(buildCompactTable, board, colorMap);
export const readDetailed = (board, colorMap = {}) => read(buildDetailedTable, board, colorMap);
