require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");

const test = new TestAssertions("ITJ Create Episode Dict");

/** @type {Record<string, unknown>} */
const dataFiles = {
  "/Library/Data/wp_ghost_export.json": {
    data: {
      posts: [
        { type: "post", title: " Episode 12: Finding Home! ", slug: "ep-12-old" },
        { type: "post", title: "Episode 13", slug: "episode-13" },
        { type: "page", title: "Episode 14", slug: "ep-14-old" },
      ],
    },
  },
  "/Library/Data/itj.json": {
    "episode-12": "https://cabin23productions.com/inside-the-journey/episode-12-finding-home/",
    "episode-13": "https://cabin23productions.com/inside-the-journey/episode-13/",
  },
};

/** @type {string[]} */
const savedRedirects = [];

class RedirectDraft {
  constructor() {
    this.content = "";
  }

  update() {
    savedRedirects.push(this.content);
  }
}

setDraftsGlobals({
  FileManager: { createCloud: () => ({ readJSON: (path) => dataFiles[path] }) },
  Draft: RedirectDraft,
});
require("../Actions/cabin23/itj-generate-show-links.js");

test.assertDeepEqual(
  savedRedirects,
  ["301:\n  /ep-12-old/: /episode-12-finding-home/\n"],
  "a title with spaces and punctuation at its ends finds its episode, and a post whose slug has not changed gets no redirect",
);

test.summary();
