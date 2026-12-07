require("../Tests/fixtures/assertions.js");
require("shared/libraries/DraftsRuntime.js");

const test = new TestAssertions("DraftsRuntime");

test.section("wikiLink()");

test.assertEqual(DraftsRuntime.wikiLink("BVR Coaching"), "[[BVR Coaching]]", "a plain title is wrapped as it is");
test.assertEqual(
  DraftsRuntime.wikiLink("Attendance: MSGB 26/27 Winter"),
  "[[Attendance: MSGB 26\\/27 Winter]]",
  "a slash is escaped, so Drafts does not read it as a section marker",
);
test.assertEqual(DraftsRuntime.wikiLink("a/b/c"), "[[a\\/b\\/c]]", "every slash is escaped");

test.summary();
