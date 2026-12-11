class LanguageModel {
  static create(settings: LanguageModelSettings = {}): AppleLanguageModel | AnthropicLanguageModel {
    const providers: Record<string, typeof AppleLanguageModel | typeof AnthropicLanguageModel> = { apple: AppleLanguageModel, anthropic: AnthropicLanguageModel };
    const Provider = providers[settings.provider ?? ""];
    if (Provider == undefined) {
      throw new Error(`Unknown language model provider "${settings.provider}" (use apple or anthropic)`);
    }
    return new Provider(settings);
  }
}

class AppleLanguageModel {
  #settings: LanguageModelSettings;
  lastError: string | undefined;

  constructor(settings: LanguageModelSettings) {
    this.#settings = settings;
  }

  get mode(): modelSessionMode {
    return this.#settings.mode || "onDevice";
  }

  respond(prompt: string): string | undefined {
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

  #fail(message: string | undefined): undefined {
    this.lastError = message;
    return undefined;
  }
}

class AnthropicLanguageModel {
  #settings: LanguageModelSettings;
  lastError: string | undefined;

  constructor(settings: LanguageModelSettings) {
    this.#settings = settings;
  }

  get options(): AnthropicOptions {
    const { model, maxTokens = 4096, instructions = [], temperature, thinking } = this.#settings;
    const options: AnthropicOptions = { model, max_tokens: maxTokens };
    if (thinking != undefined) options.thinking = { type: thinking };
    if (instructions.length > 0) options.system = instructions.join("\n");
    if (temperature != undefined) options.temperature = temperature;
    return options;
  }

  respond(prompt: string): string | undefined {
    if (!this.#settings.model) return this.#fail("Set a model for the anthropic provider.");

    const ai = new AnthropicAI();
    const data = { ...this.options, messages: [{ role: "user", content: prompt }] };
    const response = ai.request({ path: "/messages", method: "POST", data });
    if (!response.success) return this.#fail(AnthropicLanguageModel.errorMessage(response));

    const reply: AnthropicReply = response.responseData || {};
    if (reply.stop_reason == "max_tokens") {
      return this.#fail(`The reply was cut off at ${this.options.max_tokens} tokens. Raise maxTokens.`);
    }

    const text = AnthropicLanguageModel.replyText(reply);
    return text == "" ? this.#fail("The reply had no text.") : text;
  }

  static replyText(reply: AnthropicReply): string {
    const blocks = Array.isArray(reply?.content) ? reply.content : [];
    return blocks
      .filter((block) => block.type == "text")
      .map((block) => block.text)
      .join("")
      .trim();
  }

  static errorMessage(response: HTTPResponse): string {
    const apiMessage = response.responseData?.error?.message;
    return apiMessage ? `Anthropic: ${apiMessage}` : `Anthropic request failed (HTTP ${response.statusCode}).`;
  }

  #fail(message: string): undefined {
    this.lastError = message;
    return undefined;
  }
}
