import { afterAll, describe, expect, test } from "bun:test";
import { callbackSeconds } from "./clock";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const post = `
  const response = HTTP.create().request({
    url: "https://api.example.com/items",
    method: "POST",
    data: { name: "first" },
    headers: { Authorization: "Bearer SIM-SECRET" },
  });
  app.displayInfoMessage(response.statusCode + " " + response.responseData.id + " " + Array.isArray(response.responseData.tags));
`;

describe("HTTP", () => {
  test("a request is answered from replies by method and URL prefix, and recorded without headers", () => {
    const sim = simulate(action("Post", post), {
      replies: { http: [{ method: "POST", url: "https://api.example.com/", status: 201, body: { id: 7, tags: [] } }] },
    });
    sim.run("Post");
    expect(sim.events).toEqual(["run: Post", "http: POST https://api.example.com/items", "message(info): 201 7 true", "script end: Post"]);
    expect(sim.transcript.join("\n")).toContain("    body:\n      name: first");
    expect(sim.transcript.join("\n")).not.toContain("SIM-SECRET");
  });

  test("a request with no reply fails the run with its method and URL", () => {
    const sim = simulate(action("Post", `try { ${post} } catch (error) {}`), {
      replies: { http: [{ method: "GET", url: "https://api.example.com/" }] },
    });
    expect(() => sim.run("Post")).toThrow("No reply for POST https://api.example.com/items");
  });

  test("each reply answers once unless it repeats, and patterns match too", () => {
    const get = `HTTP.create().request({ url: "https://api.example.com/items", parameters: { limit: 1 } });`;
    const once = simulate(action("Twice", get + get), { replies: { http: [{ url: "https://api.example.com/" }] } });
    expect(() => once.run("Twice")).toThrow("No reply for GET https://api.example.com/items?limit=1");

    const repeating = simulate(action("Twice", get + get), { replies: { http: [{ pattern: "items\\?limit=\\d$", repeat: true }] } });
    expect(repeating.run("Twice")).toHaveLength(4);
  });

  test("a status outside 2xx is not a success", () => {
    const sim = simulate(action("Fail", `app.displayInfoMessage(HTTP.create().request({ url: "https://api.example.com/" }).success);`), {
      replies: { http: [{ url: "https://api.example.com/", status: 500, body: "Server error" }] },
    });
    expect(sim.run("Fail")).toContain("message(info): false");
  });

  test("AnthropicAI requests go to the Messages API base URL", () => {
    const sim = simulate(
      action("Ask", `
        const reply = new AnthropicAI().request({ path: "/messages", method: "POST", data: { model: "sim-model" } });
        app.displayInfoMessage(reply.responseData.content[0].text);
      `),
      { replies: { http: [{ method: "POST", url: "https://api.anthropic.com/v1/messages", body: { content: [{ type: "text", text: "Hi" }] } }] } },
    );
    expect(sim.run("Ask")).toEqual(["run: Ask", "http: POST https://api.anthropic.com/v1/messages", "message(info): Hi", "script end: Ask"]);
  });
});

describe("CallbackURL", () => {
  test("a callback is recorded with its parameters, answered from replies, and waited for", () => {
    const sim = simulate(
      action("Open", `
        const cb = CallbackURL.create();
        cb.baseURL = "ulysses://x-callback-url/new-sheet";
        cb.addParameter("text", "Hello");
        const opened = cb.open();
        app.displayInfoMessage(opened + " " + cb.status + " " + cb.callbackResponse.targetId);
      `),
      { replies: { callbacks: [{ url: "ulysses://x-callback-url/new-sheet", response: { targetId: "SIM-SHEET" } }] } },
    );
    const start = sim.now.getTime();
    sim.run("Open");
    expect(sim.events).toContain("callback: ulysses://x-callback-url/new-sheet");
    expect(sim.events).toContain("message(info): true success SIM-SHEET");
    expect(sim.transcript.join("\n")).toContain("    parameters:\n      text: Hello");
    expect(sim.now.getTime() - start).toBe(callbackSeconds * 1000);
  });

  test("a callback with no reply fails the run", () => {
    const sim = simulate(action("Open", `const cb = CallbackURL.create(); cb.baseURL = "bear://x-callback-url/create"; cb.open();`));
    expect(() => sim.run("Open")).toThrow("No reply for the callback bear://x-callback-url/create");
  });
});

describe("Credential", () => {
  test("a credential is recorded by name and returns fake values unless the test sets them", () => {
    const sim = simulate(
      action("Auth", `
        const credential = Credential.create("NocoDB", "NocoDB API");
        credential.addPasswordField("api_token", "API Token");
        credential.authorize();
        app.displayInfoMessage(credential.getValue("api_token") + " " + credential.getValue("baseID"));
      `),
      { credentials: { NocoDB: { baseID: "SIM-BASE" } } },
    );
    expect(sim.run("Auth")).toEqual(["run: Auth", "credential: NocoDB", "message(info): SIM-api_token SIM-BASE", "script end: Auth"]);
  });
});

describe("an action's later steps", () => {
  const withTrash = (source: string) => {
    const [[name, entry]] = Object.entries(action("Send", source));
    return { [name]: { ...entry, laterSteps: ["trash" as const] } };
  };

  test("run after the script, and are flagged since the registry assumes how the action is built", () => {
    const sim = simulate(withTrash(`app.displayInfoMessage("sent");`));
    const uuid = sim.addDraft({ content: "# Email" });
    sim.run("Send", uuid);
    expect(sim.events.slice(-2)).toEqual(["script end: Send", "step: trash Email (the action's step after the script) [not verified in Drafts]"]);
    expect(sim.findDraft(uuid)?.isTrashed).toBe(true);
  });

  test("are skipped after context.fail or context.cancel", () => {
    ["fail", "cancel"].forEach((stop) => {
      const sim = simulate(withTrash(`context.${stop}("no");`));
      const uuid = sim.addDraft({ content: "# Email" });
      sim.run("Send", uuid);
      expect(sim.events).toContain(`steps skipped: trash (context.${stop} stops the action's later steps)`);
      expect(sim.findDraft(uuid)?.isTrashed).toBe(false);
    });
  });
});
