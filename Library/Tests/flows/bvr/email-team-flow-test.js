require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Email Team in the simulator");

const sim = bvrSimulation({
  "Select Team": "fixture-us",
  "Email Team": { button: "create", fields: { subject: "Practice moved to Field 3" } },
});
sim.run("Email Team");

assertRecordedFlow(test, "bvr/email-team", sim);

test.section("the email draft");

const email = sim.findDraft(sim.editor.uuid);
test.assertLines(
  email.content.split("\n").slice(0, 6),
  [
    "# FU Team Email: Practice moved to Field 3",
    "",
    "To: player.one@example.com, player.two@example.com, parent.one@example.com",
    "CC: Fixture Coach <coach@example.com>",
    "Subject: Practice moved to Field 3",
    "",
  ],
  "it goes to every player and parent, copies the season's CC staff and has the subject",
);
test.assert(email.isArchived, "it is archived, so it stays out of the inbox");
test.assert(email.tags.includes("bvr/fixture/us"), "it is tagged for the team");
test.assertEqual(sim.findDraft("SIM-TEAM-EMAILS").content, bvrSimFixture("team-emails.md"), "the email list is left alone");

test.summary();
