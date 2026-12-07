// ***************
// * Kutt Class
// ***************
class Kutt {
  static pageSize = 50;

  #apiKey: string;
  #domain: string;
  #endPointURL: string;

  constructor() {
    const credential = this.#authorize();
    this.#domain = Kutt.#baseURL(credential.getValue("domain"));
    this.#apiKey = credential.getValue("api_key");
    this.#endPointURL = `${this.#domain}/api/v2`;
  }

  static hostOf(url: string | undefined): string {
    return String(url ?? "").trim().replace(/^https?:\/\//i, "").split("/")[0].toLowerCase();
  }

  get host(): string {
    return Kutt.hostOf(this.#domain);
  }

  #authorize(): Credential {
    const credential = Credential.create("Kutt", "Kutt.it API");
    credential.addTextField("domain", "Kutt address (e.g., https://lnk.example.com)");
    credential.addPasswordField("api_key", "API Key");
    credential.authorize();
    return credential;
  }

  static #baseURL(domain: string | undefined): string {
    const trimmed = String(domain ?? "").trim().replace(/\/+$/, "");
    if (trimmed == "") throw new Error("No Kutt address saved. Reset the Kutt credential in Drafts settings.");
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }

  createLink(target: string, options: KuttCreateOptions = {}): KuttLink | KuttFailure {
    return this.#request("POST", "/links", "Create Link Failed", { target, reuse: true, ...options });
  }

  updateLink(id: string, changes: KuttLinkChanges): KuttLink | KuttFailure {
    return this.#request("PATCH", `/links/${id}`, "Update Link Failed", changes);
  }

  deleteLink(id: string): KuttDeleted | KuttFailure {
    return this.#request("DELETE", `/links/${id}`, "Delete Link Failed");
  }

  getLinks({ limit = Kutt.pageSize, skip = 0 }: { limit?: number; skip?: number } = {}): KuttLinkPage | KuttFailure {
    return this.#request("GET", `/links?limit=${limit}&skip=${skip}`, "Get Links Failed");
  }

  getAllLinks(): KuttLinkPage | KuttFailure {
    const links: KuttLink[] = [];

    while (true) {
      const page = this.getLinks({ skip: links.length });
      if (page.success === false) return page;

      const data = Array.isArray(page.data) ? page.data : [];
      links.push(...data);
      if (data.length == 0 || links.length >= page.total) break;
    }

    return { data: links, total: links.length };
  }

  getUserInfo(): KuttUser | KuttFailure {
    return this.#request("GET", "/users", "Get User Info Failed");
  }

  #request<Reply>(method: string, path: string, failMessage: string, data?: KuttRequestData): Reply | KuttFailure {
    const request: Parameters<HTTP["request"]>[0] = { url: `${this.#endPointURL}${path}`, method, headers: { "X-API-Key": this.#apiKey } };
    if (data) Object.assign(request, { encoding: "json", data });

    const response = HTTP.create().request(request);
    if (!response.success) return this.#requestError(response, failMessage);

    try {
      return JSON.parse(response.responseText);
    } catch (error) {
      return this.#requestError(response, `${failMessage}: reply is not JSON`);
    }
  }

  #requestError(response: HTTPResponse, message: string): KuttFailure {
    const reason = Kutt.#errorReason(response);
    const errorMessage = `Kutt Error: ${response.statusCode} - ${message}${reason ? `: ${reason}` : ""}`;
    console.log(`${errorMessage}\n${response.responseText}`);
    return { success: false, error: errorMessage, statusCode: response.statusCode };
  }

  static #errorReason(response: HTTPResponse): string | undefined {
    try {
      return JSON.parse(response.responseText).error ?? response.error;
    } catch (error) {
      return response.error;
    }
  }
}

// ***************
// * LinkShortener Class
// ***************
class LinkShortener {
  static cacheFile = "/Library/Data/links.json";

  #kutt: Kutt;
  #files: FileManager;
  #links = new Map<string, KuttLink>();
  #customDomains: string[] = [];
  #syncedAt: string | undefined;

  constructor(kutt: Kutt = new Kutt(), fileManager: FileManager = FileManager.createCloud()) {
    this.#kutt = kutt;
    this.#files = fileManager;
    this.#loadCache();
  }

  static isURL(text: string | undefined): boolean {
    return /^https?:\/\/\S+$/i.test(String(text ?? "").trim());
  }

  static normalizeURL(url: string | undefined): string {
    const trimmed = String(url ?? "").trim().replace(/\/+$/, "");
    return trimmed.replace(/^(https?:\/\/[^/?#]+)/i, (origin) => origin.toLowerCase());
  }

  get domains(): string[] {
    return [...new Set([this.#kutt.host, ...this.#customDomains])];
  }

  get links(): KuttLink[] {
    return Array.from(this.#links.values());
  }

  isShortLink(url: string): boolean {
    return this.domains.includes(Kutt.hostOf(url));
  }

  needsSync(days: number, now: Date = new Date()): boolean {
    if (this.#syncedAt == undefined) return true;
    return now.getTime() - new Date(this.#syncedAt).getTime() > days * 24 * 60 * 60 * 1000;
  }

  byShortLink(url: string): KuttLink | undefined {
    return this.links.find((link) => link.link == url);
  }

  lookup(target: string): KuttLink | undefined {
    return this.#links.get(LinkShortener.normalizeURL(target));
  }

  shorten(target: string, { domain = this.#kutt.host, description = "", address = "" }: ShortenOptions = {}): KuttLink | KuttFailure {
    target = target.trim();

    const found = address.trim() == "" ? (this.lookup(target) ?? this.#lookupNewest(target)) : undefined;
    if (found) return found;

    console.log(`No short link for ${target}, creating one on ${domain}`);
    const result = this.#kutt.createLink(target, this.#createOptions(domain, description, address));

    if (result.link) {
      this.#remember(result);
      this.#saveCache();
    }
    return result;
  }

  #createOptions(domain: string, description: string, address: string): KuttCreateOptions {
    const options: KuttCreateOptions = {};
    if (domain != this.#kutt.host) options.domain = domain;
    if (description.trim()) options.description = description.trim();
    if (address.trim()) Object.assign(options, { customurl: address.trim(), reuse: false });
    return options;
  }

  update(link: KuttLink, changes: KuttLinkChanges): KuttLink | KuttFailure {
    const result = this.#kutt.updateLink(link.id, changes);
    if (result.success === false) return result;

    const shortLink = changes.address ? link.link.replace(/[^/]+$/, changes.address) : link.link;
    const updated = { ...link, ...changes, link: shortLink, updated_at: result.updated_at ?? link.updated_at };

    const oldKey = LinkShortener.normalizeURL(link.target);
    if (this.#links.get(oldKey)?.id == link.id) this.#links.delete(oldKey);
    this.#links.set(LinkShortener.normalizeURL(updated.target), updated);
    this.#saveCache();
    return updated;
  }

  delete(link: KuttLink): KuttFailure | { success: true } {
    const result = this.#kutt.deleteLink(link.id);
    if (result.success === false) return result;

    const key = LinkShortener.normalizeURL(link.target);
    if (this.#links.get(key)?.id == link.id) this.#links.delete(key);
    this.#saveCache();
    return { success: true };
  }

  sync(now: Date = new Date()): KuttSyncResult {
    const result = this.#kutt.getAllLinks();
    if (result.success === false) return result;

    const user = this.#kutt.getUserInfo();
    if (user.success === false) return user;

    this.#customDomains = (user.domains ?? []).filter((domain) => !domain.banned).map((domain) => domain.address.toLowerCase());
    this.#links.clear();
    (result.data ?? []).forEach((link) => this.#remember(link));
    this.#syncedAt = now.toISOString();

    if (!this.#saveCache()) return { success: false, error: `Could not save ${LinkShortener.cacheFile}.` };
    return { success: true, count: this.#links.size };
  }

  #lookupNewest(target: string): KuttLink | undefined {
    const page = this.#kutt.getLinks();
    if (!Array.isArray(page.data)) return undefined;

    page.data.forEach((link) => this.#remember(link));
    const found = this.lookup(target);
    if (found) this.#saveCache();
    return found;
  }

  #remember(link: KuttLink): void {
    if (!link?.target || !link?.link) return;

    const key = LinkShortener.normalizeURL(link.target);
    const existing = this.#links.get(key);
    if (existing && String(existing.created_at) <= String(link.created_at)) return;
    this.#links.set(key, link);
  }

  #loadCache(): void {
    const file = LinkShortener.cacheFile;
    const data: KuttLinkCache | undefined = this.#files.exists(file) ? this.#files.readJSON(file) : undefined;
    if (!Array.isArray(data?.links)) return;

    this.#syncedAt = data.syncedAt;
    this.#customDomains = Array.isArray(data.domains) ? data.domains : [];
    data.links.forEach((link) => this.#remember(link));
  }

  #saveCache(): boolean {
    const data = { syncedAt: this.#syncedAt, domains: this.#customDomains, links: this.links };
    const saved = this.#files.writeJSON(LinkShortener.cacheFile, data);
    if (!saved) console.log(`Could not save ${LinkShortener.cacheFile}`);
    return saved;
  }
}
