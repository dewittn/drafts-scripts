require("../Tests/fixtures/assertions.js");
require("shared/libraries/fastmail.js");

const test = new TestAssertions("Fastmail");

let credentialValues = { username: "me@example.com", token: "secret" };
Credential = {
  create: () => ({
    addTextField() {},
    addPasswordField() {},
    authorize: () => true,
    getValue: (key) => credentialValues[key],
  }),
};

let requests = [];
let replies = [];
HTTP = {
  create: () => ({
    request(settings) {
      requests.push(settings);
      const reply = replies.shift();
      return { success: reply.status == 200, statusCode: reply.status, responseText: JSON.stringify(reply.body) };
    },
  }),
};

const sessionReply = {
  status: 200,
  body: { apiUrl: "https://api.example.com/jmap/api/", primaryAccounts: { "urn:ietf:params:jmap:mail": "acc1" } },
};
const lookupReply = {
  status: 200,
  body: {
    methodResponses: [["Mailbox/query", { ids: ["mbox-drafts"] }, "mailbox"]],
  },
};
const createdReply = {
  status: 200,
  body: { methodResponses: [["Email/set", { created: { draft: { id: "email1" } } }, "email"]] },
};

function reset(...queued) {
  requests = [];
  replies = queued;
}

test.section("createDraft");

reset(sessionReply, lookupReply, createdReply);
new Fastmail().createDraft({ subject: "Plain", text: "Body" });
test.assertFalsy(requests[2].data.methodCalls[0][1].create.draft.htmlBody, "omits htmlBody when no HTML is given");
test.assertFalsy(requests[2].data.methodCalls[0][1].create.draft.cc, "omits cc when no one is copied");

test.section("errors");

reset({ status: 401, body: "Unauthorized" });
let result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assertFalsy(result.success, "fails on a bad token");
test.assert(result.error?.includes("401"), "error includes the status code");

reset(sessionReply, {
  status: 200,
  body: { methodResponses: [["error", { type: "unknownMethod" }, "mailbox"]] },
});
result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assert(result.error?.includes("unknownMethod"), "surfaces JMAP method errors");

reset(sessionReply, lookupReply, {
  status: 200,
  body: { methodResponses: [["Email/set", { notCreated: { draft: { type: "invalidProperties", description: "bad to" } } }, "email"]] },
});
result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assert(result.error?.includes("bad to"), "reports notCreated errors");

reset(sessionReply, { status: 200, body: { methodResponses: [] } });
result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assertEqual(result.error, "Fastmail Error: Drafts mailbox not found", "fails when the mailbox lookup gets no reply");

reset(sessionReply, lookupReply, { status: 200, body: { methodResponses: [] } });
result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assertEqual(result.error, "Fastmail Error: No reply to Email/set", "fails when Email/set gets no reply");

reset(sessionReply, lookupReply, { status: 200, body: { methodResponses: [["Email/set", {}, "email"]] } });
result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assertEqual(result.error, "Fastmail Error: Email/set did not return the draft", "fails when Email/set returns no draft");

credentialValues = { username: "", token: "" };
reset();
result = new Fastmail().createDraft({ subject: "Hi", text: "" });
test.assert(result.error?.includes("credentials"), "fails without credentials");
test.assertEqual(requests.length, 0, "makes no requests without credentials");

test.summary();
