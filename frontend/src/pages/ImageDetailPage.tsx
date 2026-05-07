import {
  ArrowLeftOutlined,
  ExperimentOutlined,
  PartitionOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Image as AntImage,
  Segmented,
  Space,
  Typography,
  message,
} from "antd";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ensureClassification,
  ensureSegmentation,
  getImageDetail,
} from "@/api/images";
import { extractErrorMessage } from "@/api/client";
import { StatusTag } from "@/components/StatusTag";
import { resolveAssetUrl } from "@/utils/assets";
import {
  formatConfidence,
  formatDateTime,
  formatFileSize,
  formatPercent,
} from "@/utils/format";

export const ImageDetailPage = () => {
  const params = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const imageId = Number(params.id);
  const [previewMode, setPreviewMode] = useState<"overlay" | "mask">("overlay");

  const detailQuery = useQuery({
    queryKey: ["image-detail", imageId],
    queryFn: () => getImageDetail(imageId),
    enabled: Number.isFinite(imageId) && imageId > 0,
  });

  const refreshQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["image-detail", imageId] }),
      queryClient.invalidateQueries({ queryKey: ["images"] }),
    ]);
  };

  const classificationMutation = useMutation({
    mutationFn: () => ensureClassification(imageId),
    onSuccess: async (result) => {
      await refreshQueries();
      if (result.status === "success") {
        message.success("分类任务已完成。");
        return;
      }
      message.error(result.error_message || "分类任务执行失败。");
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  const segmentationMutation = useMutation({
    mutationFn: () => ensureSegmentation(imageId),
    onSuccess: async (result) => {
      await refreshQueries();
      if (result.status === "success") {
        message.success("分割任务已完成。");
        return;
      }
      message.error(result.error_message || "分割任务执行失败。");
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  const activePreviewUrl = useMemo(() => {
    const segmentation = detailQuery.data?.segmentation;

    if (!segmentation) {
      return "";
    }

    return resolveAssetUrl(
      previewMode === "overlay" ? segmentation.overlay_url : segmentation.mask_url,
    );
  }, [detailQuery.data?.segmentation, previewMode]);

  if (!Number.isFinite(imageId) || imageId <= 0) {
    return (
      <Card className="panel-card" bordered={false}>
        <Empty description="无效的图片编号" />
      </Card>
    );
  }

  if (detailQuery.isLoading) {
    return <Card className="panel-card" bordered={false} loading />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <Card className="panel-card" bordered={false}>
        <Alert
          type="error"
          showIcon
          message="图片详情加载失败"
          description={
            detailQuery.isError ? extractErrorMessage(detailQuery.error) : "未获取到图片详情。"
          }
        />
      </Card>
    );
  }

  const { image, classification, segmentation } = detailQuery.data;

  return (
    <div className="page-stack">
      <Card className="panel-card" bordered={false}>
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/images")}>
            返回图片列表
          </Button>
          <Button
            type="primary"
            icon={<SearchOutlined />}
            loading={classificationMutation.isPending}
            onClick={() => classificationMutation.mutate()}
          >
            执行矿物分类
          </Button>
          <Button
            icon={<PartitionOutlined />}
            loading={segmentationMutation.isPending}
            onClick={() => segmentationMutation.mutate()}
          >
            执行鲕粒分割
          </Button>
          <Button
            icon={<ExperimentOutlined />}
            onClick={() => navigate(`/agent?imageId=${image.id}`)}
          >
            进入 Agent 分析
          </Button>
        </Space>
      </Card>

      <div className="detail-grid">
        <Card
          className="panel-card"
          bordered={false}
          title="原图预览"
          extra={<Typography.Text type="secondary">image_id: {image.id}</Typography.Text>}
        >
          <div className="image-preview" style={{ marginBottom: 20 }}>
            <AntImage
              src={resolveAssetUrl(image.origin_url)}
              width="100%"
              style={{ borderRadius: 18 }}
            />
          </div>

          <Descriptions column={2} size="middle">
            <Descriptions.Item label="文件名">{image.file_name}</Descriptions.Item>
            <Descriptions.Item label="上传时间">
              {formatDateTime(image.upload_time)}
            </Descriptions.Item>
            <Descriptions.Item label="图片尺寸">
              {image.width} × {image.height}
            </Descriptions.Item>
            <Descriptions.Item label="文件大小">
              {formatFileSize(image.file_size)}
            </Descriptions.Item>
            <Descriptions.Item label="上传用户">
              {image.uploader.nickname}
            </Descriptions.Item>
            <Descriptions.Item label="用户名">
              {image.uploader.username}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        <div className="detail-side">
          <Card
            className="panel-card"
            bordered={false}
            title="矿物分类结果"
            extra={<StatusTag status={classification?.status} />}
          >
            {!classification ? (
              <Empty description="尚未执行矿物分类" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : classification.status === "success" ? (
              <Space direction="vertical">
                <Typography.Text>
                  识别结果：<Typography.Text strong>{classification.predicted_class}</Typography.Text>
                </Typography.Text>
                <Typography.Text>
                  置信度：{formatConfidence(classification.confidence)}
                </Typography.Text>
                <Typography.Text type="secondary">
                  模型版本：{classification.model_version}
                </Typography.Text>
              </Space>
            ) : (
              <Alert
                type={classification.status === "failed" ? "error" : "info"}
                showIcon
                message={`分类状态：${classification.status}`}
                description={classification.error_message || "任务仍在执行或等待中。"}
              />
            )}
          </Card>

          <Card
            className="panel-card"
            bordered={false}
            title="鲕粒分割结果"
            extra={<StatusTag status={segmentation?.status} />}
          >
            {!segmentation ? (
              <Empty description="尚未执行鲕粒分割" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : segmentation.status === "success" ? (
              <Space direction="vertical">
                <Typography.Text>
                  颗粒数量：<Typography.Text strong>{segmentation.grain_count}</Typography.Text>
                </Typography.Text>
                <Typography.Text>
                  面积占比：{formatPercent(segmentation.area_ratio)}
                </Typography.Text>
                <Typography.Text type="secondary">
                  模型版本：{segmentation.model_version}
                </Typography.Text>
              </Space>
            ) : (
              <Alert
                type={segmentation.status === "failed" ? "error" : "info"}
                showIcon
                message={`分割状态：${segmentation.status}`}
                description={segmentation.error_message || "任务仍在执行或等待中。"}
              />
            )}
          </Card>

          <Card
            className="panel-card"
            bordered={false}
            title="分割结果预览"
            extra={
              segmentation?.status === "success" ? (
                <Segmented
                  value={previewMode}
                  onChange={(value) => setPreviewMode(value as "overlay" | "mask")}
                  options={[
                    { label: "叠加图", value: "overlay" },
                    { label: "掩码图", value: "mask" },
                  ]}
                />
              ) : null
            }
          >
            {segmentation?.status === "success" ? (
              <div className="image-preview">
                <AntImage
                  src={activePreviewUrl}
                  width="100%"
                  style={{ borderRadius: 18 }}
                />
              </div>
            ) : (
              <Empty
                description="执行分割后，可在此查看叠加图与掩码图。"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
