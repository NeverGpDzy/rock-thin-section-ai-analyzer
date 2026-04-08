import {
  ClearOutlined,
  InboxOutlined,
  LoadingOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Empty,
  Image as AntImage,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { streamAgentTurn } from "@/agent/orchestrator";
import { getImageDetail, listImages, uploadImage } from "@/api/images";
import { extractErrorMessage } from "@/api/client";
import { AgentToolList } from "@/components/AgentToolList";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import { StatusTag } from "@/components/StatusTag";
import { hasLlmConfig } from "@/config/env";
import type { AgentMessage } from "@/types/agent";
import { resolveAssetUrl } from "@/utils/assets";
import {
  formatConfidence,
  formatDateTime,
  formatPercent,
} from "@/utils/format";
import {
  clearConversation,
  loadConversation,
  saveConversation,
  type ConversationScope,
} from "@/utils/storage";

const QUICK_PROMPTS = [
  "你能做什么？",
  "帮我解释一下这个系统能分析什么",
  "分析这张图",
  "这是什么矿物？",
  "分割出鲕粒并告诉我数量",
];

export const AgentPage = () => {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const messagesRef = useRef<HTMLDivElement | null>(null);

  const currentImageId = Number(searchParams.get("imageId") ?? 0);
  const hasSelectedImage = Number.isFinite(currentImageId) && currentImageId > 0;
  const isGeneralChatUnavailable = !hasLlmConfig && !hasSelectedImage;
  const conversationScope: ConversationScope = hasSelectedImage
    ? currentImageId
    : "general";

  const imagesQuery = useQuery({
    queryKey: ["agent-images"],
    queryFn: () => listImages(1, 50),
  });

  const detailQuery = useQuery({
    queryKey: ["image-detail", currentImageId],
    queryFn: () => getImageDetail(currentImageId),
    enabled: hasSelectedImage,
  });

  useEffect(() => {
    setMessages(loadConversation(conversationScope));
  }, [conversationScope]);

  useEffect(() => {
    saveConversation(conversationScope, messages);
  }, [conversationScope, messages]);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  const latestSnapshot = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].kind !== "status" && messages[index].snapshot) {
        return messages[index].snapshot;
      }
    }

    return detailQuery.data ?? null;
  }, [detailQuery.data, messages]);

  const setCurrentImageId = (imageId?: number | null) => {
    if (imageId && imageId > 0) {
      setSearchParams({ imageId: String(imageId) });
      return;
    }

    setSearchParams({});
  };

  const updateAssistantMessage = (
    assistantId: string,
    patch: Partial<AgentMessage>,
  ) => {
    setMessages((previous) =>
      previous.map((item) =>
        item.id === assistantId
          ? {
              ...item,
              ...patch,
            }
          : item,
      ),
    );
  };

  const appendStatusMessage = (
    content: string,
    status: AgentMessage["status"] = "done",
  ) => {
    setMessages((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        role: "assistant",
        kind: "status",
        content,
        createdAt: new Date().toISOString(),
        status,
      },
    ]);
  };

  const handleUpload = async (file: File) => {
    try {
      setIsUploading(true);
      const response = await uploadImage(file);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["images"] }),
        queryClient.invalidateQueries({ queryKey: ["agent-images"] }),
      ]);
      setCurrentImageId(response.image.id);
      message.success("图片上传成功，已切换到该图片上下文。");
    } catch (error) {
      message.error(extractErrorMessage(error));
    } finally {
      setIsUploading(false);
    }
  };

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();

    if (!trimmed || isSending) {
      return;
    }

    const previousMessages = [...messages];
    const userMessage: AgentMessage = {
      id: crypto.randomUUID(),
      role: "user",
      kind: "message",
      content: trimmed,
      createdAt: new Date().toISOString(),
      status: "done",
    };
    const assistantId = crypto.randomUUID();
    let latestToolCalls: AgentMessage["toolCalls"] = [];
    let latestRunSnapshot = latestSnapshot;

    const upsertAssistantMessage = (patch: Partial<AgentMessage>) => {
      setMessages((previous) => {
        const exists = previous.some((item) => item.id === assistantId);

        if (!exists) {
          return [
            ...previous,
            {
              id: assistantId,
              role: "assistant",
              kind: "message",
              content:
                patch.content ||
                (hasSelectedImage
                  ? "正在分析当前图片并生成回复..."
                  : "正在生成回复..."),
              createdAt: new Date().toISOString(),
              status: "streaming",
              toolCalls: latestToolCalls ?? [],
              snapshot: latestRunSnapshot,
              ...patch,
            },
          ];
        }

        return previous.map((item) =>
          item.id === assistantId
            ? {
                ...item,
                ...patch,
              }
            : item,
        );
      });
    };

    setMessages([...previousMessages, userMessage]);
    setDraft("");
    setIsSending(true);

    try {
      const result = await streamAgentTurn({
        imageId: hasSelectedImage ? currentImageId : null,
        question: trimmed,
        history: previousMessages,
        onEvent: (event) => {
          appendStatusMessage(
            event.message,
            event.stage === "error" ? "error" : "done",
          );
        },
        onPartialReply: (fullText) => {
          upsertAssistantMessage({
            content: fullText || "正在生成回复...",
            status: "streaming",
          });
        },
        onToolCalls: (toolCalls) => {
          latestToolCalls = toolCalls;
          updateAssistantMessage(assistantId, {
            toolCalls,
          });
        },
        onSnapshot: (snapshot) => {
          latestRunSnapshot = snapshot;
          updateAssistantMessage(assistantId, {
            snapshot,
          });
        },
      });

      latestToolCalls = result.toolCalls;
      latestRunSnapshot = result.snapshot;

      upsertAssistantMessage({
        content: result.reply,
        status: "done",
        toolCalls: result.toolCalls,
        snapshot: result.snapshot,
      });

      if (hasSelectedImage) {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["image-detail", currentImageId],
          }),
          queryClient.invalidateQueries({ queryKey: ["images"] }),
        ]);
      }
    } catch (error) {
      const errorMessage = extractErrorMessage(error);
      appendStatusMessage(`Agent 执行失败：${errorMessage}`, "error");
      upsertAssistantMessage({
        content: `请求失败：${errorMessage}`,
        status: "error",
        toolCalls: latestToolCalls,
        snapshot: latestRunSnapshot,
      });
    } finally {
      setIsSending(false);
    }
  };

  const clearCurrentConversation = () => {
    clearConversation(conversationScope);
    setMessages([]);
    message.success(
      hasSelectedImage ? "当前图片会话已清空。" : "普通聊天会话已清空。",
    );
  };

  return (
    <div className="page-stack">
      <Alert
        type={hasLlmConfig || hasSelectedImage ? "success" : "warning"}
        showIcon
        message={
          hasLlmConfig
            ? "已配置真实大模型接口。现在支持普通聊天、流式输出，以及绑定图片后的分类/分割分析。"
            : hasSelectedImage
              ? "当前未配置大模型接口，但已绑定图片，仍可使用真实后端分类、分割和图像分析工具。"
              : "当前未配置大模型接口，普通聊天暂不可用。"
        }
        description={
          hasLlmConfig
            ? "普通聊天会直连大模型；绑定图片后，Agent 还会按需调用后端图片详情、分类和分割接口。"
            : hasSelectedImage
              ? "当前会话会优先走图片工具链，并在没有大模型时用前端模板总结结果。"
              : "请先上传或选择图片再进行图像分析，或者补充 VITE_LLM_BASE_URL、VITE_LLM_API_KEY、VITE_LLM_MODEL 后再开启普通聊天。"
        }
      />

      <div className="agent-grid">
        <div className="agent-left">
          <Card
            className="panel-card"
            bordered={false}
            title="图片上下文（可选）"
            extra={
              <Select
                allowClear
                placeholder="不选图片时走普通聊天"
                style={{ width: 280 }}
                value={hasSelectedImage ? currentImageId : undefined}
                onChange={(value) => setCurrentImageId(value ? Number(value) : null)}
                options={(imagesQuery.data?.items ?? []).map((item) => ({
                  value: item.id,
                  label: `#${item.id} ${item.file_name}`,
                }))}
              />
            }
          >
            <Space direction="vertical" style={{ width: "100%" }} size="large">
              <Upload.Dragger
                showUploadList={false}
                multiple={false}
                disabled={isUploading}
                beforeUpload={(file) => {
                  void handleUpload(file as File);
                  return Upload.LIST_IGNORE;
                }}
              >
                <p className="ant-upload-drag-icon">
                  <InboxOutlined />
                </p>
                <p className="ant-upload-text">可直接上传图片进入图像分析对话</p>
                <p className="ant-upload-hint">
                  不上传也能先普通聊天；上传或选择图片后，会自动启用分类和分割工具。
                </p>
              </Upload.Dragger>

              {latestSnapshot ? (
                <Space direction="vertical" style={{ width: "100%" }} size="middle">
                  <div className="image-preview">
                    <AntImage
                      src={resolveAssetUrl(latestSnapshot.image.origin_url)}
                      width="100%"
                      style={{ borderRadius: 18 }}
                    />
                  </div>
                  <Typography.Text strong>
                    当前图片：{latestSnapshot.image.file_name}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    上传时间：{formatDateTime(latestSnapshot.image.upload_time)}
                  </Typography.Text>
                </Space>
              ) : (
                <Empty
                  description="当前未绑定图片，Agent 将以普通聊天模式运行。"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                />
              )}
            </Space>
          </Card>

          <Card
            className="panel-card"
            bordered={false}
            title="结构化结果"
            extra={
              <Button icon={<ClearOutlined />} onClick={clearCurrentConversation}>
                清空当前会话
              </Button>
            }
          >
            {latestSnapshot ? (
              <div className="assistant-preview-grid">
                <Card
                  size="small"
                  title="矿物分类"
                  extra={<StatusTag status={latestSnapshot.classification?.status} />}
                >
                  {latestSnapshot.classification?.status === "success" ? (
                    <Space direction="vertical" size={4}>
                      <Typography.Text strong>
                        {latestSnapshot.classification.predicted_class}
                      </Typography.Text>
                      <Typography.Text type="secondary">
                        置信度：
                        {formatConfidence(latestSnapshot.classification.confidence)}
                      </Typography.Text>
                    </Space>
                  ) : (
                    <Typography.Text type="secondary">暂无可用结果</Typography.Text>
                  )}
                </Card>

                <Card
                  size="small"
                  title="鲕粒分割"
                  extra={<StatusTag status={latestSnapshot.segmentation?.status} />}
                >
                  {latestSnapshot.segmentation?.status === "success" ? (
                    <Space direction="vertical" size={4}>
                      <Typography.Text strong>
                        {latestSnapshot.segmentation.grain_count ?? 0} 个候选颗粒
                      </Typography.Text>
                      <Typography.Text type="secondary">
                        面积占比：
                        {formatPercent(latestSnapshot.segmentation.area_ratio)}
                      </Typography.Text>
                    </Space>
                  ) : (
                    <Typography.Text type="secondary">暂无可用结果</Typography.Text>
                  )}
                </Card>
              </div>
            ) : (
              <Empty
                description="只有绑定图片后，这里才会显示分类和分割结果。"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </Card>
        </div>

        <Card
          className="panel-card agent-chat"
          bordered={false}
          title="分析对话"
          extra={
            <Typography.Text type="secondary">
              {hasSelectedImage
                ? `当前已绑定图片 #${currentImageId}`
                : "当前为普通聊天模式"}
            </Typography.Text>
          }
        >
          <div className="agent-suggestions">
            {QUICK_PROMPTS.map((prompt) => (
              <Button
                key={prompt}
                disabled={isSending || isGeneralChatUnavailable}
                onClick={() => void sendQuestion(prompt)}
              >
                {prompt}
              </Button>
            ))}
          </div>

          <div className="agent-chat__messages" ref={messagesRef}>
            {messages.length ? (
              messages.map((item) => (
                <div
                  key={item.id}
                  className={`agent-chat__message agent-chat__message--${item.role} ${
                    item.kind === "status"
                      ? "agent-chat__message--status"
                      : ""
                  } ${
                    item.status === "error"
                      ? "agent-chat__message--error"
                      : item.kind !== "status" && item.status === "streaming"
                        ? "agent-chat__message--streaming"
                        : ""
                  }`}
                >
                  {item.role === "assistant" ? (
                    <Space size="small" style={{ marginBottom: 8 }}>
                      {item.kind === "status" ? (
                        <Tag color={item.status === "error" ? "error" : "processing"}>
                          {item.status === "error" ? "Agent 异常" : "Agent 步骤"}
                        </Tag>
                      ) : item.status === "streaming" ? (
                        <>
                          <LoadingOutlined />
                          <Tag color="processing">流式生成中</Tag>
                        </>
                      ) : item.status === "error" ? (
                        <Tag color="error">错误</Tag>
                      ) : (
                        <Tag color="success">完成</Tag>
                      )}
                    </Space>
                  ) : null}

                  {item.role === "assistant" && item.kind !== "status" ? (
                    <MarkdownMessage content={item.content} />
                  ) : (
                    <Typography.Text
                      style={{
                        color:
                          item.role === "user"
                            ? "inherit"
                            : item.kind === "status"
                              ? "rgba(22, 51, 50, 0.78)"
                              : undefined,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {item.content}
                    </Typography.Text>
                  )}

                  {item.role === "assistant" &&
                  item.kind !== "status" &&
                  item.toolCalls?.length ? (
                    <AgentToolList toolCalls={item.toolCalls} />
                  ) : null}
                </div>
              ))
            ) : (
              <Empty
                description="你可以先直接聊天；如果要做图片分析，再上传或选择图片即可。"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </div>

          <Input.TextArea
            value={draft}
            disabled={isSending || isGeneralChatUnavailable}
            onChange={(event) => setDraft(event.target.value)}
            rows={4}
            placeholder={
              isGeneralChatUnavailable
                ? "当前未配置大模型接口。请先上传或选择图片后再进行图像分析。"
                : hasSelectedImage
                ? "请输入你的问题，例如：分析这张图"
                : "可先直接聊天，例如：你能做什么？"
            }
            onPressEnter={(event) => {
              if (!event.shiftKey) {
                event.preventDefault();
                void sendQuestion(draft);
              }
            }}
          />

          <Space style={{ justifyContent: "space-between", width: "100%" }}>
            <Typography.Text type="secondary">
              回车发送，Shift + Enter 换行
            </Typography.Text>
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={isSending}
              disabled={isGeneralChatUnavailable}
              onClick={() => void sendQuestion(draft)}
            >
              发送
            </Button>
          </Space>
        </Card>
      </div>
    </div>
  );
};
