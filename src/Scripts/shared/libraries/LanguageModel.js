class LanguageModel {
  static create(settings = {}) {
    const providers = { apple: AppleLanguageModel, anthropic: AnthropicLanguageModel };
    const Provider = providers[settings.provider];
    if (Provider == undefined) {
      throw new Error(`Unknown language model provider "${settings.provider}" (use apple or anthropic)`);
    }
    return new Provider(settings);
  }
}

class AppleLanguageModel {
  #settings;
  lastError;

  constructor(settings) {
    this.#settings = settings;
  }

  get mode() {
    return this.#settings.mode || "onDevice";
  }

  respond(prompt) {
    if (typeof ModelSession == "undefined") return this.#fail("ModelSession needs iOS or macOS 27.");

    const session = ModelSession.create(this.mode);
    if (!session.isAvailable) return this.#fail(`The ${this.mode} model is not available on this device.`);

    session.toolSets = [];
    (this.#settings.instructions || []).forEach((instruction) => session.addInstruction(instruction));
    if (this.#settings.temperature != undefined) session.temperature = this.#settings.temperature;

    const response = session.respond(prompt);
    if (!response) return this.#fail(session.lastError);
    return `${response}`.trim();
  }

  #fail(message) {
    this.lastError = message;
    return undefined;
  }
}

class AnthropicLanguageModel {
  #settings;
  lastError;

  constructor(settings) {
    this.#settings = settings;
  }

  get options() {
    const { model, maxTokens = 4096, instructions = [], temperature, thinking } = this.#settings;
    const options = { model, max_tokens: maxTokens };
    if (thinking === false) options.thinking = { type: "disabled" };
    if (instructions.length > 0) options.system = instructions.join("\n");
    if (temperature != undefined) options.temperature = temperature;
    return options;
  }

  respond(prompt) {
    if (!this.#settings.model) return this.#fail("Set a model for the anthropic provider.");

    const ai = new AnthropicAI();
    const data = { ...this.options, messages: [{ role: "user", content: prompt }] };
    const response = ai.request({ path: "/messages", method: "POST", data: /** @type {any} */ (data) });
    if (!response.success) return this.#fail(AnthropicLanguageModel.errorMessage(response));

    const reply = response.responseData || {};
    if (reply.stop_reason == "max_tokens") {
      return this.#fail(`The reply was cut off at ${this.options.max_tokens} tokens. Raise maxTokens.`);
    }

    const text = AnthropicLanguageModel.replyText(reply);
    return text == "" ? this.#fail("The reply had no text.") : text;
  }

  static replyText(reply) {
    const blocks = Array.isArray(reply?.content) ? reply.content : [];
    return blocks
      .filter((block) => block.type == "text")
      .map((block) => block.text)
      .join("")
      .trim();
  }

  static errorMessage(response) {
    const apiMessage = response.responseData?.error?.message;
    return apiMessage ? `Anthropic: ${apiMessage}` : `Anthropic request failed (HTTP ${response.statusCode}).`;
  }

  #fail(message) {
    this.lastError = message;
    return undefined;
  }
}
