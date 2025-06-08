/**
 * Removes all occurrences of file path tokens in the text that start with "./File:"
 * and continue with non-whitespace characters until the first whitespace.
 *
 * @param {string} text - The input text that may contain file paths.
 * @returns {string} - The text with the file paths removed.
 */
export function removeFilePaths(text) {
  return text.replace(/\.\/File:[^\s]+/g, "");
}
