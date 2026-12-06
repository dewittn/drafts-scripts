require("../Tests/fixtures/assertions.js");
require("modules/bvr/messages/message_factory.js");

const test = new TestAssertions("BVR messages");

const tagNames = [];
const sent = [];

/** @type {any} */ (globalThis).Draft = {
  create: () => {
    const tags = {};
    return {
      setTemplateTag: (name, value) => {
        tags[name] = value;
        tagNames.push(name);
      },
      processTemplate: (text) => `${text}`.replace(/\[\[(\w+)\]\]/g, (match, name) => tags[name] ?? match),
    };
  },
};
const outbox = (kind) => ({
  create: () => {
    const item = {};
    item.send = () => sent.push({ kind, to: item.toRecipients, subject: item.subject, body: item.body }) > 0;
    return item;
  },
});
/** @type {any} */ (globalThis).Message = outbox("text");
/** @type {any} */ (globalThis).Mail = outbox("email");

const templateTags = { team_name: "Hoops", coach: "", year: 2026, assistants: ["AA", "BB"] };
const origin = "Hoops's game report message 1";
const readFromFile = (config) => config;
const build = (config) => {
  const built = messageFactory(config, origin);
  return "message" in built ? built.message : undefined;
};
const problem = (config) => {
  const built = messageFactory(readFromFile(config), origin);
  return "problem" in built ? built.problem : undefined;
};

test.section("text");

let message = build({ type: "text", recipients: ["555-0101"], bodyText: "Absent from [[team_name]]:", templateTags });
message?.compose(["Alex", "Bea", "Cy"]);
test.assertDeepEqual(tagNames.splice(0), ["team_name", "coach"], "only string tags are set, an empty one included");
message?.send();
test.assertDeepEqual(
  sent.splice(0),
  [{ kind: "text", to: ["555-0101"], subject: undefined, body: "Absent from Hoops: Alex, Bea and Cy" }],
  "the text lists the names after the filled body",
);

message = build({ type: "text", recipients: ["555-0101"], bodyText: "Score: [[team_name]]", templateTags });
message?.compose();
message?.send();
test.assertEqual(sent.splice(0)[0]?.body, "Score: Hoops", "a text with no names is the body alone");
tagNames.splice(0);

test.section("email");

const attendanceEmail = {
  type: /** @type {const} */ ("email"),
  recipients: ["office@example.com"],
  ccRecipients: ["alex@example.com"],
  subjectLine: "[[team_name]] attendance",
  bodyText: "Absent today:\n",
  templateTags,
};
message = build(attendanceEmail);
message?.compose(["Alex", "Bea"]);
test.assertDeepEqual(tagNames.splice(0), ["team_name", "coach"], "only string tags are set, an empty one included");
message?.send();
test.assertDeepEqual(
  sent.splice(0),
  [{ kind: "email", to: ["office@example.com"], subject: "Hoops attendance", body: "Absent today:\n- Alex\n- Bea\n" }],
  "an attendance email fills its subject and lists one name per line",
);

message = build({
  type: "email",
  recipients: ["coach@example.com"],
  subjectLine: "[[team_name]] game report",
  bodyText: "Final: [[team_name]] won.",
  templateTags,
});
message?.compose();
message?.send();
test.assertDeepEqual(
  sent.splice(0),
  [{ kind: "email", to: ["coach@example.com"], subject: "Hoops game report", body: "Final: Hoops won." }],
  "a game report email, which has no names, still gets its subject and body",
);
tagNames.splice(0);

test.section("setup mistakes");

test.assertEqual(
  problem({ type: "email", recipients: ["coach@example.com"], bodyText: "Final" }),
  "Hoops's game report message 1 is an email with no subjectLine. Fix it in teams.yaml or the team's level file.",
  "an email with no subject line is refused, naming the team and message",
);
test.assertEqual(
  problem({ type: "system", recipients: [], bodyText: "Absent:" }),
  "Hoops's game report message 1 has the unknown type \"system\". Fix it in teams.yaml or the team's level file.",
  "an unknown type is refused, naming the type, the team and the message",
);
test.assertDeepEqual(sent, [], "and nothing is sent");

test.summary();
