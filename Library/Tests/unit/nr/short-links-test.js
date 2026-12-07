require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/kutt.js");
require("modules/nr/ShortLinks.js");

const test = new TestAssertions("ShortLinks");

const credentials = new FakeCredentials({ domain: "https://lnk.test", api_key: "key123" });
let http = new FakeHTTP();
let fakeApp = new RecordingApp();
let runContext = new RecordingContext();
setDraftsGlobals({ Credential: credentials, HTTP: http, app: fakeApp, context: runContext });

/** @param {FakeHTTPReply[]} replies */
function serve(...replies) {
  http = new FakeHTTP(replies);
  setDraftsGlobals({ HTTP: http });
}

// --- stubs ---

/**
 * @param {KuttLink | KuttFailure} result
 * @returns {KuttLink}
 */
function linkFrom(result) {
  if (result.success === false) throw new Error(`Expected a link, got: ${result.error}`);
  return result;
}

function makeKutt(serverLinks = [], { domains = [], failCreate = false, failList = false, failUser = false, failUpdate = false } = {}) {
  /** @type {any} */
  const kutt = { host: "lnk.test", created: [], pages: [], userCalls: 0, updates: [] };
  kutt.deleted = [];
  kutt.deleteLink = (id) => {
    kutt.deleted.push(id);
    if (failUpdate) return { success: false, error: "Kutt Error: 400 - Delete Link Failed: Could not delete the link." };
    return { message: "Link has been deleted successfully." };
  };
  kutt.updateLink = (id, changes) => {
    kutt.updates.push({ id, changes });
    if (failUpdate) return { success: false, error: "Kutt Error: 400 - Update Link Failed: Custom URL is already in use." };
    return { id, ...changes, link: "https://wrong.default/x", updated_at: "2026-11-15T13:00:00Z" };
  };
  kutt.createLink = (target, options = {}) => {
    kutt.created.push({ target, ...options });
    if (failCreate) return { success: false, error: "Kutt Error: 400 - Create Link Failed: URL is not valid." };
    const host = options.domain ?? "lnk.test";
    return { id: "new", target, link: `https://${host}/${kutt.created.length}`, created_at: "2026-11-15T00:00:00Z" };
  };
  kutt.getLinks = ({ limit = 50, skip = 0 } = {}) => {
    kutt.pages.push(skip);
    if (failList) return { success: false, error: "Kutt Error: 401 - Get Links Failed: API key is not correct." };
    return { total: serverLinks.length, limit, skip, data: serverLinks.slice(skip, skip + limit) };
  };
  kutt.getUserInfo = () => {
    kutt.userCalls++;
    if (failUser) return { success: false, error: "Kutt Error: 401 - Get User Info Failed" };
    return { domains };
  };
  kutt.getAllLinks = Kutt.prototype.getAllLinks.bind(kutt);
  return kutt;
}

/** @returns {any} */
function makeFiles(files = {}, { failWrite = false } = {}) {
  return {
    files,
    exists: (path) => path in files,
    readJSON: (path) => files[path],
    writeJSON: (path, data) => {
      if (failWrite) return false;
      files[path] = data;
      return true;
    },
  };
}

const settings = loadRepoYAML("nr-settings.yaml").kutt;

const typedLink = (url, fields = {}) => ({ answers: [{ fieldValues: { url, ...fields } }] });
const editedTo = (fieldValues) => ({ answers: [{ button: "save", fieldValues }] });

function reset(clipboard = "") {
  fakeApp = new RecordingApp(clipboard);
  runContext = new RecordingContext();
  setDraftsGlobals({ app: fakeApp, context: runContext });
}

const cacheFile = LinkShortener.cacheFile;
const recently = new Date().toISOString();
const link = (n, host = "lnk.test", created_at = `2026-01-01T00:00:${String(n % 60).padStart(2, "0")}Z`) => ({
  id: `id${n}`,
  target: `https://example.com/${n}`,
  link: `https://${host}/s${n}`,
  created_at,
});
const savedFile = (links, domains = [], syncedAt = recently) => ({ [cacheFile]: { syncedAt, domains, links } });
const menuTypes = (menu) => menu.menuItems.map((item) => item.type);

test.section("Kutt requests");

serve({ body: { id: "a", link: "https://lnk.test/a" } });
let kuttClient = new Kutt();
kuttClient.createLink("https://example.com/post");
let request = http.requests[0];
test.assertEqual(request.url, "https://lnk.test/api/v2/links", "posts to the links endpoint");
test.assertEqual(request.method, "POST", "with POST");
test.assertEqual(request.headers["X-API-Key"], "key123", "sends the API key");
test.assertEqual(request.encoding, "json", "as JSON");
test.assertDeepEqual(request.data, { target: "https://example.com/post", reuse: true }, "asks Kutt to reuse an existing link, with no domain");

serve();
kuttClient.createLink("https://example.com/post", { domain: "go.test" });
test.assertEqual(http.requests[0].data.domain, "go.test", "sends a custom domain when given");

serve();
kuttClient.createLink("https://example.com/post", { customurl: "launch", reuse: false });
test.assertDeepEqual(
  http.requests[0].data,
  { target: "https://example.com/post", reuse: false, customurl: "launch" },
  "sends a custom address without asking Kutt to reuse a link",
);

serve();
kuttClient.updateLink("uuid-1", { description: "New title" });
test.assertEqual(http.requests[0].url, "https://lnk.test/api/v2/links/uuid-1", "updates a link by its id");
test.assertEqual(http.requests[0].method, "PATCH", "with PATCH");
test.assertDeepEqual(http.requests[0].data, { description: "New title" }, "sending only the changes");

serve({ body: { total: 0, data: [] } });
kuttClient.getLinks();
test.assertEqual(http.requests[0].url, "https://lnk.test/api/v2/links?limit=50&skip=0", "lists the newest 50 links");
test.assertEqual(http.requests[0].data, undefined, "with no body");

serve({ body: { total: 120, data: Array(50).fill(link(1)) } }, { body: { total: 120, data: [] } });
let all = kuttClient.getAllLinks();
test.assertEqual(http.requests.length, 2, "stops paging when a page comes back empty");
test.assertEqual(all.data.length, 50, "with the links fetched so far");

credentials.values = { domain: " lnk.test/ ", api_key: "key123" };
test.assertEqual(new Kutt().host, "lnk.test", "takes a Kutt address without a scheme");
serve();
new Kutt().getUserInfo();
test.assertEqual(http.requests[0].url, "https://lnk.test/api/v2/users", "and adds https:// to it");

credentials.values = { domain: "", api_key: "key123" };
test.assertThrows(() => new Kutt(), "throws when no Kutt address is saved");
credentials.values = { domain: "https://lnk.test", api_key: "key123" };

test.section("Kutt errors");

serve({ status: 400, body: { error: "URL is not valid." } });
let result = new Kutt().createLink("nope");
test.assertEqual(result.success, false, "returns a failure");
test.assertEqual(result.error, "Kutt Error: 400 - Create Link Failed: URL is not valid.", "with Kutt's reason");

serve({ status: 0, body: "", error: "The Internet connection appears to be offline." });
let listed = new Kutt().getLinks();
test.assertDeepEqual(
  listed,
  { success: false, error: "Kutt Error: 0 - Get Links Failed: The Internet connection appears to be offline.", statusCode: 0 },
  "with the network reason when Kutt was not reached",
);

serve({ body: "<html>Login</html>" });
listed = new Kutt().getLinks();
test.assertDeepEqual(
  listed,
  { success: false, error: "Kutt Error: 200 - Get Links Failed: reply is not JSON", statusCode: 200 },
  "fails on a reply that is not JSON",
);

test.section("URL helpers");

test.assertTruthy(LinkShortener.isURL("https://example.com/post"), "isURL accepts an https link");
test.assertTruthy(LinkShortener.isURL("  http://example.com \n"), "isURL ignores surrounding whitespace");
test.assertFalsy(LinkShortener.isURL("see https://example.com"), "isURL rejects text around a link");
test.assertFalsy(LinkShortener.isURL("example.com"), "isURL rejects a link without a scheme");
test.assertFalsy(LinkShortener.isURL(undefined), "isURL rejects nothing");

test.assertEqual(LinkShortener.normalizeURL(" https://Example.COM/Post/ "), "https://example.com/Post", "normalizeURL lowercases the host and drops the trailing slash");
test.assertEqual(LinkShortener.normalizeURL("https://example.com/"), "https://example.com", "normalizeURL drops a bare trailing slash");
test.assertEqual(LinkShortener.normalizeURL("https://example.com/a?q=B"), "https://example.com/a?q=B", "normalizeURL leaves paths and queries alone");

test.assertEqual(Kutt.hostOf("https://Lnk.test/abc"), "lnk.test", "hostOf gives the lowercased host");
test.assertEqual(Kutt.hostOf("https://lnk.test"), "lnk.test", "hostOf works without a path");

let shortener = new LinkShortener(makeKutt(), makeFiles(savedFile([], ["go.test"])));
test.assertTruthy(shortener.isShortLink("https://lnk.test/abc"), "isShortLink knows the default domain");
test.assertTruthy(shortener.isShortLink("https://GO.test/abc"), "and custom domains");
test.assertFalsy(shortener.isShortLink("https://example.com/abc"), "but not other sites");

test.section("shorten");

let kutt = makeKutt();
let files = makeFiles(savedFile([link(1)]));
shortener = new LinkShortener(kutt, files);
test.assertEqual(shortener.shorten(" https://example.com/1 ").link, "https://lnk.test/s1", "cache hit returns the cached link");
test.assertEqual(shortener.shorten("https://example.com/1/").link, "https://lnk.test/s1", "a trailing slash still matches");
test.assertEqual(shortener.shorten("https://EXAMPLE.com/1").link, "https://lnk.test/s1", "a different-case host still matches");
test.assertEqual(kutt.pages.length + kutt.created.length, 0, "cache hits make no request");

result = shortener.shorten("https://example.com/new");
test.assertEqual(result.link, "https://lnk.test/1", "cache miss returns Kutt's link");
test.assertDeepEqual(kutt.pages, [0], "after checking Kutt's newest links");
test.assertDeepEqual(kutt.created, [{ target: "https://example.com/new" }], "then asks Kutt to make it, without a domain");
test.assertEqual(files.files[cacheFile].links.length, 2, "saves the new link to links.json");
test.assertEqual(shortener.shorten("https://example.com/new/").link, "https://lnk.test/1", "the new link is found next time");

const madeByWebsite = { ...link(7), target: "https://example.com/7/", created_at: "2026-11-14T00:00:00Z" };
kutt = makeKutt([madeByWebsite]);
files = makeFiles(savedFile([link(1)]));
shortener = new LinkShortener(kutt, files);
test.assertEqual(shortener.shorten("https://example.com/7").link, "https://lnk.test/s7", "finds a link made outside Drafts since the last sync");
test.assertEqual(kutt.created.length, 0, "without making a new one");
test.assertEqual(files.files[cacheFile].links.length, 2, "and caches it");

kutt = makeKutt([], { failCreate: true });
files = makeFiles();
result = new LinkShortener(kutt, files).shorten("https://example.com/x");
test.assertEqual(result.success, false, "passes a Kutt failure back");
test.assertFalsy(cacheFile in files.files, "caches nothing on failure");

shortener = new LinkShortener(makeKutt(), makeFiles({ [cacheFile]: { "https://example.com/1": link(1) } }));
test.assertEqual(shortener.links.length, 0, "ignores a links.json in an unknown shape");

test.section("update");

kutt = makeKutt();
files = makeFiles(savedFile([link(1), link(2, "go.test")]));
shortener = new LinkShortener(kutt, files);
result = linkFrom(shortener.update(shortener.lookup("https://example.com/2"), { address: "launch", description: "Launch post" }));
test.assertDeepEqual(kutt.updates, [{ id: "id2", changes: { address: "launch", description: "Launch post" } }], "sends the changes for the link's id");
test.assertEqual(result.link, "https://go.test/launch", "works out the new short link on the link's own domain");
test.assertEqual(result.description, "Launch post", "with the new description");
test.assertEqual(shortener.lookup("https://example.com/2").link, "https://go.test/launch", "and caches it");
test.assertEqual(files.files[cacheFile].links.find((saved) => saved.id == "id2").address, "launch", "saving links.json");

result = shortener.update(shortener.lookup("https://example.com/1"), { target: "https://example.com/moved/" });
test.assertEqual(result.link, "https://lnk.test/s1", "keeps the short link when only the page changes");
test.assertEqual(shortener.lookup("https://example.com/1"), undefined, "drops the old page from the cache");
test.assertEqual(shortener.lookup("https://example.com/moved").id, "id1", "and finds the link by its new page");

kutt = makeKutt();
files = makeFiles(savedFile([link(1), link(2)]));
shortener = new LinkShortener(kutt, files);
test.assertDeepEqual(shortener.delete(shortener.lookup("https://example.com/1")), { success: true }, "deletes a link");
test.assertDeepEqual(kutt.deleted, ["id1"], "by its id");
test.assertEqual(shortener.lookup("https://example.com/1"), undefined, "and drops it from the cache");
test.assertEqual(files.files[cacheFile].links.length, 1, "saving links.json");

kutt = makeKutt([], { failUpdate: true });
files = makeFiles(savedFile([link(1)]));
shortener = new LinkShortener(kutt, files);
test.assertEqual(shortener.delete(shortener.lookup("https://example.com/1")).success, false, "passes a failed delete back");
test.assertTruthy(shortener.lookup("https://example.com/1"), "keeping the link cached");
result = shortener.update(shortener.lookup("https://example.com/1"), { address: "taken" });
test.assertEqual(result.error, "Kutt Error: 400 - Update Link Failed: Custom URL is already in use.", "passes a Kutt failure back");
test.assertEqual(shortener.lookup("https://example.com/1").link, "https://lnk.test/s1", "leaving the cache alone");

test.section("domains");

kutt = makeKutt();
files = makeFiles(savedFile([link(1), link(2, "go.test")], ["go.test"]));
shortener = new LinkShortener(kutt, files);
test.assertDeepEqual(shortener.domains, ["lnk.test", "go.test"], "lists the default domain first, then custom ones");
test.assertEqual(shortener.shorten("https://example.com/2").link, "https://go.test/s2", "finds a custom-domain link with the default domain chosen");
test.assertEqual(shortener.shorten("https://example.com/1", { domain: "go.test" }).link, "https://lnk.test/s1", "finds a default-domain link with a custom domain chosen");
test.assertEqual(kutt.created.length, 0, "without asking Kutt");

result = shortener.shorten("https://example.com/new", { domain: "go.test" });
test.assertEqual(result.link, "https://go.test/1", "makes a new link on the chosen domain");
test.assertDeepEqual(kutt.created, [{ target: "https://example.com/new", domain: "go.test" }], "asks Kutt for that domain");

test.section("sync");

const server = Array.from({ length: 120 }, (_, i) => link(i));
const syncTime = new Date("2026-11-15T12:00:00Z");
kutt = makeKutt(server, { domains: [{ address: "Go.test", banned: false }, { address: "old.test", banned: true }] });
files = makeFiles(savedFile([{ ...link(999), target: "https://gone.example" }]));
shortener = new LinkShortener(kutt, files);
let synced = shortener.sync(syncTime);
test.assertDeepEqual(synced, { success: true, count: 120 }, "counts every link");
test.assertDeepEqual(kutt.pages, [0, 50, 100], "pages through all links 50 at a time");
test.assertEqual(files.files[cacheFile].links.length, 120, "writes every link to links.json");
test.assertEqual(shortener.lookup("https://gone.example"), undefined, "drops links no longer on Kutt");
test.assertDeepEqual(files.files[cacheFile].domains, ["go.test"], "saves custom domains, lowercased, without banned ones");
test.assertEqual(files.files[cacheFile].syncedAt, "2026-11-15T12:00:00.000Z", "records when it synced");

kutt = makeKutt(server.slice(0, 50));
new LinkShortener(kutt, makeFiles()).sync();
test.assertDeepEqual(kutt.pages, [0], "stops after a full last page that reaches the total");

const original = { ...link(1), link: "https://lnk.test/orig", created_at: "2026-01-01T00:00:00Z" };
const duplicate = { ...link(1), target: "https://example.com/1/", link: "https://lnk.test/dupe", created_at: "2026-11-15T00:00:00Z" };
shortener = new LinkShortener(makeKutt([duplicate, original]), makeFiles());
test.assertDeepEqual(shortener.sync(), { success: true, count: 1 }, "counts pages, not duplicate links");
test.assertEqual(shortener.lookup("https://example.com/1").link, "https://lnk.test/orig", "keeps the older of two links for the same page");

kutt = makeKutt([], { failList: true });
files = makeFiles(savedFile([link(1)]));
synced = new LinkShortener(kutt, files).sync();
test.assertEqual(synced.success, false, "reports a failed sync");
test.assertDeepEqual(synced, { success: false, error: "Kutt Error: 401 - Get Links Failed: API key is not correct." }, "with Kutt's error");
test.assertEqual(files.files[cacheFile].links.length, 1, "keeps the old cache on failure");

synced = new LinkShortener(makeKutt(server, { failUser: true }), makeFiles()).sync();
test.assertDeepEqual(synced, { success: false, error: "Kutt Error: 401 - Get User Info Failed" }, "fails when the domains cannot be read");

synced = new LinkShortener(makeKutt(server), makeFiles({}, { failWrite: true })).sync();
test.assertDeepEqual(synced, { success: false, error: `Could not save ${cacheFile}.` }, "fails when links.json cannot be saved");

test.section("needsSync");

const now = new Date("2026-11-15T12:00:00Z");
test.assertTruthy(new LinkShortener(makeKutt(), makeFiles()).needsSync(7, now), "with no links.json");
test.assertTruthy(new LinkShortener(makeKutt(), makeFiles(savedFile([], [], null))).needsSync(7, now), "with no sync recorded");
test.assertFalsy(new LinkShortener(makeKutt(), makeFiles(savedFile([], [], "2026-11-09T12:00:00.000Z"))).needsSync(7, now), "not after six days");
test.assertTruthy(new LinkShortener(makeKutt(), makeFiles(savedFile([], [], "2026-11-08T11:00:00.000Z"))).needsSync(7, now), "after more than seven days");

files = makeFiles();
new LinkShortener(makeKutt(server), files).sync(now);
test.assertFalsy(new LinkShortener(makeKutt(), files).needsSync(7, now), "not right after a sync, reading the time sync wrote");

test.section("Shorten Link prompt");

reset("https://example.com/1\n");
let ui = createMockUI(typedLink("https://example.com/1"));
let links = new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles(savedFile([link(1)]))));
test.assertEqual(links.shortenPrompted(), "https://lnk.test/s1", "returns the short link");
test.assertEqual(ui.menus[0].menuItems[0].data.initialText, "https://example.com/1", "starts with the clipboard link");
test.assertDeepEqual(menuTypes(ui.menus[0]), ["textField", "textField", "textField", "button"], "leaves out the domain menu with one domain");
test.assertDeepEqual(ui.inserted, ["https://lnk.test/s1"], "inserts the short link at the cursor");
test.assertDeepEqual(fakeApp.copied, ["https://lnk.test/s1"], "copies the short link");
test.assertDeepEqual(ui.allMessages, [["success", "Copied https://lnk.test/s1"]], "says it was copied");
test.assertEqual(settings.shortenPrompt.menuItems[0].data.initialText, undefined, "without changing the settings");

reset();
kutt = makeKutt();
ui = createMockUI(typedLink("https://example.com/new", { domain: [1] }));
links = new ShortLinks(settings, ui, new LinkShortener(kutt, makeFiles(savedFile([], ["go.test"]))));
test.assertEqual(links.shortenPrompted(), "https://go.test/1", "makes a new link on the domain picked");
test.assertDeepEqual(kutt.created, [{ target: "https://example.com/new", domain: "go.test" }], "asks Kutt for the picked domain");
const domainMenu = ui.menus[0].menuItems.find((item) => item.data.name == "domain");
test.assertEqual(domainMenu.type, "picker", "shows the domains in a picker");
test.assertDeepEqual(domainMenu.data.columns, [["lnk.test", "go.test"]], "offers every domain");
test.assertDeepEqual(domainMenu.data.selectedRows, [0], "with the default domain chosen");

reset();
ui = createMockUI(typedLink("https://example.com/2"));
links = new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles(savedFile([link(2, "go.test")], ["go.test"]))));
test.assertEqual(links.shortenPrompted(), "https://go.test/s2", "returns an existing link whatever domain is picked");

reset("https://lnk.test/s1");
ui = createMockUI(typedLink("https://lnk.test/s1"));
kutt = makeKutt();
new ShortLinks(settings, ui, new LinkShortener(kutt, makeFiles(savedFile([link(1)])))).shortenPrompted();
test.assertEqual(ui.menus[0].menuItems[0].data.initialText, undefined, "does not start with a short link from the clipboard");
test.assertDeepEqual(runContext.fails, ["https://lnk.test/s1 is already a short link."], "fails on one of our short links");
test.assertEqual(kutt.pages.length + kutt.created.length, 0, "without asking Kutt");

reset("not a link");
ui = createMockUI(typedLink("https://example.com/1"));
new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles())).shortenPrompted();
test.assertEqual(ui.menus[0].menuItems[0].data.initialText, undefined, "leaves the field empty when the clipboard is not a link");

reset();
ui = createMockUI({ answers: [{ shown: false }] });
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles())).shortenPrompted(), false, "returns false when cancelled");
test.assertEqual(runContext.cancels.length, 1, "cancels the action");
test.assertDeepEqual(ui.inserted, [], "inserts nothing when cancelled");

reset();
ui = createMockUI(typedLink("a $& b"));
kutt = makeKutt();
new ShortLinks(settings, ui, new LinkShortener(kutt, makeFiles())).shortenPrompted();
test.assertDeepEqual(runContext.fails, ['"a $& b" is not a link.'], "fails on text that is not a link, keeping $ as typed");
test.assertEqual(kutt.pages.length + kutt.created.length, 0, "without asking Kutt");

reset();
ui = createMockUI(typedLink("https://example.com/x"));
new ShortLinks(settings, ui, new LinkShortener(makeKutt([], { failCreate: true }), makeFiles(savedFile([])))).shortenPrompted();
test.assertDeepEqual(runContext.fails, ["Kutt Error: 400 - Create Link Failed: URL is not valid."], "fails with Kutt's error");
test.assertDeepEqual(ui.inserted, [], "inserts nothing on failure");

reset();
kutt = makeKutt();
ui = createMockUI(typedLink("https://example.com/post", { description: "  My Post Title " }));
new ShortLinks(settings, ui, new LinkShortener(kutt, makeFiles(savedFile([])))).shortenPrompted();
test.assertDeepEqual(kutt.created, [{ target: "https://example.com/post", description: "My Post Title" }], "sends a typed description with a new link");

reset();
kutt = makeKutt();
ui = createMockUI(typedLink("https://example.com/1", { description: "Ignored" }));
new ShortLinks(settings, ui, new LinkShortener(kutt, makeFiles(savedFile([link(1)])))).shortenPrompted();
test.assertEqual(kutt.created.length, 0, "returns an existing link without changing its description");

reset();
kutt = makeKutt();
ui = createMockUI(typedLink("https://example.com/1", { address: " spring-sale " }));
new ShortLinks(settings, ui, new LinkShortener(kutt, makeFiles(savedFile([link(1)])))).shortenPrompted();
test.assertDeepEqual(
  kutt.created,
  [{ target: "https://example.com/1", customurl: "spring-sale", reuse: false }],
  "a typed short address makes a new link with that address, even when the page has one",
);

const textFields = (prompt) => prompt.menuItems.filter((item) => item.type == "textField").map((item) => item.data.label);
test.assertDeepEqual(textFields(settings.shortenPrompt), textFields(settings.editPrompt), "Shorten Link asks for the same fields Edit Short Link can change");

reset();
kutt = makeKutt();
ui = createMockUI(typedLink("https://example.com/1"));
const noTextField = { ...settings.shortenPrompt, menuItems: settings.shortenPrompt.menuItems.filter((item) => item.type != "textField") };
/** @type {string | false | undefined} */
let outcome;
test.assertDoesNotThrow(() => {
  outcome = new ShortLinks({ ...settings, shortenPrompt: noTextField }, ui, new LinkShortener(kutt, makeFiles(savedFile([])))).shortenPrompted();
}, "a shortenPrompt with no text field does not throw");
test.assertEqual(outcome, false, "returns false when shortenPrompt has no text field");
test.assertDeepEqual(ui.allMessages, [["error", 'Kutt setting "shortenPrompt" has no text field for the link!']], "shows one error naming the setting");
test.assertEqual(ui.cancels + runContext.cancels.length, 1, "and stops once");
test.assertEqual(ui.menus.length, 0, "without showing the prompt");
test.assertEqual(kutt.created.length, 0, "or asking Kutt");

test.section("automatic sync");

reset();
kutt = makeKutt([link(1)]);
files = makeFiles(savedFile([link(1)]));
new ShortLinks(settings, createMockUI(typedLink("https://example.com/1")), new LinkShortener(kutt, files)).shortenPrompted();
test.assertEqual(kutt.userCalls, 0, "skips the sync when the last one is recent");

reset();
kutt = makeKutt([link(1), link(2)], { domains: [{ address: "go.test" }] });
files = makeFiles(savedFile([link(1)], [], "2026-01-01T00:00:00Z"));
ui = createMockUI(typedLink("https://example.com/2"));
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(kutt, files)).shortenPrompted(), "https://lnk.test/s2", "syncs when the last sync is old, then finds the link");
test.assertEqual(kutt.userCalls, 1, "runs one full sync");
test.assertDeepEqual(files.files[cacheFile].domains, ["go.test"], "which updates the domains");
test.assertTruthy(files.files[cacheFile].syncedAt > "2026-01-01", "and the sync time");

reset();
kutt = makeKutt([], { failUser: true });
files = makeFiles(savedFile([link(1)], [], "2026-01-01T00:00:00Z"));
ui = createMockUI(typedLink("https://example.com/1"));
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(kutt, files)).shortenPrompted(), "https://lnk.test/s1", "still uses the cache when the sync fails");
test.assertDeepEqual(runContext.fails, [], "without failing the action");

test.section("Find Short Link");

let preview = { pages: [], continued: true, link: undefined };
/** @type {any} */ (globalThis).HTMLPreview = {
  create: () => ({
    show: (html) => {
      preview.pages.push(html);
      /** @type {any} */ (globalThis).context.previewValues = preview.link ? { link: preview.link } : {};
      return preview.continued;
    },
  }),
};
let templates = [];
/** @type {any} */ (globalThis).fetchTemplate = (name) => {
  templates.push(name);
  return FileManager.createCloud().readString(`/Library/Templates/${name}`);
};
const linksTag = '<script id="links" type="application/json">';
const pageData = (page) => page.slice(page.indexOf(linksTag) + linksTag.length, page.indexOf("</script>", page.indexOf(linksTag)));

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
ui = createMockUI();
const sneaky = { ...link(3), description: "</script><b>$&</b>" };
links = new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles(savedFile([link(1), link(2), sneaky]))));
test.assertEqual(links.findPrompted(), "https://lnk.test/s2", "returns the short link chosen in the page");
test.assertDeepEqual(templates, ["nr/kutt-find-link.html"], "uses the template from settings");
const page = preview.pages[0];
test.assertFalsy(page.includes("[[links]]"), "fills in the template's placeholder");
const sent = JSON.parse(pageData(page));
test.assertDeepEqual(sent.map((item) => item.link), ["https://lnk.test/s3", "https://lnk.test/s2", "https://lnk.test/s1"], "lists the links newest first");
test.assertDeepEqual(Object.keys(sent[0]), ["link", "target", "description"], "with only what the page shows");
test.assertEqual(sent[0].description, "</script><b>$&</b>", "keeps link text as written");
test.assertFalsy(pageData(page).includes("<"), "without a raw < that could close the script tag");
test.assertDeepEqual(ui.inserted, ["https://lnk.test/s2"], "inserts the chosen link at the cursor");
test.assertDeepEqual(fakeApp.copied, ["https://lnk.test/s2"], "copies it");
test.assertDeepEqual(ui.allMessages, [["success", "Copied https://lnk.test/s2"]], "says it was copied");

reset();
preview = { pages: [], continued: false, link: undefined };
ui = createMockUI();
links = new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles(savedFile([link(1)]))));
test.assertEqual(links.findPrompted(), false, "returns false when the page is cancelled");
test.assertEqual(runContext.cancels.length, 1, "cancels the action");
test.assertDeepEqual(ui.inserted, [], "inserts nothing");

reset();
preview = { pages: [], continued: true, link: undefined };
ui = createMockUI();
links = new ShortLinks(settings, ui, new LinkShortener(makeKutt(), makeFiles(savedFile([link(1)]))));
test.assertEqual(links.findPrompted(), false, "returns false when Continue is pressed with nothing chosen");
test.assertEqual(runContext.cancels.length, 1, "and cancels the action");

reset();
preview = { pages: [], continued: true, link: undefined };
kutt = makeKutt();
links = new ShortLinks(settings, createMockUI(), new LinkShortener(kutt, makeFiles(savedFile([]))));
links.findPrompted();
test.assertDeepEqual(runContext.fails, ["No saved links yet. Run Sync Kutt Links first."], "fails when there are no saved links");
test.assertEqual(preview.pages.length, 0, "without showing the page");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s1" };
kutt = makeKutt([link(1)]);
files = makeFiles(savedFile([], [], "2026-01-01T00:00:00Z"));
links = new ShortLinks(settings, createMockUI(), new LinkShortener(kutt, files));
test.assertEqual(links.findPrompted(), "https://lnk.test/s1", "syncs first when the last sync is old");
test.assertEqual(kutt.userCalls, 1, "with one full sync");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s1" };
ui = createMockUI();
links = new ShortLinks({ ...settings, findLink: { template: "nr/missing.html" } }, ui, new LinkShortener(makeKutt(), makeFiles(savedFile([link(1)]))));
test.assertDoesNotThrow(() => {
  outcome = links.findPrompted();
}, "a template that cannot be read does not throw");
test.assertEqual(outcome, false, "returns false when the template cannot be read");
test.assertDeepEqual(ui.allMessages, [["error", 'Kutt template "nr/missing.html" could not be read!']], "shows one error naming the template");
test.assertEqual(ui.cancels + runContext.cancels.length, 1, "and stops once");
test.assertEqual(preview.pages.length, 0, "without showing the page");

test.section("Edit Short Link");

const describedLink = { ...link(2), address: "s2", description: "Old title" };
const editFiles = () => makeFiles(savedFile([link(1), describedLink]));

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
ui = createMockUI(editedTo({ target: "https://example.com/2", address: "s2", description: " New title " }));
links = new ShortLinks(settings, ui, new LinkShortener(kutt, editFiles()));
test.assertEqual(links.editPrompted(), "https://lnk.test/s2", "returns the short link");
const editMenu = ui.menus[0];
test.assertEqual(editMenu.menuMessage, "https://lnk.test/s2", "names the link being edited");
test.assertDeepEqual(editMenu.menuItems.filter((item) => item.type == "textField").map((item) => item.data.initialText), ["https://example.com/2", "s2", "Old title"], "fills the page URL, short address and description");
test.assertDeepEqual(kutt.updates, [{ id: "id2", changes: { description: "New title" } }], "sends only what changed, trimmed");
test.assertDeepEqual(ui.inserted, ["https://lnk.test/s2"], "inserts the link at the cursor, like Shorten and Find");
test.assertDeepEqual(fakeApp.copied, ["https://lnk.test/s2"], "copies it");
test.assertDeepEqual(ui.allMessages, [["success", "Updated and copied https://lnk.test/s2"]], "says it was updated and copied");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
ui = createMockUI(editedTo({ target: "https://example.com/2", address: "launch", description: "Old title" }));
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(kutt, editFiles())).editPrompted(), "https://lnk.test/launch", "returns the new short link when the address changes");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
ui = createMockUI(editedTo({ target: "https://example.com/2", address: "s2", description: "" }));
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(kutt, editFiles())).editPrompted(), false, "returns false when nothing changed");
test.assertEqual(kutt.updates.length, 0, "without asking Kutt (a blank field is no change)");
test.assertDeepEqual(ui.allMessages, [["info", "Nothing changed."]], "and says so");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
ui = createMockUI(editedTo({ target: "not a url", address: "s2", description: "Old title" }));
new ShortLinks(settings, ui, new LinkShortener(kutt, editFiles())).editPrompted();
test.assertDeepEqual(runContext.fails, ['"not a url" is not a link.'], "fails on a page URL that is not a link");
test.assertEqual(kutt.updates.length, 0, "without asking Kutt");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
ui = createMockUI(editedTo({ target: "https://example.com/2", address: "taken", description: "Old title" }));
new ShortLinks(settings, ui, new LinkShortener(makeKutt([], { failUpdate: true }), editFiles())).editPrompted();
test.assertDeepEqual(runContext.fails, ["Kutt Error: 400 - Update Link Failed: Custom URL is already in use."], "fails with Kutt's error");

reset();
preview = { pages: [], continued: false, link: undefined };
ui = createMockUI(editedTo({}));
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(makeKutt(), editFiles())).editPrompted(), false, "returns false when the search page is cancelled");
test.assertEqual(runContext.cancels.length, 1, "cancels the action");
test.assertEqual(ui.menus.length, 0, "without showing the edit prompt");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
ui = createMockUI({ answers: [{ shown: false }] });
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(kutt, editFiles())).editPrompted(), false, "returns false when the edit prompt is cancelled");
test.assertEqual(runContext.cancels.length, 1, "cancels the action");
test.assertEqual(kutt.updates.length, 0, "without asking Kutt");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
files = editFiles();
ui = createMockUI({ answers: [{ button: "delete", fieldValues: { description: "Edited but deleted" } }, { button: "yes" }] });
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(kutt, files)).editPrompted(), false, "Delete returns false");
test.assertEqual(ui.yesNos[0].menuMessage, "https://lnk.test/s2 will stop working. This cannot be undone.", "after asking, naming the link");
test.assertDeepEqual(kutt.deleted, ["id2"], "deletes the link on Kutt");
test.assertEqual(kutt.updates.length, 0, "without saving other changes");
test.assertFalsy(files.files[cacheFile].links.some((saved) => saved.id == "id2"), "and drops it from links.json");
test.assertDeepEqual(ui.allMessages, [["success", "Deleted https://lnk.test/s2"]], "says it was deleted");
test.assertEqual(settings.deleteConfirm.menuMessage, "[[link]] will stop working. This cannot be undone.", "without changing the settings");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
kutt = makeKutt();
ui = createMockUI({ answers: [{ button: "delete", fieldValues: {} }, { button: "no" }] });
new ShortLinks(settings, ui, new LinkShortener(kutt, editFiles())).editPrompted();
test.assertEqual(kutt.deleted.length, 0, "keeps the link when No is pressed");
test.assertEqual(runContext.cancels.length, 1, "and cancels the action");

reset();
preview = { pages: [], continued: true, link: "https://lnk.test/s2" };
ui = createMockUI({ answers: [{ button: "delete", fieldValues: {} }, { button: "yes" }] });
new ShortLinks(settings, ui, new LinkShortener(makeKutt([], { failUpdate: true }), editFiles())).editPrompted();
test.assertDeepEqual(runContext.fails, ["Kutt Error: 400 - Delete Link Failed: Could not delete the link."], "fails with Kutt's error when the delete fails");

test.section("Sync Kutt Links");

reset();
ui = createMockUI();
test.assertEqual(new ShortLinks(settings, ui, new LinkShortener(makeKutt(server), makeFiles())).sync(), 120, "returns the count");
test.assertDeepEqual(ui.allMessages, [["success", "Synced 120 links from Kutt."]], "reports the count");

reset();
ui = createMockUI();
new ShortLinks(settings, ui, new LinkShortener(makeKutt([], { failList: true }), makeFiles())).sync();
test.assertDeepEqual(runContext.fails, ["Kutt Error: 401 - Get Links Failed: API key is not correct."], "fails with Kutt's error");

test.summary();
