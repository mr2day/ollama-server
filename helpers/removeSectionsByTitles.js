import { removeSectionByTitle } from "./removeSectionByTitle.js";

/**
 * Removes multiple sections from the text by applying removeSectionByTitle
 * for each title provided in the array.
 *
 * @param {string} text - The full text.
 * @param {string[]} titles - Array of uppercase titles to remove (each title and its subsequent block).
 * @returns {string} - The text with all specified sections removed.
 */
export function removeSectionsByTitles(text, titles) {
  for (const title of titles) {
    text = removeSectionByTitle(text, title);
  }
  return text;
}
