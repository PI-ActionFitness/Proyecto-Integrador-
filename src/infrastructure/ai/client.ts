import { mockProvider } from "./mockProvider";
import { AIProvider, AI_SHIFT_SYSTEM_PROMPT } from "./types";

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function createGeminiProvider(apiKey: string): AIProvider {
  return {
    name: "gemini",
    async parseShift(text: string): Promise<unknown> {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: AI_SHIFT_SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini API respondió con estado ${response.status}`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Gemini API no devolvió contenido interpretable");
      }

      return extractJsonObject(rawText);
    },
  };
}

function createOpenAIProvider(apiKey: string): AIProvider {
  return {
    name: "openai",
    async parseShift(text: string): Promise<unknown> {
      const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: AI_SHIFT_SYSTEM_PROMPT },
            { role: "user", content: text },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API respondió con estado ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const rawText = payload.choices?.[0]?.message?.content;
      if (!rawText) {
        throw new Error("OpenAI API no devolvió contenido interpretable");
      }

      return extractJsonObject(rawText);
    },
  };
}

/**
 * Devuelve el proveedor de IA activo según las variables de entorno.
 * Reglas de seguridad y resiliencia:
 * - Si AI_MOCK="true" (o no está explícitamente en "false" con key válida), usa mockProvider.
 * - Si falta la API Key del proveedor configurado, hace fallback automático a mockProvider
 *   para no romper build ni runtime.
 */
export function getAIProvider(): AIProvider {
  const aiMock = process.env.AI_MOCK?.toLowerCase();
  const provider = (process.env.AI_PROVIDER || "mock").toLowerCase().trim();

  if (aiMock === "true" || provider === "mock") {
    return mockProvider;
  }

  if (provider === "gemini") {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      return mockProvider;
    }
    return createGeminiProvider(geminiKey);
  }

  if (provider === "openai") {
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (!openaiKey) {
      return mockProvider;
    }
    return createOpenAIProvider(openaiKey);
  }

  return mockProvider;
}
