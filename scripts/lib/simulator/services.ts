import type { Clock } from "./clock";
import { callbackSeconds } from "./clock";
import { type EventLog, type Failures, strict } from "./event-log";
import type { SendReply } from "./outside-apps";

export type HTTPReply = { method?: string; url?: string; pattern?: string; status?: number; body?: unknown; repeat?: boolean };
export type CallbackReply = { url?: string; pattern?: string; status?: "success" | "cancel" | "error" | "timeout"; response?: Record<string, unknown>; repeat?: boolean };
export type Replies = { http?: HTTPReply[]; callbacks?: CallbackReply[]; mail?: SendReply[]; messages?: SendReply[] };
export type Credentials = Record<string, Record<string, string>>;

type Matchable = { url?: string; pattern?: string; repeat?: boolean };

export class ReplyBook<T extends Matchable> {
  #replies: T[];
  #used = new Set<T>();

  constructor(replies: T[] = []) {
    this.#replies = replies;
  }

  take(url: string, fits: (reply: T) => boolean = () => true): T | undefined {
    const reply = this.#replies.find((candidate) => !this.#used.has(candidate) && fits(candidate) && ReplyBook.#matches(candidate, url));
    if (reply != undefined && !reply.repeat) this.#used.add(reply);
    return reply;
  }

  static #matches({ url, pattern }: Matchable, target: string): boolean {
    if (pattern != undefined) return new RegExp(pattern).test(target);
    return url != undefined && target.startsWith(url);
  }
}

export type ServiceState = {
  log: EventLog;
  failures: Failures;
  clock: Clock;
  http: ReplyBook<HTTPReply>;
  callbacks: ReplyBook<CallbackReply>;
  credentials: Credentials;
  parseJSON: (text: string) => unknown;
};

type RequestSettings = { url: string; method?: string; data?: unknown; parameters?: Record<string, unknown> };

const withParameters = (url: string, parameters: Record<string, unknown> = {}) => {
  const query = Object.entries(parameters)
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  if (query == "") return url;
  return `${url}${url.includes("?") ? "&" : "?"}${query}`;
};

const replyText = (body: unknown) => (body == undefined ? "" : typeof body == "string" ? body : JSON.stringify(body));

const parsedBody = (text: string, parseJSON: ServiceState["parseJSON"]) => {
  try {
    return parseJSON(text);
  } catch {
    return undefined;
  }
};

function respond({ log, failures, http, parseJSON }: ServiceState, { url, method = "GET", data, parameters }: RequestSettings) {
  const target = withParameters(url, parameters);
  const verb = method.toUpperCase();
  log.add("http", `${verb} ${target}`, { body: data });

  const reply = http.take(target, (candidate) => (candidate.method ?? "GET").toUpperCase() == verb);
  if (reply == undefined) {
    throw failures.record(`No reply for ${verb} ${target}. Add one to the simulation's replies.http (matched by method and URL prefix or pattern): the replies option in a flow test, or the --replies file of bun run drafts. Library/Tests/fixtures/*/sim/replies/ has examples.`);
  }
  const statusCode = reply.status ?? 200;
  const responseText = replyText(reply.body);
  return strict(
    "HTTPResponse",
    {
      success: statusCode >= 200 && statusCode < 300,
      statusCode,
      responseText,
      responseData: parsedBody(responseText, parseJSON),
      headers: {},
      error: statusCode >= 400 ? `HTTP ${statusCode}` : undefined,
    },
    failures,
  );
}

const anthropicBaseURL = "https://api.anthropic.com/v1";

function makeHTTP(services: ServiceState) {
  const { failures } = services;
  const client = () => strict("http", { request: (settings: RequestSettings) => respond(services, settings) }, failures);

  class AnthropicAI {
    constructor() {
      return strict("AnthropicAI", this, failures);
    }

    request({ path, ...settings }: Omit<RequestSettings, "url"> & { path: string }) {
      return respond(services, { ...settings, url: `${anthropicBaseURL}${path}` });
    }
  }

  return { HTTP: strict("HTTP", { create: client }, failures), AnthropicAI };
}

function makeCallbackURL({ log, failures, clock, callbacks }: ServiceState) {
  const create = () => {
    const callback = {
      baseURL: "",
      waitForResponse: true,
      parameters: {} as Record<string, unknown>,
      status: undefined as string | undefined,
      callbackResponse: {} as Record<string, unknown>,
      get url() {
        return withParameters(callback.baseURL, callback.parameters);
      },
      addParameter(key: string, value: unknown) {
        callback.parameters[key] = value;
      },
      open() {
        const hasParameters = Object.keys(callback.parameters).length > 0;
        log.add("callback", callback.baseURL, { parameters: hasParameters ? { ...callback.parameters } : undefined });
        const reply = callbacks.take(callback.url);
        if (reply == undefined) {
          throw failures.record(`No reply for the callback ${callback.baseURL}. Add one to the simulation's replies.callbacks: the replies option in a flow test, or the --replies file of bun run drafts. Library/Tests/fixtures/*/sim/replies/ has examples.`);
        }
        if (callback.waitForResponse) clock.advance(callbackSeconds);
        callback.status = reply.status ?? "success";
        callback.callbackResponse = reply.response ?? {};
        return callback.status == "success";
      },
    };
    return strict("callbackURL", callback, failures);
  };
  return strict("CallbackURL", { create }, failures);
}

function makeCredential({ log, failures, credentials }: ServiceState) {
  const create = (name: string) => {
    log.add("credential", name);
    const values = credentials[name] ?? {};
    const field = () => undefined;
    return strict(
      "credential",
      {
        addTextField: field,
        addPasswordField: field,
        authorize: () => true,
        forget: () => true,
        getValue: (key: string) => values[key] ?? `SIM-${key}`,
      },
      failures,
    );
  };
  return strict("Credential", { create }, failures);
}

export function serviceGlobals(services: ServiceState) {
  return { ...makeHTTP(services), CallbackURL: makeCallbackURL(services), Credential: makeCredential(services) };
}
