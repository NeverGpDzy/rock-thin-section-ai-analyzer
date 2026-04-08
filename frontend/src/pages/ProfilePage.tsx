import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  Space,
  Typography,
  message,
} from "antd";
import { useEffect } from "react";
import { getCurrentUser, updateCurrentUser } from "@/api/auth";
import { extractErrorMessage } from "@/api/client";
import type { UpdateProfilePayload } from "@/types/user";

export const ProfilePage = () => {
  const [form] = Form.useForm<UpdateProfilePayload>();
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: getCurrentUser,
  });

  const updateMutation = useMutation({
    mutationFn: updateCurrentUser,
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      form.setFieldValue("password", "");
      message.success(`资料已更新，当前昵称：${user.nickname}`);
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  useEffect(() => {
    if (meQuery.data) {
      form.setFieldsValue({
        nickname: meQuery.data.nickname,
        email: meQuery.data.email,
        password: "",
      });
    }
  }, [form, meQuery.data]);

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
            meQuery.isError ? extractErrorMessage(meQuery.error) : "未获取到用户资料。"
          }
        />
      </Card>
    );
  }

  return (
    <div className="page-stack">
      <Card
        className="panel-card"
        bordered={false}
        title="账号信息"
        extra={<Typography.Text type="secondary">GET /api/users/me</Typography.Text>}
      >
        <Descriptions column={2}>
          <Descriptions.Item label="用户名">{meQuery.data.username}</Descriptions.Item>
          <Descriptions.Item label="角色">{meQuery.data.role}</Descriptions.Item>
          <Descriptions.Item label="昵称">{meQuery.data.nickname}</Descriptions.Item>
          <Descriptions.Item label="邮箱">{meQuery.data.email}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card
        className="panel-card"
        bordered={false}
        title="修改资料"
        extra={<Typography.Text type="secondary">PUT /api/users/me</Typography.Text>}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => {
            const payload = Object.fromEntries(
              Object.entries(values).filter(([, value]) => Boolean(value)),
            ) as UpdateProfilePayload;
            updateMutation.mutate(payload);
          }}
        >
          <Form.Item
            label="昵称"
            name="nickname"
            rules={[{ required: true, message: "请输入昵称" }]}
          >
            <Input size="large" />
          </Form.Item>

          <Form.Item
            label="邮箱"
            name="email"
            rules={[
              { required: true, message: "请输入邮箱" },
              { type: "email", message: "邮箱格式不正确" },
            ]}
          >
            <Input size="large" />
          </Form.Item>

          <Form.Item
            label="新密码"
            name="password"
            rules={[{ min: 6, message: "密码至少 6 位" }]}
          >
            <Input.Password size="large" placeholder="不修改可留空" />
          </Form.Item>

          <Space>
            <Button
              type="primary"
              htmlType="submit"
              loading={updateMutation.isPending}
            >
              保存修改
            </Button>
            <Button onClick={() => form.resetFields()}>重置</Button>
          </Space>
        </Form>
      </Card>
    </div>
  );
};
