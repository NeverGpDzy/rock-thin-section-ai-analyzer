import axios from "axios";
import { getRuntimeLlmConfig, hasLlmConfig } from "@/config/env";

export interface ChatCompletionToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface ChatCompletionMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: ChatCompletionToolCall[];
}

export interface ChatCompletionTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

interface ChatCompletionResponse {
  choices: Array<{
    message: {
      content: string | null;
      tool_calls?: ChatCompletionToolCall[];
    };
  }>;
  error?: {
    message?: string;
  };
}

const ensureLlmConfig = () => {
  if (!hasLlmConfig()) {
    throw new Error(
      "当前未配置大模型接口，请先补充模型地址、API Key 和模型名。",
    );
  }

  return getRuntimeLlmConfig();
};

const getEndpointCandidates = (baseUrl: string) => {
  const normalized = baseUrl.replace(/\/+$/, "");

  if (!normalized) {
    return [];
  }

  if (normalized.endsWith("/chat/completions")) {
    return [normalized];
  }

  if (normalized.endsWith("/v1")) {
    return [`${normalized}/chat/completions`];
  }

  return Array.from(
    new Set([
      `${normalized}/chat/completions`,
      `${normalized}/v1/chat/completions`,
    ]),
  );
};

const buildHeaders = (apiKey: string) => ({
  Authorization: `Bearer ${apiKey}`,
  "Content-Type": "application/json",
});

const buildPayload = ({
  model,
  messages,
  tools,
  temperature = 0.2,
  stream = false,
}: {
  model: string;
  messages: ChatCompletionMessage[];
  tools?: ChatCompletionTool[];
  temperature?: number;
  stream?: boolean;
}) => {
  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature,
    stream,
  };

  if (tools?.length) {
    payload.tools = tools;
    payload.tool_choice = "auto";
  }

  return payload;
};

const parseAxiosError = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.error?.message ||
      error.response?.data?.message ||
      error.message
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "模型请求失败。";
};

const parseFetchError = async (response: Response) => {
  try {
    const text = await response.text();

    if (!text) {
      return `${response.status} ${response.statusText}`;
    }

    try {
      const parsed = JSON.parse(text) as {
        error?: { message?: string };
        message?: string;
      };

      return (
        parsed.error?.message ||
        parsed.message ||
        `${response.status} ${response.statusText}`
      );
    } catch {
      return text;
    }
  } catch {
    return `${response.status} ${response.statusText}`;
  }
};

export const createChatCompletion = async ({
  messages,
  tools,
  temperature = 0.2,
}: {
  messages: ChatCompletionMessage[];
  tools?: ChatCompletionTool[];
  temperature?: number;
}) => {
  const config = ensureLlmConfig();
  let lastError = "模型请求失败。";

  for (const endpoint of getEndpointCandidates(config.llmBaseUrl)) {
    try {
      const response = await axios.post<ChatCompletionResponse>(
        endpoint,
        buildPayload({
          model: config.llmModel,
          messages,
          tools,
          temperature,
          stream: false,
        }),
        {
          headers: buildHeaders(config.llmApiKey),
          timeout: 60_000,
        },
      );

      return response.data;
    } catch (error) {
      lastError = parseAxiosError(error);
    }
  }

  throw new Error(lastError);
};

const streamFromJson = async ({
  response,
  onChunk,
}: {
  response: Response;
  onChunk?: (chunk: string, fullText: string) => void;
}) => {
  const data = (await response.json()) as ChatCompletionResponse;
  const content = data.choices?.[0]?.message?.content?.trim() ?? "";

  if (content && onChunk) {
    onChunk(content, content);
  }

  return content;
};

export const streamChatCompletion = async ({
  messages,
  tools,
  temperature = 0.2,
  onChunk,
  signal,
}: {
  messages: ChatCompletionMessage[];
  tools?: ChatCompletionTool[];
  temperature?: number;
  onChunk?: (chunk: string, fullText: string) => void;
  signal?: AbortSignal;
}) => {
  const config = ensureLlmConfig();
  let lastError = "模型流式请求失败。";

  for (const endpoint of getEndpointCandidates(config.llmBaseUrl)) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: buildHeaders(config.llmApiKey),
        body: JSON.stringify(
          buildPayload({
            model: config.llmModel,
            messages,
            tools,
            temperature,
            stream: true,
          }),
        ),
        signal,
      });

      if (!response.ok) {
        lastError = await parseFetchError(response);
        continue;
      }

      const contentType = response.headers.get("content-type") ?? "";

      if (contentType.includes("application/json")) {
        return streamFromJson({ response, onChunk });
      }

      if (!response.body) {
        throw new Error("模型响应不包含可读取的流。");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";

        for (const block of blocks) {
          const lines = block
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);

          for (const line of lines) {
            if (!line.startsWith("data:")) {
              continue;
            }

            const data = line.slice(5).trim();

            if (!data || data === "[DONE]") {
              continue;
            }

            try {
              const parsed = JSON.parse(data) as {
                choices?: Array<{
                  delta?: {
                    content?: string;
                  };
                }>;
              };

              const chunk = parsed.choices?.[0]?.delta?.content;

              if (chunk) {
                fullText += chunk;
                onChunk?.(chunk, fullText);
              }
            } catch {
              // Ignore non-JSON heartbeat chunks.
            }
          }
        }
      }

      const remaining = buffer.trim();

      if (remaining.startsWith("data:")) {
        const data = remaining.slice(5).trim();

        if (data && data !== "[DONE]") {
          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{
                delta?: {
                  content?: string;
                };
              }>;
            };

            const chunk = parsed.choices?.[0]?.delta?.content;

            if (chunk) {
              fullText += chunk;
              onChunk?.(chunk, fullText);
            }
          } catch {
            // Ignore trailing malformed chunk.
          }
        }
      }

      return fullText;
    } catch (error) {
      lastError =
        error instanceof Error ? error.message : "模型流式请求失败。";
    }
  }

  throw new Error(lastError);
};
