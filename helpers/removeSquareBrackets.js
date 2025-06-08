/**
 * Removes all substrings enclosed in square brackets from a given text.
 *
 * @param {string} text - The input text which may contain square bracket content.
 * @returns {string} - The text with all [bracketed content] removed.
 */
export function removeSquareBrackets(text) {
  return text.replace(/\[.*?\]/g, "");
}
