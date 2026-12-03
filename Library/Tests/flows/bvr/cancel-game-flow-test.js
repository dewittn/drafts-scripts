require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Game Canceled in the simulator");

const sim = bvrSimulation({ "Select Team": "fixture-us", "Cancel Game": "game-0" });
sim.run("Game Canceled");

assertRecordedFlow(test, "bvr/cancel-game", sim);

test.section("the email draft");

const email = sim.findDraft(sim.editor.uuid);
test.assertLines(
  email.content.split("\n"),
  [
    "# FU Team Email: Game Canceled (Wednesday 10/14)",
    "",
    "To: player.one@example.com, player.two@example.com, parent.one@example.com",
    "CC: Fixture Coach <coach@example.com>",
    "Subject: Game Canceled (Wednesday 10/14)",
    "",
    "Hello,",
    "",
    "Quick update: Today's game, Wednesday 10/14, against Sample School has been canceled. We will have practice as normal at the usual time.",
    "",
    "If the game is rescheduled, I will let you know the new date as soon as it is set.",
    "",
    "Fixture Coach",
    "",
  ],
  "today's game is canceled in a team email to the same recipients as Email Team",
);
test.assert(email.isArchived, "it is archived");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.summary();
