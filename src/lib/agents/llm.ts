import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatOllama } from "@langchain/ollama";
import { ChatOpenAI } from "@langchain/openai";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { env } from "@/lib/env";

export interface ResolvedModel {
  model: BaseChatModel | null;
  providerLabel: string;
}

/**
 * Resolves a LangChain chat model supporting:
 * - Ollama (local free inference)
 * - OpenAI
 * - Google Gemini
 * - Deterministic local fallback if no model/daemon is configured
 */
export async function resolveAgentModel(): Promise<ResolvedModel> {
  const mode = env.aiProvider;

  if (mode === "openai" || (mode === "auto" && env.openAiApiKey)) {
    if (env.openAiApiKey) {
      return {
        model: new ChatOpenAI({
          apiKey: env.openAiApiKey,
          model: env.openAiModel,
          temperature: 0.2
        }),
        providerLabel: `openai:${env.openAiModel}`
      };
    }
  }

  if (mode === "gemini" || (mode === "auto" && env.googleApiKey)) {
    if (env.googleApiKey) {
      return {
        model: new ChatGoogleGenerativeAI({
          apiKey: env.googleApiKey,
          model: env.geminiModel,
          temperature: 0.2
        }),
        providerLabel: `gemini:${env.geminiModel}`
      };
    }
  }

  if (mode === "ollama" || mode === "auto") {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 800);
      const ping = await fetch(`${env.ollamaBaseUrl}/api/tags`, {
        signal: controller.signal
      });
      clearTimeout(timer);
      if (ping.ok) {
        return {
          model: new ChatOllama({
            baseUrl: env.ollamaBaseUrl,
            model: env.ollamaModel,
            temperature: 0.2
          }),
          providerLabel: `ollama:${env.ollamaModel}`
        };
      }
    } catch {
      // Ollama not reachable locally
    }
  }

  return {
    model: null,
    providerLabel: "sportsai-deterministic-engine"
  };
}
