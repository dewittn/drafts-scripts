require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Send to Gmail in the simulator");

const sim = nrSimulation({
  drafts: [{ uuid: "SIM-EMAIL", content: nrSimFixture("email.md") }],
  replies: JSON.parse(nrSimFixture("replies/gmail.json")),
  answers: { "Send to Gmail": ["no", "yes"] },
});
sim.run("Send to Gmail", "SIM-EMAIL");

assertRecordedFlow(test, "nr/send-to-gmail", sim);

test.section("what was sent and opened");

const sent = sim.entries.find((entry) => entry.type == "http")?.detail.body;
test.assertDeepEqual(
  { secret: sent.secret, to: sent.to, cc: sent.cc, subject: sent.subject },
  { secret: "SIM-GMAIL-SECRET", to: '"Pat Example" <pat@example.com>', cc: "coach@example.com", subject: "Notes from today" },
  "the web app gets the secret, quoted recipients, CC and subject",
);
test.assert(!sent.text.includes("Fixture Writer"), "declining the signature leaves it off");
test.assertIncludes(sim.events, "url: googlegmail://", "on iOS, Open Gmail opens the Gmail app");
test.assertEqual(sim.findDraft("SIM-EMAIL").isTrashed, false, "the script leaves the draft where it is; After Success is the user's setting");

test.summary();
