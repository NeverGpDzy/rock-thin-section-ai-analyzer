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
import { formatDateTime, formatFileSize } from "@/utils/format";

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
      width: 110,
      render: (_, record) => (
        <AntImage
          src={resolveAssetUrl(record.thumb_url)}
          width={78}
          height={58}
          style={{ objectFit: "cover", borderRadius: 12 }}
        />
      ),
    },
    {
      title: "文件信息",
      key: "meta",
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <Typography.Text strong>{record.file_name}</Typography.Text>
          <Typography.Text type="secondary">
            {record.width} × {record.height}
          </Typography.Text>
          <Typography.Text type="secondary">
            {formatFileSize(record.file_size)}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: "上传者",
      key: "uploader",
      render: (_, record) => (
        <Space direction="vertical" size={2}>
          <Typography.Text>{record.uploader.nickname}</Typography.Text>
          <Typography.Text type="secondary">
            {record.uploader.username}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: "分类状态",
      dataIndex: "classification_status",
      render: (status) => <StatusTag status={status} />,
    },
    {
      title: "分割状态",
      dataIndex: "segmentation_status",
      render: (status) => <StatusTag status={status} />,
    },
    {
      title: "上传时间",
      dataIndex: "upload_time",
      render: (value: string) => formatDateTime(value),
    },
    {
      title: "操作",
      key: "actions",
      width: 220,
      render: (_, record) => (
        <Space wrap>
          <Button
            icon={<EyeOutlined />}
            onClick={() => navigate(`/images/${record.id}`)}
          >
            详情
          </Button>
          <Button
            icon={<ExperimentOutlined />}
            onClick={() => navigate(`/agent?imageId=${record.id}`)}
          >
            Agent
          </Button>
          <Popconfirm
            title="确认删除这张图片？"
            onConfirm={() => deleteMutation.mutate(record.id)}
          >
            <Button danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="page-stack">
      <div className="stats-grid">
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

      <div className="page-grid page-grid--two">
        <Card
          className="panel-card"
          bordered={false}
          title="图片列表"
          extra={
            <Typography.Text type="secondary">
              点击详情可查看原图、分类结果与分割结果。
            </Typography.Text>
          }
        >
          <Table
            rowKey="id"
            columns={columns}
            loading={imagesQuery.isLoading}
            dataSource={imagesQuery.data?.items ?? []}
            pagination={{
              current: page,
              pageSize,
              total: imagesQuery.data?.total ?? 0,
              showSizeChanger: true,
              onChange: (nextPage, nextPageSize) => {
                setPage(nextPage);
                setPageSize(nextPageSize);
              },
            }}
          />
        </Card>

        <Card
          className="panel-card"
          bordered={false}
          title="上传图片"
          extra={
            <Typography.Text type="secondary">
              对接 `POST /api/images/upload`
            </Typography.Text>
          }
        >
          <Upload.Dragger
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
