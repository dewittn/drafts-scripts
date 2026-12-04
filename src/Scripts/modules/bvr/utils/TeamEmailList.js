if (typeof MarkdownSections == "undefined") require("shared/libraries/MarkdownSections.js");
if (typeof EmailDraft == "undefined") require("modules/nr/EmailDraft.js");

class TeamEmailList {
  static headings = { players: "## Player Emails", parents: "## Parent Emails" };

  #lines;

  constructor(content = "") {
    this.#lines = content.split("\n");
  }

  /**
   * @returns {boolean}
   */
  get hasSections() {
    return this.#presentHeadings.length > 0;
  }

  /**
   * @returns {string[]}
   */
  get recipients() {
    const all = this.#presentHeadings.flatMap((heading) => this.#section(heading).addresses);
    return [...new Set(all)];
  }

  /**
   * @returns {string[]}
   */
  get invalid() {
    const all = this.#presentHeadings.flatMap((heading) => this.#section(heading).invalid);
    return [...new Set(all)];
  }

  /**
   * @returns {string}
   */
  get cleanedContent() {
    const lines = this.#presentHeadings.reduce(
      (updated, heading) => MarkdownSections.replaceBody(updated, heading, this.#cleanBody(heading)),
      this.#lines,
    );
    return lines.join("\n");
  }

  get #presentHeadings() {
    return Object.values(TeamEmailList.headings).filter(
      (heading) => MarkdownSections.headingIndex(this.#lines, heading) != -1,
    );
  }

  #section(heading) {
    const body = MarkdownSections.body(this.#lines, heading) || [];
    return EmailDraft.extractAddresses(body.join("\n"));
  }

  #cleanBody(heading) {
    const { addresses, invalid } = this.#section(heading);
    const lines = [addresses.join(", "), invalid.join(", ")].filter((line) => line != "");
    return [...lines, ""];
  }
}
