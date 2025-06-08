/**
 * Removes a section from the text, starting from the given title (which is on its own line
 * and is followed by a blank line) and removing everything after it until the next title
 * (also an uppercase line followed by a blank line) is encountered.
 * If no next title is found, removes until the end of the text.
 *
 * @param {string} text - The complete text.
 * @param {string} targetTitle - The uppercase title marking the start of the section to remove.
 * @returns {string} - The text with the specified section removed.
 */
export function removeSectionByTitle(text, targetTitle) {
  // Split the text into lines.
  let lines = text.split(/\r?\n/);

  // Find the index of the target title.
  let startIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    // Check if the line equals the target title.
    // Also check if the next line is blank (as required).
    if (
      lines[i].trim() === targetTitle &&
      i + 1 < lines.length &&
      lines[i + 1].trim() === ""
    ) {
      startIndex = i;
      break;
    }
  }

  // If the target title isn't found, return the original text.
  if (startIndex === -1) {
    return text;
  }

  // Find the next title section.
  // A valid title is assumed to be a non-empty line that is entirely uppercase and whose following line is blank.
  let endIndex = lines.length;
  for (let j = startIndex + 1; j < lines.length; j++) {
    const currentLine = lines[j].trim();
    // Check if this line is non-empty and equals its own uppercase version (a simple test for an uppercase title)
    if (currentLine !== "" && currentLine === currentLine.toUpperCase()) {
      // Also check if there's a blank line immediately after this line
      if (j + 1 < lines.length && lines[j + 1].trim() === "") {
        endIndex = j;
        break;
      }
    }
  }

  // Build the new text: everything before the target section plus everything from the next section onward.
  const newLines = lines.slice(0, startIndex).concat(lines.slice(endIndex));
  return newLines.join("\n");
}
