const normalizeBaseUrl = (value: string | undefined, fallback: string) =>
  (value?.trim() || fallback).replace(/\/+$/, "");

export const env = {
  apiBaseUrl: normalizeBaseUrl(
    import.meta.env.VITE_API_BASE_URL,
    "http://localhost:8000/api",
  ),
  assetBaseUrl: normalizeBaseUrl(
    import.meta.env.VITE_ASSET_BASE_URL,
    "http://localhost:8000",
  ),
  useMock: (import.meta.env.VITE_USE_MOCK ?? "false") === "true",
  llmBaseUrl: normalizeBaseUrl(import.meta.env.VITE_LLM_BASE_URL, ""),
  llmApiKey: import.meta.env.VITE_LLM_API_KEY?.trim() ?? "",
  llmModel: import.meta.env.VITE_LLM_MODEL?.trim() ?? "",
};

export const hasLlmConfig = Boolean(
  env.llmBaseUrl && env.llmApiKey && env.llmModel,
);
