if (typeof MarkdownSections == "undefined") require("shared/libraries/MarkdownSections.js");
if (typeof EmailDraft == "undefined") require("modules/nr/EmailDraft.js");

class TeamEmailList {
  static headings = { players: "## Player Emails", parents: "## Parent Emails" };

  #lines: string[];

  constructor(content: string = "") {
    this.#lines = content.split("\n");
  }

  get hasSections(): boolean {
    return this.#presentHeadings.length > 0;
  }

  get recipients(): string[] {
    const all = this.#presentHeadings.flatMap((heading) => this.#section(heading).addresses);
    return [...new Set(all)];
  }

  get invalid(): string[] {
    const all = this.#presentHeadings.flatMap((heading) => this.#section(heading).invalid);
    return [...new Set(all)];
  }

  get cleanedContent(): string {
    const lines = this.#presentHeadings.reduce(
      (updated, heading) => MarkdownSections.replaceBody(updated, heading, this.#cleanBody(heading)),
      this.#lines,
    );
    return lines.join("\n");
  }

  get #presentHeadings(): string[] {
    return Object.values(TeamEmailList.headings).filter(
      (heading) => MarkdownSections.headingIndex(this.#lines, heading) != -1,
    );
  }

  #section(heading: string): ReturnType<typeof EmailDraft.extractAddresses> {
    const body = MarkdownSections.body(this.#lines, heading) || [];
    return EmailDraft.extractAddresses(body.join("\n"));
  }

  #cleanBody(heading: string): string[] {
    const { addresses, invalid } = this.#section(heading);
    const lines = [addresses.join(", "), invalid.join(", ")].filter((line) => line != "");
    return [...lines, ""];
  }
}
