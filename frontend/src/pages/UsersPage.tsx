import { EditOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Result,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import { adminUpdateUser, getCurrentUser, listUsers } from "@/api/auth";
import { extractErrorMessage } from "@/api/client";
import type { AdminUpdateUserPayload, UserListItem } from "@/types/user";
import { formatDateTime } from "@/utils/format";

export const UsersPage = () => {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editingUser, setEditingUser] = useState<UserListItem | null>(null);
  const [form] = Form.useForm<AdminUpdateUserPayload>();

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: getCurrentUser,
  });

  const usersQuery = useQuery({
    queryKey: ["users", page, pageSize],
    queryFn: () => listUsers(page, pageSize),
    enabled: meQuery.data?.role === "admin",
  });

  const updateMutation = useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: number;
      payload: AdminUpdateUserPayload;
    }) => adminUpdateUser(userId, payload),
    onSuccess: async (user) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
      ]);
      setEditingUser(null);
      form.resetFields();
      message.success(`用户 ${user.username} 已更新。`);
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  const stats = useMemo(() => {
    const items = usersQuery.data?.items ?? [];

    return {
      total: usersQuery.data?.total ?? 0,
      admins: items.filter((item) => item.role === "admin").length,
      active: items.filter((item) => item.is_active).length,
      disabled: items.filter((item) => !item.is_active).length,
    };
  }, [usersQuery.data]);

  const openEditor = (user: UserListItem) => {
    setEditingUser(user);
    form.setFieldsValue({
      nickname: user.nickname ?? "",
      email: user.email ?? "",
      role: user.role,
      is_active: user.is_active,
      password: "",
    });
  };

  const handleSave = async () => {
    if (!editingUser) {
      return;
    }

    const values = await form.validateFields();
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== undefined && value !== ""),
    ) as AdminUpdateUserPayload;

    updateMutation.mutate({
      userId: editingUser.id,
      payload,
    });
  };

  const columns: ColumnsType<UserListItem> = [
    {
      title: "用户名",
      dataIndex: "username",
      key: "username",
      width: 160,
      render: (value: string, record) => (
        <Space direction="vertical" size={2}>
          <Typography.Text strong>{value}</Typography.Text>
          <Typography.Text type="secondary">ID: {record.id}</Typography.Text>
        </Space>
      ),
    },
    {
      title: "昵称",
      dataIndex: "nickname",
      key: "nickname",
      width: 160,
      render: (value: string | null) => value || "-",
    },
    {
      title: "邮箱",
      dataIndex: "email",
      key: "email",
      width: 220,
      ellipsis: true,
      render: (value: string | null) => value || "-",
    },
    {
      title: "角色",
      dataIndex: "role",
      key: "role",
      width: 110,
      render: (value: string) => (
        <Tag color={value === "admin" ? "gold" : "default"}>
          {value === "admin" ? "管理员" : "普通用户"}
        </Tag>
      ),
    },
    {
      title: "状态",
      dataIndex: "is_active",
      key: "is_active",
      width: 110,
      render: (value: boolean) => (
        <Tag color={value ? "success" : "error"}>{value ? "启用" : "禁用"}</Tag>
      ),
    },
    {
      title: "创建时间",
      dataIndex: "created_at",
      key: "created_at",
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: "更新时间",
      dataIndex: "updated_at",
      key: "updated_at",
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: "操作",
      key: "actions",
      width: 120,
      render: (_, record) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => openEditor(record)}>
          编辑
        </Button>
      ),
    },
  ];

  if (meQuery.isLoading) {
    return <Card className="panel-card" bordered={false} loading />;
  }

  if (meQuery.isError || !meQuery.data) {
    return (
      <Card className="panel-card" bordered={false}>
        <Alert
          type="error"
          showIcon
          message="用户信息加载失败"
          description={
            meQuery.isError ? extractErrorMessage(meQuery.error) : "未获取到当前用户信息。"
          }
        />
      </Card>
    );
  }

  if (meQuery.data.role !== "admin") {
    return (
      <Card className="panel-card" bordered={false}>
        <Result
          status="403"
          title="仅管理员可访问"
          subTitle="当前账号没有用户管理权限，请使用管理员账号登录。"
        />
      </Card>
    );
  }

  if (usersQuery.isError) {
    return (
      <Card className="panel-card" bordered={false}>
        <Alert
          type="error"
          showIcon
          message="用户列表加载失败"
          description={extractErrorMessage(usersQuery.error)}
        />
      </Card>
    );
  }

  return (
    <div className="page-stack users-page">
      <div className="stats-grid">
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="用户总数" value={stats.total} />
        </Card>
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="当前页管理员" value={stats.admins} />
        </Card>
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="当前页启用" value={stats.active} />
        </Card>
        <Card className="panel-card stat-card" bordered={false}>
          <Statistic title="当前页禁用" value={stats.disabled} />
        </Card>
      </div>

      <Card
        className="panel-card"
        bordered={false}
        title="用户管理"
        extra={
          <Typography.Text type="secondary">
            支持管理员查看用户列表，并维护昵称、邮箱、角色、状态与密码。
          </Typography.Text>
        }
      >
        <Table
          rowKey="id"
          loading={usersQuery.isLoading}
          columns={columns}
          dataSource={usersQuery.data?.items ?? []}
          scroll={{ x: 1220 }}
          pagination={{
            current: page,
            pageSize,
            total: usersQuery.data?.total ?? 0,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setPageSize(nextPageSize);
            },
          }}
          locale={{ emptyText: "暂无用户数据" }}
        />
      </Card>

      <Modal
        title={editingUser ? `编辑用户：${editingUser.username}` : "编辑用户"}
        open={Boolean(editingUser)}
        onCancel={() => {
          setEditingUser(null);
          form.resetFields();
        }}
        onOk={() => void handleSave()}
        okText="保存"
        cancelText="取消"
        confirmLoading={updateMutation.isPending}
        destroyOnClose={false}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="昵称" name="nickname">
            <Input placeholder="请输入昵称" />
          </Form.Item>

          <Form.Item label="邮箱" name="email" rules={[{ type: "email", message: "邮箱格式不正确" }]}>
            <Input placeholder="请输入邮箱" />
          </Form.Item>

          <Form.Item label="角色" name="role">
            <Select
              options={[
                { label: "普通用户", value: "user" },
                { label: "管理员", value: "admin" },
              ]}
            />
          </Form.Item>

          <Form.Item label="账号状态" name="is_active" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

          <Form.Item label="重置密码" name="password" rules={[{ min: 6, message: "密码至少 6 位" }]}>
            <Input.Password placeholder="不修改可留空" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
