/** Offers generated text as a file download. */

import { today } from './format.js';

export function downloadFile(filename, content, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = filename;
  link.click();
  // Some browsers start the download with a delay
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** 'Lock-collection-2026-12-31.csv' */
export const datedFilename = (parts, extension) => `${[...parts, today()].join('-')}.${extension}`;
