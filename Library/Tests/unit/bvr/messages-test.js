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
    const item = { buttons: [] };
    item.addButton = (name) => item.buttons.push(name);
    item.send = () => sent.push({ kind, to: item.toRecipients, subject: item.subject, body: item.body }) > 0;
    item.show = () => sent.push({ kind, title: item.title, body: item.message }) > 0;
    return item;
  },
});
/** @type {any} */ (globalThis).Message = outbox("text");
/** @type {any} */ (globalThis).Mail = outbox("email");
/** @type {any} */ (globalThis).Prompt = outbox("system");

const templateTags = { team_name: "Hoops", coach: "", year: 2026, assistants: ["AA", "BB"] };

test.section("text");

let message = meesageFactory({ type: "text", recipients: ["555-0101"], bodyText: "Absent from [[team_name]]:", templateTags });
message.compose(["Alex", "Bea", "Cy"]);
test.assertDeepEqual(tagNames.splice(0), ["team_name", "coach"], "only string tags are set, an empty one included");
message.send();
test.assertDeepEqual(
  sent.splice(0),
  [{ kind: "text", to: ["555-0101"], subject: undefined, body: "Absent from Hoops: Alex, Bea and Cy" }],
  "the text lists the names after the filled body",
);

const report = new TextMessage({ type: "text", recipients: ["555-0101"], bodyText: "Score: [[team_name]]", templateTags });
report.compose();
report.send();
test.assertEqual(sent.splice(0)[0].body, "Score: Hoops", "a text with no names is the body alone");
tagNames.splice(0);

test.section("email");

message = meesageFactory({
  type: "email",
  recipients: ["office@example.com"],
  ccRecipients: ["alex@example.com"],
  subjectLine: "[[team_name]] attendance",
  bodyText: "Absent today:\n",
  templateTags,
});
message.compose(["Alex", "Bea"]);
test.assertDeepEqual(tagNames.splice(0), ["team_name", "coach"], "only string tags are set, an empty one included");
message.send();
test.assertDeepEqual(
  sent.splice(0),
  [{ kind: "email", to: ["office@example.com"], subject: "Hoops attendance", body: "Absent today:\n- Alex\n- Bea\n" }],
  "the email fills its subject and lists one name per line",
);

test.section("system");

message = meesageFactory({ type: "system", recipients: [], bodyText: "Absent:" });
message.compose(["Alex", "Bea"]);
message.send();
test.assertDeepEqual(
  sent.splice(0),
  [{ kind: "system", title: "Message Preview", body: "Absent: Alex and Bea" }],
  "the preview shows the body and the names",
);

test.summary();
