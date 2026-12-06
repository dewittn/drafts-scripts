class GoogleForm {
  static viewPath = "viewform";
  static submitPath = "formResponse";
  declare ["constructor"]: typeof GoogleForm;
  #settings: GoogleFormSubmission;
  #formData: GoogleFormAnswers;

  constructor(dependencies: GoogleFormDependencies) {
    this.#settings = dependencies.settings;
    this.#formData = dependencies.formData;
  }

  static baseURL(pasted: string | undefined): string | undefined {
    const url = `${pasted || ""}`.trim().split(/[?#]/)[0];
    if (!/^https?:\/\/\S+$/.test(url)) return undefined;
    const pagePath = new RegExp(`/(${GoogleForm.viewPath}|${GoogleForm.submitPath}|edit)/?$`);
    return url.replace(pagePath, "").replace(/\/+$/, "");
  }

  get fields(): FormField[] {
    return this.#settings.fields;
  }

  get formURL(): string {
    return this.#settings.url;
  }

  get postData(): boolean | undefined {
    return this.#settings?.postData;
  }

  get viewPath(): string {
    return this.constructor.viewPath;
  }

  get submitPath(): string {
    return this.constructor.submitPath;
  }

  get urlPath(): string {
    if (this.postForm) return this.submitPath;
    return this.viewPath;
  }

  get postForm(): boolean {
    return this.postData != undefined && this.postData == true;
  }

  get submitString(): string {
    if (this.postForm == false) return "";
    return "submit=Submit&";
  }

  submit(): void {
    const queryString = this.fields
      .map((field) => {
        const fieldData = this.#formData[field.key];
        if (fieldData != undefined) {
          return `entry.${field.entryID}=${encodeURIComponent(fieldData)}`;
        }
      })
      .join("&");

    const submitURL =
      `${this.formURL}/${this.urlPath}?${this.submitString}usp=pp_url&${queryString}`;
    app.openURL(submitURL);
  }
}
