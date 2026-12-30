require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/MorningPagesWebhook.js");

const test = new TestAssertions("MorningPagesWebhook");

const address = "https://example.com/hook";
const secret = "made-up-sécret";
const sentAt = 1798650000;
Date.now = () => sentAt * 1000 + 987;

/** @param {{ credential?: Record<string, string>, reply?: FakeHTTPReply, request?: HTTP["request"] }} [options] */
function sendWith({ credential = { url: address, secret }, reply = { status: 202 }, request } = {}) {
  const http = new FakeHTTP([reply]);
  if (request) http.request = request;
  const credentials = new FakeCredentials(credential);
  setDraftsGlobals({ HTTP: http, Credential: credentials });

  const logged = [];
  const ui = { displayWarningMessage: (message, details) => logged.push(`${message} ${JSON.stringify(details)}`) };
  const sent = new MorningPagesWebhook(ui).send();
  return { sent, http, credentials, logged };
}

function assertWarned(result, reason, message) {
  test.assertEqual(result.sent, false, `${message}: send() returns false`);
  test.assertEqual(result.logged.length, 1, `${message}: one warning`);
  test.assert(result.logged[0].includes(reason), `${message}: the log says why`);
  test.assert(!/example\.com|sécret/i.test(result.logged[0]), `${message}: the log names no address or secret`);
}

test.section("signature()");

test.assertEqual(
  MorningPagesWebhook.signature("1798650000", secret),
  "446b33ef2a0dc196cbcba74a5890ca8f953110a26e20197b1e6acb56940f831d",
  "matches node:crypto for the timestamp and a full stop, with the secret read as UTF-8",
);

test.section("a successful send");

const accepted = sendWith();
test.assertEqual(accepted.sent, true, "a 202 is a success");
test.assertEqual(accepted.logged.length, 0, "with no warning");
test.assertDeepEqual(accepted.credentials.created, ["Morning Pages Webhook"], "one credential is asked for");
test.assertDeepEqual(
  accepted.http.requests,
  [
    {
      url: address,
      method: "POST",
      headers: { "X-Webhook-Timestamp": "1798650000", "X-Webhook-Signature-V2": MorningPagesWebhook.signature("1798650000", secret) },
    },
  ],
  "one POST goes out with the two headers and no data, which Drafts sends as an empty body",
);
test.assertEqual(accepted.http.timeout, 10, "it gives up after 10 seconds");
test.assertEqual(accepted.http.followRedirects, false, "a redirect is not followed, so it cannot pass for an accepted webhook");

const pasted = sendWith({ credential: { url: ` ${address}\n`, secret: `${secret}\n` } });
test.assertDeepEqual(pasted.http.requests, accepted.http.requests, "spaces and line breaks pasted into the credential are ignored");

test.section("requests that fail");

assertWarned(sendWith({ reply: { status: 404, error: "Unknown error" } }), "Status 404", "a refused signature");
assertWarned(sendWith({ reply: { status: 302, error: "Unknown error" } }), "Status 302", "a redirect");
assertWarned(sendWith({ reply: { status: -1, error: "Could not connect to the server." } }), "Could not connect", "no network");
assertWarned(sendWith({ reply: { status: -1, error: "The request timed out." } }), "timed out", "a timeout");
assertWarned(sendWith({ reply: { status: -1, error: "The certificate for “EXAMPLE.com” is invalid." } }), "Left out", "an error that names the host");
assertWarned(
  sendWith({ credential: { url: "https://example.com:8443/hook", secret }, reply: { status: -1, error: "Cannot reach example.com" } }),
  "Left out",
  "an error that names the host without its port",
);
assertWarned(sendWith({ request: () => { throw new Error("request broke"); } }), "request broke", "an error thrown while sending");
assertWarned(sendWith({ request: () => { throw new Error(`cannot use ${secret}`); } }), "Left out", "a thrown error that holds the secret");

test.section("credentials that cannot be used");

/** @type {Record<string, [Record<string, string>, string]>} */
const unusable = {
  "a cancelled prompt": [{}, "no address or no secret"],
  "an empty address": [{ url: " ", secret }, "no address or no secret"],
  "an empty secret": [{ url: address, secret: "" }, "no address or no secret"],
  "an address with no scheme": [{ url: "example.com/hook", secret }, "not a web link"],
  "an address with a space": [{ url: "https://example.com/my hook", secret }, "not a web link"],
};
for (const [name, [credential, reason]] of Object.entries(unusable)) {
  const result = sendWith({ credential });
  assertWarned(result, reason, name);
  test.assertEqual(result.http.requests.length, 0, `${name}: nothing is sent`);
}

test.section("an error thrown while signing");

const realHmac = CryptoJS.HmacSHA256;
CryptoJS.HmacSHA256 = () => {
  throw new Error("signing broke");
};
const unsigned = sendWith();
CryptoJS.HmacSHA256 = realHmac;
assertWarned(unsigned, "signing broke", "an error thrown while signing");
test.assertEqual(unsigned.http.requests.length, 0, "nothing is sent unsigned");

test.summary();
