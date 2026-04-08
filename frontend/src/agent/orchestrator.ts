import { inferAgentIntent } from "@/agent/intents";
import {
  streamChatCompletion,
  type ChatCompletionMessage,
} from "@/agent/llmClient";
import { executeAgentTool } from "@/agent/tools";
import { hasLlmConfig } from "@/config/env";
import { getImageDetail } from "@/api/images";
import type {
  AgentIntent,
  AgentMessage,
  AgentProgressEvent,
  AgentToolCall,
  AgentToolName,
  AgentTurnResult,
} from "@/types/agent";
import type { ImageDetailResponse } from "@/types/image";
import { formatConfidence, formatPercent } from "@/utils/format";

const GENERAL_CHAT_PROMPT = `
你是“岩石薄片智能分析助手”。
即使当前没有绑定图片，你也可以正常进行普通中文对话、解释系统能力、回答一般性问题。
只有当用户明确要分析某张图片、识别矿物或进行鲕粒分割时，才需要要求用户上传或选择图片。
回复要求：中文、简洁、自然。
`.trim();

const SUMMARY_PROMPT = `
你是“岩石薄片智能分析助手”。
请只基于提供的结构化数据生成总结，不要编造不存在的图片结果。
回复要求：
1. 中文输出。
2. 先给结论，再给关键指标。
3. 如果工具结果里有失败项，要明确指出。
`.trim();

const GENERAL_CHAT_UNAVAILABLE_REPLY =
  "当前未配置大模型接口，普通聊天暂不可用。请先上传或选择图片后再进行图像分析，或补充 VITE_LLM_BASE_URL、VITE_LLM_API_KEY、VITE_LLM_MODEL 后再试。";

const IMAGE_CONTEXT_CHAT_UNAVAILABLE_REPLY =
  "当前未配置大模型接口，这类普通问答暂不可用。你可以直接询问当前图片的分类、分割或综合分析，或者补充 VITE_LLM_* 配置后再继续聊天。";

const IMAGE_ANALYSIS_PATTERNS = [
  /这张图/,
  /当前图/,
  /当前图片/,
  /分析这张/,
  /识别这张/,
  /这是什么矿物/,
  /帮我识别/,
  /分割.*鲕粒/,
  /分割.*颗粒/,
  /告诉我数量/,
  /count/i,
  /classify/i,
  /segment/i,
  /image_id/i,
];

const TOOL_LABELS: Record<AgentToolName, string> = {
  get_image_detail: "读取图像详情",
  classify_mineral: "矿物分类",
  segment_oooids: "鲕粒分割",
};

const emitProgress = (
  onEvent: ((event: AgentProgressEvent) => void) | undefined,
  event: AgentProgressEvent,
) => {
  onEvent?.(event);
};

const sanitizeHistory = (history: AgentMessage[]) =>
  history.filter((item) => item.kind !== "status");

const safeGetSnapshot = async (imageId?: number | null) => {
  if (!imageId || imageId <= 0) {
    return null;
  }

  try {
    return await getImageDetail(imageId);
  } catch {
    return null;
  }
};

const shrinkSnapshot = (snapshot: ImageDetailResponse | null) => {
  if (!snapshot) {
    return null;
  }

  return {
    image: {
      id: snapshot.image.id,
      file_name: snapshot.image.file_name,
      width: snapshot.image.width,
      height: snapshot.image.height,
      upload_time: snapshot.image.upload_time,
      uploader: snapshot.image.uploader.nickname,
    },
    classification: snapshot.classification
      ? {
          status: snapshot.classification.status,
          predicted_class: snapshot.classification.predicted_class,
          confidence: snapshot.classification.confidence,
          model_version: snapshot.classification.model_version,
          error_message: snapshot.classification.error_message,
        }
      : null,
    segmentation: snapshot.segmentation
      ? {
          status: snapshot.segmentation.status,
          grain_count: snapshot.segmentation.grain_count,
          area_ratio: snapshot.segmentation.area_ratio,
          model_version: snapshot.segmentation.model_version,
          error_message: snapshot.segmentation.error_message,
        }
      : null,
  };
};

const isImageAnalysisQuestion = (question: string) => {
  const normalized = question.toLowerCase();
  return IMAGE_ANALYSIS_PATTERNS.some((pattern) => pattern.test(normalized));
};

const looksLikeFollowUp = (question: string) => {
  const normalized = question.replace(/\s+/g, "");
  return ["再详细", "继续", "展开", "为什么", "怎么看", "解释一下"].some(
    (keyword) => normalized.includes(keyword),
  );
};

const shouldUseImageTools = ({
  imageId,
  question,
  history,
}: {
  imageId?: number | null;
  question: string;
  history: AgentMessage[];
}) => {
  if (!imageId) {
    return false;
  }

  if (isImageAnalysisQuestion(question)) {
    return true;
  }

  return (
    looksLikeFollowUp(question) &&
    history.some((item) => Boolean(item.toolCalls?.length || item.snapshot))
  );
};

const buildTemplateReply = (
  question: string,
  snapshot: ImageDetailResponse | null,
  intent: AgentIntent,
) => {
  if (!snapshot) {
    if (isImageAnalysisQuestion(question)) {
      return "当前还没有绑定图片。如果你想分析具体图片，请先上传图片或从图片列表中选择一张图片。";
    }

    return "当前没有绑定图片，我可以先进行普通对话；如果你想做图片识别或分割分析，请先上传或选择图片。";
  }

  const lines: string[] = [];

  if (intent === "overview") {
    lines.push(`已根据当前图片“${snapshot.image.file_name}”完成综合分析。`);
  } else if (intent === "classification") {
    lines.push("已完成当前图片的矿物识别分析。");
  } else {
    lines.push("已完成当前图片的鲕粒分割分析。");
  }

  if (snapshot.classification?.status === "success") {
    lines.push(
      `矿物识别结果为 ${snapshot.classification.predicted_class}，置信度约 ${formatConfidence(snapshot.classification.confidence)}。`,
    );
  } else if (snapshot.classification) {
    lines.push(`矿物识别任务当前状态为 ${snapshot.classification.status}。`);
  } else if (intent !== "segmentation") {
    lines.push("当前还没有可用的矿物识别结果。");
  }

  if (snapshot.segmentation?.status === "success") {
    lines.push(
      `鲕粒分割结果显示共检测到 ${snapshot.segmentation.grain_count ?? 0} 个候选颗粒，面积占比约 ${formatPercent(snapshot.segmentation.area_ratio)}。`,
    );
  } else if (snapshot.segmentation) {
    lines.push(`鲕粒分割任务当前状态为 ${snapshot.segmentation.status}。`);
  } else if (intent !== "classification") {
    lines.push("当前还没有可用的鲕粒分割结果。");
  }

  return lines.join("\n");
};

const getToolPlan = (intent: AgentIntent): AgentToolName[] => {
  if (intent === "classification") {
    return ["get_image_detail", "classify_mineral"];
  }

  if (intent === "segmentation") {
    return ["get_image_detail", "segment_oooids"];
  }

  return ["get_image_detail", "classify_mineral", "segment_oooids"];
};

const streamGeneralChat = async ({
  question,
  history,
  imageId,
  snapshot,
  onPartialReply,
}: {
  question: string;
  history: AgentMessage[];
  imageId?: number | null;
  snapshot?: ImageDetailResponse | null;
  onPartialReply?: (fullText: string) => void;
}) => {
  if (!hasLlmConfig) {
    throw new Error("当前未配置大模型接口，无法进行普通聊天。");
  }

  const messages: ChatCompletionMessage[] = [
    {
      role: "system",
      content: GENERAL_CHAT_PROMPT,
    },
    ...(imageId && snapshot
      ? [
          {
            role: "system" as const,
            content: `当前会话绑定了图片 #${imageId}。若用户提到当前图片，可结合这些信息回答：${JSON.stringify(
              shrinkSnapshot(snapshot),
            )}`,
          },
        ]
      : []),
    ...sanitizeHistory(history).map((item) => ({
      role: item.role,
      content: item.content,
    })),
    {
      role: "user",
      content: question,
    },
  ];

  const reply = await streamChatCompletion({
    messages,
    temperature: 0.5,
    onChunk: (_, fullText) => {
      onPartialReply?.(fullText);
    },
  });

  if (!reply.trim()) {
    throw new Error("模型没有返回有效内容。");
  }

  return reply;
};

const streamImageSummary = async ({
  imageId,
  question,
  snapshot,
  toolCalls,
  onPartialReply,
}: {
  imageId: number;
  question: string;
  snapshot: ImageDetailResponse | null;
  toolCalls: AgentToolCall[];
  onPartialReply?: (fullText: string) => void;
}) => {
  if (!hasLlmConfig) {
    return buildTemplateReply(question, snapshot, inferAgentIntent(question));
  }

  const reply = await streamChatCompletion({
    messages: [
      {
        role: "system",
        content: SUMMARY_PROMPT,
      },
      {
        role: "user",
        content: JSON.stringify(
          {
            image_id: imageId,
            question,
            snapshot: shrinkSnapshot(snapshot),
            tool_calls: toolCalls.map((item) => ({
              name: item.name,
              status: item.status,
              resultSummary: item.resultSummary,
              errorMessage: item.errorMessage,
            })),
          },
          null,
          2,
        ),
      },
    ],
    temperature: 0.3,
    onChunk: (_, fullText) => {
      onPartialReply?.(fullText);
    },
  });

  if (!reply.trim()) {
    throw new Error("模型没有返回总结内容。");
  }

  return reply;
};

export const streamAgentTurn = async ({
  imageId,
  question,
  history,
  onPartialReply,
  onToolCalls,
  onSnapshot,
  onEvent,
}: {
  imageId?: number | null;
  question: string;
  history: AgentMessage[];
  onPartialReply?: (fullText: string) => void;
  onToolCalls?: (toolCalls: AgentToolCall[]) => void;
  onSnapshot?: (snapshot: ImageDetailResponse | null) => void;
  onEvent?: (event: AgentProgressEvent) => void;
}): Promise<AgentTurnResult> => {
  const conversationalHistory = sanitizeHistory(history);

  emitProgress(onEvent, {
    stage: "intent",
    message: "Agent 正在分析意图，判断当前问题是否需要图像工具。",
  });

  const existingSnapshot = await safeGetSnapshot(imageId);

  if (!imageId) {
    if (isImageAnalysisQuestion(question)) {
      emitProgress(onEvent, {
        stage: "mode",
        message: "判定为图像分析请求，但当前会话还没有绑定图片。",
      });

      const reply =
        "当前还没有绑定图片。如果你想分析具体图片，请先上传图片或从图片列表中选择一张图片。";
      onPartialReply?.(reply);

      emitProgress(onEvent, {
        stage: "response",
        message: "已返回提示信息，等待用户上传或选择图片后再继续分析。",
      });

      return {
        reply,
        toolCalls: [],
        snapshot: null,
      };
    }

    if (!hasLlmConfig) {
      emitProgress(onEvent, {
        stage: "mode",
        message: "当前未绑定图片，且未配置大模型接口，普通聊天不可用。",
      });
      emitProgress(onEvent, {
        stage: "response",
        message: "已返回普通聊天不可用提示，等待用户绑定图片或补充大模型配置。",
      });
      onPartialReply?.(GENERAL_CHAT_UNAVAILABLE_REPLY);

      return {
        reply: GENERAL_CHAT_UNAVAILABLE_REPLY,
        toolCalls: [],
        snapshot: null,
      };
    }

    emitProgress(onEvent, {
      stage: "mode",
      message: "当前未绑定图片，进入普通对话模式。",
    });
    emitProgress(onEvent, {
      stage: "response",
      message: "开始流式生成普通对话回复。",
    });

    const reply = await streamGeneralChat({
      question,
      history: conversationalHistory,
      onPartialReply,
    });

    return {
      reply,
      toolCalls: [],
      snapshot: null,
    };
  }

  if (!shouldUseImageTools({ imageId, question, history: conversationalHistory })) {
    onSnapshot?.(existingSnapshot);

    if (!hasLlmConfig) {
      emitProgress(onEvent, {
        stage: "mode",
        message:
          "当前已绑定图片，但本次问题不触发图像工具，且未配置大模型接口，无法继续普通问答。",
      });
      emitProgress(onEvent, {
        stage: "response",
        message: "已返回引导提示，建议直接发起图片分类、分割或综合分析问题。",
      });
      onPartialReply?.(IMAGE_CONTEXT_CHAT_UNAVAILABLE_REPLY);

      return {
        reply: IMAGE_CONTEXT_CHAT_UNAVAILABLE_REPLY,
        toolCalls: [],
        snapshot: existingSnapshot,
      };
    }

    emitProgress(onEvent, {
      stage: "mode",
      message:
        "当前已绑定图片上下文，但这次问题不需要调用图像工具，继续按普通对话处理。",
    });
    emitProgress(onEvent, {
      stage: "response",
      message: "开始流式生成结合上下文的回答。",
    });

    const reply = await streamGeneralChat({
      question,
      history: conversationalHistory,
      imageId,
      snapshot: existingSnapshot,
      onPartialReply,
    });

    return {
      reply,
      toolCalls: [],
      snapshot: existingSnapshot,
    };
  }

  const intent = inferAgentIntent(question);
  const toolPlan = getToolPlan(intent);
  const toolCalls: AgentToolCall[] = [];

  emitProgress(onEvent, {
    stage: "mode",
    message: `已进入图像分析模式，计划调用 ${toolPlan
      .map((toolName) => TOOL_LABELS[toolName])
      .join("、")}。`,
  });

  for (const toolName of toolPlan) {
    emitProgress(onEvent, {
      stage: "tool",
      message: `正在调用工具：${TOOL_LABELS[toolName]}（${toolName}）。`,
    });

    const toolOutput = await executeAgentTool(
      toolName,
      { image_id: imageId },
      { imageId },
    );

    toolCalls.push(toolOutput.trace);
    onToolCalls?.([...toolCalls]);

    emitProgress(onEvent, {
      stage: toolOutput.trace.status === "success" ? "tool" : "error",
      message:
        toolOutput.trace.status === "success"
          ? `${TOOL_LABELS[toolName]}已返回：${toolOutput.trace.resultSummary}`
          : `${TOOL_LABELS[toolName]}调用失败：${
              toolOutput.trace.errorMessage || toolOutput.trace.resultSummary
            }`,
    });
  }

  emitProgress(onEvent, {
    stage: "summary",
    message: "工具调用完成，正在同步最新结构化结果。",
  });

  const snapshot = await safeGetSnapshot(imageId);
  onSnapshot?.(snapshot);

  emitProgress(onEvent, {
    stage: "summary",
    message: hasLlmConfig
      ? "结构化结果已更新，正在整理最终回答。"
      : "未配置大模型总结，正在使用模板生成结果说明。",
  });

  try {
    const reply = await streamImageSummary({
      imageId,
      question,
      snapshot,
      toolCalls,
      onPartialReply,
    });

    return {
      reply,
      toolCalls,
      snapshot,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "模型总结失败。";
    const fallback = buildTemplateReply(question, snapshot, intent);
    const reply = `模型总结失败：${errorMessage}\n\n已基于当前接口结果给出兜底分析：\n${fallback}`;

    emitProgress(onEvent, {
      stage: "error",
      message: `模型总结失败，改为返回兜底说明：${errorMessage}`,
    });
    onPartialReply?.(reply);

    return {
      reply,
      toolCalls,
      snapshot,
    };
  }
};
