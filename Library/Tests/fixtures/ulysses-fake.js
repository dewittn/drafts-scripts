if (typeof UlyssesSheet == "undefined") require("shared/libraries/ulysses-v2.js");

/**
 * @typedef {object} UlyssesFakeReplies
 * @property {Partial<UlyssesSheetData>} [newSheet]
 * @property {Partial<UlyssesSheetData>} [readSheet]
 * @property {boolean} [error]
 */

/** @typedef {UlyssesService & { calls: unknown[][] }} UlyssesFake */

/**
 * @param {Partial<UlyssesSheetData>} fields
 * @returns {UlyssesSheet}
 */
function ulyssesSheet(fields) {
  return new UlyssesSheet(JSON.stringify({ title: "", notes: [], keywords: [], isMaterial: false, ...fields }));
}

/**
 * @param {UlyssesFakeReplies} [replies]
 * @returns {UlyssesFake}
 */
function ulyssesWith({ newSheet, readSheet, error = false } = {}) {
  /** @type {unknown[][]} */
  const calls = [];
  const noReply = () => undefined;
  /**
   * @template T
   * @param {string} name
   * @param {() => T} reply
   * @returns {(...args: unknown[]) => T}
   */
  const recorded = (name, reply) => (...args) => {
    calls.push([name, ...args]);
    return reply();
  };

  return {
    calls,
    debug: false,
    error,
    errorCode: error ? "1" : undefined,
    errorMessage: error ? "Ulysses said no" : undefined,
    newSheet: recorded("newSheet", () => newSheet && ulyssesSheet(newSheet)),
    readSheet: recorded("readSheet", () => readSheet && ulyssesSheet(readSheet)),
    attachKeywords: recorded("attachKeywords", noReply),
    removeKeywords: recorded("removeKeywords", noReply),
    attachNote: recorded("attachNote", noReply),
    removeNote: recorded("removeNote", noReply),
    open: recorded("open", () => true),
    trash: recorded("trash", noReply),
  };
}
