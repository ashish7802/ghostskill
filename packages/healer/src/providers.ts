export interface RepairProvider {
  readonly name: string;
  repairRunner(prompt: string): Promise<string>;
}

export class OllamaRepairProvider implements RepairProvider {
  readonly name = "ollama";
  constructor(
    private baseUrl = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
    private model = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b",
  ) {}

  async repairRunner(prompt: string): Promise<string> {
    const res = await fetch(`${this.baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model, prompt, stream: false }),
    });
    if (!res.ok) {
      throw new Error(`Ollama repair failed: HTTP ${res.status}`);
    }
    const data = (await res.json()) as { response?: string };
    return data.response ?? "";
  }
}

export class GeminiRepairProvider implements RepairProvider {
  readonly name = "gemini";
  constructor(
    private apiKey = process.env.GEMINI_API_KEY ?? "",
    private model = "gemini-2.5-flash",
  ) {}

  async repairRunner(prompt: string): Promise<string> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY is not set");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini repair failed: HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }
}

export class OpenAIRepairProvider implements RepairProvider {
  readonly name = "openai";
  constructor(
    private apiKey = process.env.OPENAI_API_KEY ?? "",
    private model = "gpt-4o-mini",
  ) {}

  async repairRunner(prompt: string): Promise<string> {
    if (!this.apiKey) throw new Error("OPENAI_API_KEY is not set");
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI repair failed: HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? "";
  }
}

export class AnthropicRepairProvider implements RepairProvider {
  readonly name = "anthropic";
  constructor(
    private apiKey = process.env.ANTHROPIC_API_KEY ?? "",
    private model = "claude-3-5-sonnet-latest",
  ) {}

  async repairRunner(prompt: string): Promise<string> {
    if (!this.apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Anthropic repair failed: HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ text?: string }>;
    };
    return data.content?.[0]?.text ?? "";
  }
}

export function createRepairProviderFromEnv(): RepairProvider {
  const preferred = (process.env.GHOSTSKILL_HEALER_PROVIDER ?? "ollama").toLowerCase();
  if (preferred === "anthropic" || (!process.env.GHOSTSKILL_HEALER_PROVIDER && process.env.ANTHROPIC_API_KEY)) {
    return new AnthropicRepairProvider();
  }
  if (preferred === "gemini" || (!process.env.GHOSTSKILL_HEALER_PROVIDER && process.env.GEMINI_API_KEY)) {
    return new GeminiRepairProvider();
  }
  if (preferred === "openai" || (!process.env.GHOSTSKILL_HEALER_PROVIDER && process.env.OPENAI_API_KEY)) {
    return new OpenAIRepairProvider();
  }
  return new OllamaRepairProvider();
}
