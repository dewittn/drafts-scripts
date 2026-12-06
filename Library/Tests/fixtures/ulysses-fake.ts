if (typeof UlyssesSheet == "undefined") require("shared/libraries/ulysses-v2.js");

type UlyssesFakeReplies = {
  newSheet?: Partial<UlyssesSheetData>;
  readSheet?: Partial<UlyssesSheetData>;
  error?: boolean;
};

type UlyssesFake = UlyssesService & { calls: unknown[][] };

function ulyssesSheet(fields: Partial<UlyssesSheetData>): UlyssesSheet {
  return new UlyssesSheet(JSON.stringify({ title: "", notes: [], keywords: [], isMaterial: false, ...fields }));
}

function ulyssesWith({ newSheet, readSheet, error = false }: UlyssesFakeReplies = {}): UlyssesFake {
  const calls: unknown[][] = [];
  const noReply = () => undefined;
  const recorded = <T>(name: string, reply: () => T) => (...args: unknown[]): T => {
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
