/** Reading and writing CSV files. */

/** Semicolons and a byte order mark are what Excel expects in most European countries. */
export function toCsv(rows) {
  const cell = (value) => {
    const text = String(value ?? '');
    return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `\ufeff${rows.map((row) => row.map(cell).join(';')).join('\r\n')}`;
}

/** Accepts semicolons, tabs and commas. Returns rows of cells, without empty rows. */
export function parseCsv(input) {
  const text = input.replace(/^\ufeff/, '');
  const separator = detectSeparator(text.split('\n', 1)[0]);
  const rows = [];
  let row = [];
  let cell = '';
  let isQuoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[i++]; // Two quotes stand for one
      else isQuoted = false;
    } else if (char === '"' && !cell) {
      isQuoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, '')]);
  return rows.filter((cells) => cells.some((value) => value.trim()));
}

function detectSeparator(firstLine) {
  const count = (char) => firstLine.split(char).length;
  return [';', '\t', ','].sort((a, b) => count(b) - count(a))[0];
}
