require("../Tests/fixtures/assertions.js");
require("modules/bvr/core/PracticePlanTodos.js");

const test = new TestAssertions("PracticePlan Todos");

const plan = [
  "# MS GB Practice Plan: W3",
  "",
  "- [ ] not in the todos section",
  "",
  "## Todos",
  "",
  "Alex:",
  "",
  "- [ ] Confirm bus for Thursday",
  "- [x] Send roster",
  "",
  "Players/Personnel:",
  "",
  "- [ ] ",
  "",
  "Announcements:",
  "",
  "- [ ] Picture day Wednesday",
  "  - [ ] Bring forms",
  "- [x] Uniforms in",
  "",
  "## Monday",
  "",
  "- [ ] Warmup lines",
].join("\n");

test.section("outstanding");

test.assertDeepEqual(
  PracticePlanTodos.outstanding(plan),
  [
    { label: "Alex", items: ["Confirm bus for Thursday"] },
    { label: "Announcements", items: ["Picture day Wednesday", "Bring forms"] },
  ],
  "open tasks in the Todos section, grouped by label, skipping done, empty and outside tasks",
);
test.assertDeepEqual(
  PracticePlanTodos.outstanding("## Todos\n- [ ] Call the AD"),
  [{ label: "", items: ["Call the AD"] }],
  "a task before any label goes in an unlabeled group",
);
test.assertDeepEqual(PracticePlanTodos.outstanding("# Plan\n- [ ] Something"), [], "no Todos section, nothing outstanding");
test.assertDeepEqual(PracticePlanTodos.outstanding(undefined), [], "no content, nothing outstanding");

test.summary();
