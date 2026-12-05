require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Send to Fastmail in the simulator");

const sendToFastmail = (replies) => {
  const sim = nrSimulation({
    drafts: [{ uuid: "SIM-EMAIL", content: nrSimFixture("email.md") }],
    replies: JSON.parse(nrSimFixture(replies)),
    answers: { "Send to Fastmail": "yes" },
  });
  sim.run("Send to Fastmail", "SIM-EMAIL");
  return sim;
};

test.section("a draft is created");

const sim = sendToFastmail("replies/fastmail.json");
assertRecordedFlow(test, "nr/send-to-fastmail", sim);

const created = sim.entries.filter((entry) => entry.type == "http").pop()?.detail.body.methodCalls[0][1].create.draft;
test.assertDeepEqual(
  { from: created.from, to: created.to, cc: created.cc, subject: created.subject },
  {
    from: [{ email: "writer@example.com" }],
    to: [{ name: "Pat Example", email: "pat@example.com" }],
    cc: [{ name: null, email: "coach@example.com" }],
    subject: "Notes from today",
  },
  "the Fastmail draft has the draft's sender, recipients and subject",
);
test.assert(created.bodyValues.text.value.endsWith("---\nFixture Writer\n[writer.example.com](https://writer.example.com/)"), "and the signature");
test.assert(created.bodyValues.text.value.startsWith("Hi Pat,"), "the body leaves out the title and the email fields");
test.assertDeepEqual(
  sim.events.filter((event) => event.startsWith("prompt:")),
  ["prompt: Send to Fastmail"],
  "nothing is missing, so the only prompt is the signature question",
);
test.assertIncludes(sim.events, "message(success): Fastmail draft created for Pat Example", "success names the recipient");
test.assertEqual(sim.events.some((event) => event.startsWith("context:")), false, "the action neither fails nor cancels");
test.assertEqual(sim.findDraft("SIM-EMAIL").isTrashed, false, "the script leaves the draft where it is; After Success is the user's setting");

test.section("Fastmail refuses the request");

const refused = sendToFastmail("replies/fastmail-unauthorized.json");
assertRecordedFlow(test, "nr/send-to-fastmail-unauthorized", refused);

test.assertIncludes(
  refused.events,
  "context: fail: Fastmail Error: 401 - Session Request Failed",
  "the action fails with Fastmail's error",
);
test.assertDeepEqual(refused.unverified, [], "nothing it relies on is unverified");

test.summary();
