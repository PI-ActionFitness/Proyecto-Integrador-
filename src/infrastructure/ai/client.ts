import type {
  AIClient,
  AIProviderName,
  StructuredJsonRequest,
  TextGenerationRequest,
} from "./types";

export const AI_REQUEST_TIMEOUT_MS = 10_000; // 10 segundos
export const AI_TIMEOUT_ERROR_MESSAGE = "La IA no respondió a tiempo. Intenta de nuevo.";

export class AITimeoutError extends Error {
  constructor(message: string = AI_TIMEOUT_ERROR_MESSAGE) {
    super(message);
    this.name = "AITimeoutError";
  }
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = AI_REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "AbortError" || error.message.toLowerCase().includes("abort"))
    ) {
      throw new AITimeoutError();
    }
    throw new AITimeoutError();
  } finally {
    clearTimeout(timer);
  }
}

const mockClient: AIClient = {
  name: "mock",

  async generateStructuredJSON<T>(request: StructuredJsonRequest<T>): Promise<unknown> {
    return request.mockResponse();
  },

  async generateText(request: TextGenerationRequest): Promise<string> {
    return request.mockResponse();
  },
};

function createGeminiClient(apiKey: string): AIClient {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  return {
    name: "gemini",

    async generateStructuredJSON<T>(request: StructuredJsonRequest<T>): Promise<unknown> {
      const response = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: request.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: request.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: request.jsonSchema,
          },
        }),
      });

      if (!response.ok) {
        throw new AITimeoutError();
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new AITimeoutError();
      }

      return extractJsonObject(rawText);
    },

    async generateText(request: TextGenerationRequest): Promise<string> {
      const response = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: request.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: request.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.3,
          },
        }),
      });

      if (!response.ok) {
        throw new AITimeoutError();
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText) {
        throw new AITimeoutError();
      }

      return rawText;
    },
  };
}

function createOpenAIClient(apiKey: string): AIClient {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  return {
    name: "openai",

    async generateStructuredJSON<T>(request: StructuredJsonRequest<T>): Promise<unknown> {
      const response = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: request.schemaName,
              strict: true,
              schema: request.jsonSchema,
            },
          },
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        throw new AITimeoutError();
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const rawText = payload.choices?.[0]?.message?.content;
      if (!rawText) {
        throw new AITimeoutError();
      }

      return extractJsonObject(rawText);
    },

    async generateText(request: TextGenerationRequest): Promise<string> {
      const response = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        throw new AITimeoutError();
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const rawText = payload.choices?.[0]?.message?.content?.trim();
      if (!rawText) {
        throw new AITimeoutError();
      }

      return rawText;
    },
  };
}

/**
 * Resuelve el proveedor de IA activo según variables de entorno.
 * Si AI_MOCK="true" o falta la API Key del proveedor seleccionado, hace fallback automático a mock.
 */
export function getAIProviderName(): AIProviderName {
  const aiMock = process.env.AI_MOCK?.toLowerCase();
  const provider = (process.env.AI_PROVIDER || "mock").toLowerCase().trim();

  if (aiMock === "true" || provider === "mock") {
    return "mock";
  }

  if (provider === "gemini") {
    return process.env.GEMINI_API_KEY?.trim() ? "gemini" : "mock";
  }

  if (provider === "openai") {
    return process.env.OPENAI_API_KEY?.trim() ? "openai" : "mock";
  }

  return "mock";
}

export function getAIProvider(): AIClient {
  const active = getAIProviderName();

  if (active === "gemini") {
    return createGeminiClient(process.env.GEMINI_API_KEY!.trim());
  }

  if (active === "openai") {
    return createOpenAIClient(process.env.OPENAI_API_KEY!.trim());
  }

  return mockClient;
}
