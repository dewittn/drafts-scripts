if (typeof LinkShortener == "undefined") require("shared/libraries/kutt.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class ShortLinks {
  #settings: KuttSettings;
  #ui: UIService;
  #shortener: LinkShortener | undefined;

  constructor(settings: KuttSettings, ui: UIService, shortener?: LinkShortener) {
    this.#settings = settings;
    this.#ui = ui;
    this.#shortener = shortener;
  }

  get shortener(): LinkShortener {
    if (this.#shortener == undefined) this.#shortener = new LinkShortener();
    return this.#shortener;
  }

  shortenPrompted(): string | false {
    const answer = this.#askForLink();
    if (answer == undefined) return false;

    const { target, domain, description, address } = answer;
    if (!LinkShortener.isURL(target)) return this.#fail(this.#message("invalidURL", { url: target }));
    if (this.shortener.isShortLink(target)) return this.#fail(this.#message("alreadyShort", { url: target }));

    this.#syncIfStale();
    const result = this.shortener.shorten(target, { domain, description, address });
    if (!result.link) return this.#fail(result.error ?? "Kutt did not return a short link.");

    return this.#deliver(result.link);
  }

  findPrompted(): string | false {
    const link = this.#pickLink();
    return link ? this.#deliver(link.link) : false;
  }

  editPrompted(): string | false {
    const link = this.#pickLink();
    if (!link) return false;

    const answer = this.#askForChanges(link);
    if (answer == undefined) return false;
    if (answer.button == "delete") return this.#deleteLink(link);

    const { changes } = answer;
    if (Object.keys(changes).length == 0) {
      this.#ui.displayAppMessage("info", this.#message("noChanges", {}));
      return false;
    }

    const { target } = changes;
    if (target && !LinkShortener.isURL(target)) return this.#fail(this.#message("invalidURL", { url: target }));
    if (target && this.shortener.isShortLink(target)) return this.#fail(this.#message("alreadyShort", { url: target }));

    const result = this.shortener.update(link, changes);
    if (result.success === false) return this.#fail(result.error);

    return this.#deliver(result.link, "updated");
  }

  sync(): number | false {
    const result = this.shortener.sync();
    if (!result.success) return this.#fail(result.error);

    this.#ui.displayAppMessage("success", this.#message("synced", { count: result.count }));
    return result.count;
  }

  #pickLink(): KuttLink | undefined {
    this.#syncIfStale();
    const links = this.shortener.links;
    if (links.length == 0) {
      this.#fail(this.#message("noLinks", {}));
      return undefined;
    }

    const html = this.#findLinkHTML(links);
    if (html == undefined) return undefined;

    const preview = HTMLPreview.create();
    const chosen = preview.show(html) ? context.previewValues?.["link"] : undefined;
    const link = chosen ? this.shortener.byShortLink(chosen) : undefined;
    if (!link) DraftsRuntime.cancel();
    return link;
  }

  #deleteLink(link: KuttLink): false {
    const confirm: PromptText = JSON.parse(JSON.stringify(this.#settings.deleteConfirm));
    confirm.menuMessage = confirm.menuMessage.replaceAll("[[link]]", () => link.link);
    if (this.#ui.yesNoPrompt(confirm) != "yes") {
      DraftsRuntime.cancel();
      return false;
    }

    const result = this.shortener.delete(link);
    if (result.success === false) return this.#fail(result.error);

    this.#ui.displayAppMessage("success", this.#message("deleted", { link: link.link }));
    return false;
  }

  #askForChanges(link: KuttLink): ShortLinkChanges | undefined {
    const menuSettings: MenuSettings = JSON.parse(JSON.stringify(this.#settings.editPrompt));
    menuSettings.menuMessage = menuSettings.menuMessage.replaceAll("[[link]]", () => link.link);
    const fields = menuSettings.menuItems.filter((item) => item.type == "textField");
    fields.forEach((item) => (item.data.initialText = ShortLinks.#fieldValue(link, item.data.name)));

    const menu = this.#ui.buildMenu(menuSettings);
    if (!menu.show()) {
      DraftsRuntime.cancel();
      return undefined;
    }

    const changes: Record<string, string> = {};
    for (const { data } of fields) {
      const value = String(menu.fieldValues[data.name] ?? "").trim();
      if (value && value != ShortLinks.#fieldValue(link, data.name)) changes[data.name] = value;
    }
    return { button: menu.buttonPressed, changes };
  }

  static #fieldValue(link: KuttLink, name: string): string {
    const values: Record<string, string | null | undefined> = {
      target: link.target,
      address: link.address,
      description: link.description,
    };
    return values[name] ?? "";
  }

  #deliver(link: string, message: "shortened" | "updated" = "shortened"): string {
    this.#ui.insertAtCursor(link);
    app.setClipboard(link);
    this.#ui.displayAppMessage("success", this.#message(message, { link }));
    return link;
  }

  #findLinkHTML(links: KuttLink[]): string | undefined {
    const { template } = this.#settings.findLink;
    const page = fetchTemplate(template);
    if (page == undefined) {
      this.#ui.displayErrorMessage(`Kutt template "${template}" could not be read!`, {
        class: "ShortLinks",
        function: "#findLinkHTML()",
        template,
      });
      return undefined;
    }

    const newestFirst = [...links].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const data = newestFirst.map(({ link, target, description }) => ({ link, target, description }));
    const json = JSON.stringify(data).replaceAll("<", "\\u003c");
    return page.replace("[[links]]", () => json);
  }

  #syncIfStale(): void {
    if (!this.shortener.needsSync(this.#settings.syncAfterDays)) return;

    const result = this.shortener.sync();
    if (!result.success) console.log(`Automatic Kutt sync failed: ${result.error}`);
  }

  #askForLink(): ShortLinkRequest | undefined {
    const menuSettings: MenuSettings = JSON.parse(JSON.stringify(this.#settings.shortenPrompt));
    const field = menuSettings.menuItems.find((item) => item.type == "textField");
    if (field == undefined) {
      this.#ui.displayErrorMessage('Kutt setting "shortenPrompt" has no text field for the link!', {
        class: "ShortLinks",
        function: "#askForLink()",
      });
      return undefined;
    }

    const clipboard = app.getClipboard();
    if (LinkShortener.isURL(clipboard) && !this.shortener.isShortLink(clipboard)) field.data.initialText = clipboard.trim();

    const domains = this.shortener.domains;
    const domainMenu = this.#fillDomainMenu(menuSettings, domains);

    const menu = this.#ui.buildMenu(menuSettings);
    if (!menu.show()) {
      DraftsRuntime.cancel();
      return undefined;
    }

    const target = String(menu.fieldValues[field.data.name] ?? "").trim();
    const description = String(menu.fieldValues["description"] ?? "").trim();
    const address = String(menu.fieldValues["address"] ?? "").trim();
    const pickedRow = domainMenu ? menu.fieldValues[domainMenu.data.name]?.[0] : undefined;
    return { target, domain: domains[pickedRow ?? 0], description, address };
  }

  #fillDomainMenu(menuSettings: MenuSettings, domains: string[]): MenuItem | undefined {
    const index = menuSettings.menuItems.findIndex((item) => item.data.name == "domain");
    if (index == -1) return undefined;

    if (domains.length < 2) {
      menuSettings.menuItems.splice(index, 1);
      return undefined;
    }

    const item = menuSettings.menuItems[index];
    item.data.columns = [domains];
    item.data.selectedRows = [0];
    return item;
  }

  #message(name: keyof KuttMessages, values: Record<string, string | number>): string {
    return Object.entries(values).reduce(
      (text, [key, value]) => text.replaceAll(`[[${key}]]`, () => String(value)),
      this.#settings.messages[name],
    );
  }

  #fail(message: string): false {
    DraftsRuntime.fail(message);
    return false;
  }
}
