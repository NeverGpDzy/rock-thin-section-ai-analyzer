import { useMutation } from "@tanstack/react-query";
import { Button, Card, Form, Input, Space, Typography, message } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "@/api/auth";
import { extractErrorMessage } from "@/api/client";
import type { RegisterPayload } from "@/types/user";

export const RegisterPage = () => {
  const [form] = Form.useForm<RegisterPayload>();
  const navigate = useNavigate();

  const registerMutation = useMutation({
    mutationFn: registerUser,
    onSuccess: () => {
      message.success("注册成功，请登录。");
      navigate("/login", { replace: true });
    },
    onError: (error) => {
      message.error(extractErrorMessage(error));
    },
  });

  return (
    <div className="auth-layout">
      <Card className="auth-card" bordered={false}>
        <Typography.Title level={2} className="auth-card__title">
          注册账号
        </Typography.Title>
        <Typography.Text type="secondary" className="auth-card__subtitle">
          当前页面对应后端 `POST /api/auth/register` 接口。
        </Typography.Text>

        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => registerMutation.mutate(values)}
        >
          <Form.Item
            label="用户名"
            name="username"
            rules={[{ required: true, message: "请输入用户名" }]}
          >
            <Input placeholder="例如 demo_user" size="large" />
          </Form.Item>

          <Form.Item
            label="昵称"
            name="nickname"
            rules={[{ required: true, message: "请输入昵称" }]}
          >
            <Input placeholder="例如 演示用户" size="large" />
          </Form.Item>

          <Form.Item
            label="邮箱"
            name="email"
            rules={[
              { required: true, message: "请输入邮箱地址" },
              { type: "email", message: "邮箱格式不正确" },
            ]}
          >
            <Input placeholder="请输入邮箱" size="large" />
          </Form.Item>

          <Form.Item
            label="密码"
            name="password"
            rules={[
              { required: true, message: "请输入密码" },
              { min: 6, message: "密码至少 6 位" },
            ]}
          >
            <Input.Password placeholder="请输入密码" size="large" />
          </Form.Item>

          <Space direction="vertical" style={{ width: "100%" }}>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={registerMutation.isPending}
            >
              完成注册
            </Button>
            <Typography.Text type="secondary">
              已有账号？ <Link to="/login">返回登录</Link>
            </Typography.Text>
          </Space>
        </Form>
      </Card>
    </div>
  );
};
