import {
  DeleteOutlined,
  EyeOutlined,
  ExperimentOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  Image as AntImage,
  Modal,
  Popconfirm,
  Segmented,
  Space,
  Statistic,
  Table,
  Typography,
  Upload,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteImage, listImages, uploadImage } from "@/api/images";
import { extractErrorMessage } from "@/api/client";
import { StatusTag } from "@/components/StatusTag";
import type { ImageListItem } from "@/types/image";
import { resolveAssetUrl } from "@/utils/assets";
import {
  formatConfidence,
  formatDateTime,
  formatFileSize,
  formatPercent,
} from "@/utils/format";

const TABLE_SCROLL_X = 1540;
const TABLE_SCROLL_Y = 520;

const fixedWidthCell = (width: number, className?: string) => ({
  width,
  onHeaderCell: () => ({
    className,
    style: {
      minWidth: width,
      maxWidth: width,
    },
  }),
  onCell: () => ({
    className,
    style: {
      minWidth: width,
      maxWidth: width,
    },
  }),
});

export const ImagesPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [previewImage, setPreviewImage] = useState<ImageListItem | null>(null);
  const [segmentationPreview, setSegmentationPreview] = useState<{
    record: ImageListItem;
    mode: "overlay" | "mask";
  } | null>(null);

  const imagesQuery = useQuery({
    queryKey: ["images", page, pageSize],
    queryFn: () => listImages(page, pageSize),
  });

  const uploadMutation = useMutation({
    mutationFn: uploadImage,
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["images"] });
      message.success("图片上传成功。");
      navigate(`/images/${data.image.id}`);
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteImage,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["images"] });
      message.success("图片已删除。");
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  const stats = useMemo(() => {
    const items = imagesQuery.data?.items ?? [];

    return {
      total: imagesQuery.data?.total ?? 0,
      classified: items.filter((item) => item.classification_status === "success")
        .length,
      segmented: items.filter((item) => item.segmentation_status === "success").length,
      waiting: items.filter(
        (item) =>
          item.classification_status === "pending" ||
          item.classification_status === "running" ||
          item.segmentation_status === "pending" ||
          item.segmentation_status === "running",
      ).length,
    };
  }, [imagesQuery.data]);

  const segmentationPreviewUrl = useMemo(() => {
    if (!segmentationPreview?.record.segmentation) {
      return "";
    }

    return resolveAssetUrl(
      segmentationPreview.mode === "overlay"
        ? segmentationPreview.record.segmentation.overlay_url
        : segmentationPreview.record.segmentation.mask_url,
    );
  }, [segmentationPreview]);

  const openSegmentationPreview = (
    record: ImageListItem,
    mode: "overlay" | "mask" = "overlay",
  ) => {
    if (!record.segmentation || record.segmentation.status !== "success") {
      message.warning("当前图片还没有可预览的分割结果。");
      return;
    }

    setSegmentationPreview({ record, mode });
  };

  const columns: ColumnsType<ImageListItem> = [
    {
      title: "缩略图",
      dataIndex: "thumb_url",
      key: "thumb_url",
      ...fixedWidthCell(132, "images-table__cell images-table__cell--thumb"),
      render: (_, record) => (
        <div className="images-table__thumb">
          <Button
            type="text"
            className="images-table__preview-button"
            onClick={() => setPreviewImage(record)}
          >
            <AntImage
              src={resolveAssetUrl(record.thumb_url)}
              width={88}
              height={60}
              preview={false}
              style={{ objectFit: "cover", borderRadius: 14 }}
            />
          </Button>
        </div>
      ),
    },
    {
      title: "文件信息",
      key: "meta",
      ...fixedWidthCell(260, "images-table__cell images-table__cell--meta"),
      render: (_, record) => (
        <div className="images-table__text-group">
          <Typography.Text
            strong
            className="images-table__primary-text"
            ellipsis={{ tooltip: record.file_name }}
          >
            {record.file_name}
          </Typography.Text>
          <Typography.Text
            type="secondary"
            className="images-table__secondary-text"
            ellipsis={{ tooltip: `${record.width} × ${record.height}` }}
          >
            尺寸：{record.width} × {record.height}
          </Typography.Text>
          <Typography.Text
            type="secondary"
            className="images-table__secondary-text"
            ellipsis={{ tooltip: formatFileSize(record.file_size) }}
          >
            大小：{formatFileSize(record.file_size)}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: "识别结果",
      key: "classification",
      ...fixedWidthCell(220, "images-table__cell"),
      render: (_, record) => {
        const classification = record.classification;

        if (!classification) {
          return <Typography.Text type="secondary">未分析</Typography.Text>;
        }

        return (
          <div className="images-table__result-group">
            <StatusTag status={classification.status} />
            {classification.status === "success" ? (
              <>
                <Typography.Text strong ellipsis={{ tooltip: classification.predicted_class ?? "-" }}>
                  {classification.predicted_class ?? "-"}
                </Typography.Text>
                <Typography.Text type="secondary">
                  置信度：{formatConfidence(classification.confidence)}
                </Typography.Text>
              </>
            ) : (
              <Typography.Text type="secondary" ellipsis={{ tooltip: classification.error_message ?? "处理中" }}>
                {classification.error_message ?? "处理中"}
              </Typography.Text>
            )}
          </div>
        );
      },
    },
    {
      title: "分割结果",
      key: "segmentation",
      ...fixedWidthCell(260, "images-table__cell"),
      render: (_, record) => {
        const segmentation = record.segmentation;

        if (!segmentation) {
          return <Typography.Text type="secondary">未分析</Typography.Text>;
        }

        return (
          <div className="images-table__result-group">
            <StatusTag status={segmentation.status} />
            {segmentation.status === "success" ? (
              <>
                <Typography.Text>
                  颗粒数：{segmentation.grain_count ?? 0}
                </Typography.Text>
                <Typography.Text type="secondary">
                  面积占比：{formatPercent(segmentation.area_ratio)}
                </Typography.Text>
                <Space size={[4, 4]} wrap>
                  <Button size="small" onClick={() => openSegmentationPreview(record, "overlay")}>
                    轮廓图
                  </Button>
                  <Button size="small" onClick={() => openSegmentationPreview(record, "mask")}>
                    掩膜图
                  </Button>
                </Space>
              </>
            ) : (
              <Typography.Text type="secondary" ellipsis={{ tooltip: segmentation.error_message ?? "处理中" }}>
                {segmentation.error_message ?? "处理中"}
              </Typography.Text>
            )}
          </div>
        );
      },
    },
    {
      title: "上传者",
      key: "uploader",
      ...fixedWidthCell(176, "images-table__cell images-table__cell--uploader"),
      render: (_, record) => (
        <div className="images-table__text-group">
          <Typography.Text
            className="images-table__primary-text"
            ellipsis={{ tooltip: record.uploader.nickname }}
          >
            {record.uploader.nickname}
          </Typography.Text>
          <Typography.Text
            type="secondary"
            className="images-table__secondary-text"
            ellipsis={{ tooltip: record.uploader.username }}
          >
            {record.uploader.username}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: "上传时间",
      dataIndex: "upload_time",
      key: "upload_time",
      ...fixedWidthCell(188, "images-table__cell images-table__cell--time"),
      render: (value: string) => (
        <Typography.Text
          className="images-table__single-line"
          ellipsis={{ tooltip: formatDateTime(value) }}
        >
          {formatDateTime(value)}
        </Typography.Text>
      ),
    },
    {
      title: "操作",
      key: "actions",
      ...fixedWidthCell(220, "images-table__cell images-table__cell--actions"),
      render: (_, record) => (
        <div className="images-table__actions">
          <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/images/${record.id}`)}>
            详情
          </Button>
          <Button
            size="small"
            icon={<ExperimentOutlined />}
            onClick={() => navigate(`/agent?imageId=${record.id}`)}
          >
            Agent
          </Button>
          <Popconfirm
            title="确认删除这张图片？"
            onConfirm={() => deleteMutation.mutate(record.id)}
          >
            <Button danger size="small" icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="page-stack images-page">
      <div className="stats-grid images-page__stats">
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="图片总数" value={stats.total} />
        </Card>
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="分类完成" value={stats.classified} />
        </Card>
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="分割完成" value={stats.segmented} />
        </Card>
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="处理中" value={stats.waiting} />
        </Card>
      </div>

      <div className="page-grid page-grid--two images-page__grid">
        <Card
          className="panel-card images-page__table-card"
          bordered={false}
          title="图片列表"
          extra={
            <Typography.Text type="secondary" className="images-page__card-extra">
              点击缩略图查看原图，点击分割结果查看鲕粒轮廓叠加图或掩膜图。
            </Typography.Text>
          }
        >
          <Table
            rowKey="id"
            className="images-table"
            columns={columns}
            loading={imagesQuery.isLoading}
            dataSource={imagesQuery.data?.items ?? []}
            tableLayout="fixed"
            scroll={{ x: TABLE_SCROLL_X, y: TABLE_SCROLL_Y }}
            pagination={{
              current: page,
              pageSize,
              total: imagesQuery.data?.total ?? 0,
              showSizeChanger: true,
              pageSizeOptions: [8, 12, 16, 24],
              showLessItems: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} / 共 ${total} 条`,
              onChange: (nextPage, nextPageSize) => {
                setPage(nextPage);
                setPageSize(nextPageSize);
              },
            }}
            locale={{ emptyText: "暂无图片数据" }}
          />
        </Card>

        <Card
          className="panel-card images-page__upload-card"
          bordered={false}
          title="上传图片"
          extra={
            <Typography.Text type="secondary" className="images-page__card-extra">
              对接 `POST /api/images/upload`
            </Typography.Text>
          }
        >
          <Upload.Dragger
            className="images-page__uploader"
            showUploadList={false}
            multiple={false}
            disabled={uploadMutation.isPending}
            beforeUpload={(file) => {
              void uploadMutation.mutateAsync(file as File);
              return Upload.LIST_IGNORE;
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">点击或拖拽图片到此处上传</p>
            <p className="ant-upload-hint">
              上传成功后会自动跳转到图片详情页，可继续执行分类、分割或进入 Agent。
            </p>
          </Upload.Dragger>
        </Card>
      </div>

      <Modal
        title={previewImage ? `原图预览：${previewImage.file_name}` : "原图预览"}
        open={Boolean(previewImage)}
        onCancel={() => setPreviewImage(null)}
        footer={null}
        width={920}
      >
        {previewImage ? (
          <Space direction="vertical" style={{ width: "100%" }} size="middle">
            <div className="image-preview">
              <AntImage
                src={resolveAssetUrl(previewImage.origin_url)}
                width="100%"
                preview={false}
                style={{ borderRadius: 18 }}
              />
            </div>
            <Typography.Text type="secondary">
              {previewImage.width} × {previewImage.height} · {formatFileSize(previewImage.file_size)}
            </Typography.Text>
          </Space>
        ) : null}
      </Modal>

      <Modal
        title={
          segmentationPreview ? `分割结果预览：${segmentationPreview.record.file_name}` : "分割结果预览"
        }
        open={Boolean(segmentationPreview)}
        onCancel={() => setSegmentationPreview(null)}
        footer={null}
        width={920}
      >
        {segmentationPreview?.record.segmentation ? (
          <Space direction="vertical" style={{ width: "100%" }} size="middle">
            <Space size="middle" wrap>
              <Segmented
                value={segmentationPreview.mode}
                onChange={(value) =>
                  setSegmentationPreview((current) =>
                    current
                      ? {
                          ...current,
                          mode: value as "overlay" | "mask",
                        }
                      : current,
                  )
                }
                options={[
                  { label: "轮廓叠加图", value: "overlay" },
                  { label: "掩膜图", value: "mask" },
                ]}
              />
              <Typography.Text type="secondary">
                颗粒数：{segmentationPreview.record.segmentation.grain_count ?? 0}
              </Typography.Text>
              <Typography.Text type="secondary">
                面积占比：{formatPercent(segmentationPreview.record.segmentation.area_ratio)}
              </Typography.Text>
            </Space>
            <div className="image-preview">
              <AntImage
                src={segmentationPreviewUrl}
                width="100%"
                preview={false}
                style={{ borderRadius: 18 }}
              />
            </div>
          </Space>
        ) : null}
      </Modal>
    </div>
  );
};
