import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Form, Input, Space, Typography, message } from "antd";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginUser } from "@/api/auth";
import { extractErrorMessage } from "@/api/client";
import { env } from "@/config/env";
import { useAuthStore } from "@/store/authStore";
import type { LoginPayload } from "@/types/user";

export const LoginPage = () => {
  const [form] = Form.useForm<LoginPayload>();
  const setToken = useAuthStore((state) => state.setToken);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const redirectPath =
    (
      location.state as
        | {
            from?: {
              pathname?: string;
            };
          }
        | undefined
    )?.from?.pathname ?? "/images";

  const loginMutation = useMutation({
    mutationFn: loginUser,
    onSuccess: async (data) => {
      setToken(data.access_token);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      message.success("登录成功。");
      navigate(redirectPath, { replace: true });
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  return (
    <div className="auth-layout">
      <Card className="auth-card" bordered={false}>
        <Typography.Title level={2} className="auth-card__title">
          登录系统
        </Typography.Title>
        <Typography.Text type="secondary" className="auth-card__subtitle">
          使用后端接口完成用户认证，进入图片分析与 Agent 页面。
        </Typography.Text>

        {env.useMock ? (
          <Alert
            type="info"
            showIcon
            message="当前为 Mock 演示模式"
            description="演示账号：demo_user / demo_pass_123"
            style={{ marginBottom: 20 }}
          />
        ) : null}

        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => loginMutation.mutate(values)}
          initialValues={{
            username: env.useMock ? "demo_user" : "",
            password: env.useMock ? "demo_pass_123" : "",
          }}
        >
          <Form.Item
            label="用户名"
            name="username"
            rules={[{ required: true, message: "请输入用户名" }]}
          >
            <Input placeholder="请输入用户名" size="large" />
          </Form.Item>

          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: "请输入密码" }]}
          >
            <Input.Password placeholder="请输入密码" size="large" />
          </Form.Item>

          <Space direction="vertical" style={{ width: "100%" }}>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loginMutation.isPending}
            >
              进入系统
            </Button>
            <Typography.Text type="secondary">
              还没有账号？ <Link to="/register">去注册</Link>
            </Typography.Text>
          </Space>
        </Form>
      </Card>
    </div>
  );
};
