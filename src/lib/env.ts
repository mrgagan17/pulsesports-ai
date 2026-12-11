export type SportsProviderName = "mock" | "espn" | "api-sports" | "football-data";
export type AIProviderName = "auto" | "ollama" | "openai" | "gemini";

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  authSecret:
    process.env.AUTH_SECRET ??
    (process.env.NODE_ENV === "production"
      ? undefined
      : "dev-fallback-secret-do-not-use-in-prod"),
  sportsProvider: (process.env.SPORTS_PROVIDER ?? "mock") as SportsProviderName,
  apiSportsKey: process.env.API_SPORTS_KEY ?? "",
  footballDataApiKey: process.env.FOOTBALL_DATA_API_KEY ?? "",
  cacheTtlLiveSeconds: Number(process.env.CACHE_TTL_LIVE_SECONDS ?? "20"),
  cacheTtlStaticSeconds: Number(process.env.CACHE_TTL_STATIC_SECONDS ?? "21600"),
  aiProvider: (process.env.AI_PROVIDER ?? "auto") as AIProviderName,
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "llama3.1:8b",
  openAiApiKey: process.env.OPENAI_API_KEY ?? "",
  openAiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  googleApiKey: process.env.GOOGLE_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  cronSecret: process.env.CRON_SECRET ?? "",
  googleClientId: process.env.AUTH_GOOGLE_ID ?? "",
  googleClientSecret: process.env.AUTH_GOOGLE_SECRET ?? "",
  githubClientId: process.env.AUTH_GITHUB_ID ?? "",
  githubClientSecret: process.env.AUTH_GITHUB_SECRET ?? ""
};
