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
  Popconfirm,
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
import { formatDateTime, formatFileSize } from "@/utils/format";

const TABLE_SCROLL_X = 1320;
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
      segmented: items.filter((item) => item.segmentation_status === "success")
        .length,
      waiting: items.filter(
        (item) =>
          item.classification_status === "pending" ||
          item.classification_status === "running" ||
          item.segmentation_status === "pending" ||
          item.segmentation_status === "running",
      ).length,
    };
  }, [imagesQuery.data]);

  const columns: ColumnsType<ImageListItem> = [
    {
      title: "缩略图",
      dataIndex: "thumb_url",
      key: "thumb_url",
      ...fixedWidthCell(124, "images-table__cell images-table__cell--thumb"),
      render: (_, record) => (
        <div className="images-table__thumb">
          <AntImage
            src={resolveAssetUrl(record.thumb_url)}
            width={84}
            height={60}
            preview={false}
            style={{ objectFit: "cover", borderRadius: 14 }}
          />
        </div>
      ),
    },
    {
      title: "文件信息",
      key: "meta",
      ...fixedWidthCell(272, "images-table__cell images-table__cell--meta"),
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
            {record.width} × {record.height}
          </Typography.Text>
          <Typography.Text
            type="secondary"
            className="images-table__secondary-text"
            ellipsis={{ tooltip: formatFileSize(record.file_size) }}
          >
            {formatFileSize(record.file_size)}
          </Typography.Text>
        </div>
      ),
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
      title: "分类状态",
      dataIndex: "classification_status",
      key: "classification_status",
      ...fixedWidthCell(
        140,
        "images-table__cell images-table__cell--status images-table__cell--center",
      ),
      render: (status) => (
        <div className="images-table__status-cell">
          <StatusTag status={status} />
        </div>
      ),
    },
    {
      title: "分割状态",
      dataIndex: "segmentation_status",
      key: "segmentation_status",
      ...fixedWidthCell(
        140,
        "images-table__cell images-table__cell--status images-table__cell--center",
      ),
      render: (status) => (
        <div className="images-table__status-cell">
          <StatusTag status={status} />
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
      ...fixedWidthCell(280, "images-table__cell images-table__cell--actions"),
      render: (_, record) => (
        <div className="images-table__actions">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/images/${record.id}`)}
          >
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
              点击详情可查看原图、分类结果与分割结果。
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
    </div>
  );
};
