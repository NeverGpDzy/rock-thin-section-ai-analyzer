import {
  ExperimentOutlined,
  LogoutOutlined,
  PictureOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Button, Layout, Menu, Space, Spin, Typography, message } from "antd";
import { useEffect, useMemo } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { getCurrentUser } from "@/api/auth";
import { extractErrorMessage } from "@/api/client";
import { useAuthStore } from "@/store/authStore";

const { Header, Content, Sider } = Layout;

export const AppShell = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const token = useAuthStore((state) => state.token);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: getCurrentUser,
    enabled: Boolean(token),
    retry: false,
  });

  const selectedKey = useMemo(() => {
    if (location.pathname.startsWith("/agent")) {
      return "/agent";
    }

    if (location.pathname.startsWith("/users")) {
      return "/users";
    }

    if (location.pathname.startsWith("/profile")) {
      return "/profile";
    }

    return "/images";
  }, [location.pathname]);

  const pageTitle = useMemo(() => {
    if (selectedKey === "/agent") {
      return "Agent 分析助手";
    }

    if (selectedKey === "/users") {
      return "用户管理";
    }

    if (selectedKey === "/profile") {
      return "个人信息维护";
    }

    return "图片分析工作台";
  }, [selectedKey]);

  const menuItems = useMemo(() => {
    const items = [
      {
        key: "/images",
        icon: <PictureOutlined />,
        label: <Link to="/images">图片管理</Link>,
      },
      {
        key: "/agent",
        icon: <ExperimentOutlined />,
        label: <Link to="/agent">Agent 分析</Link>,
      },
    ];

    if (meQuery.data?.role === "admin") {
      items.push({
        key: "/users",
        icon: <TeamOutlined />,
        label: <Link to="/users">用户管理</Link>,
      });
    }

    items.push({
      key: "/profile",
      icon: <UserOutlined />,
      label: <Link to="/profile">个人中心</Link>,
    });

    return items;
  }, [meQuery.data?.role]);

  const handleLogout = () => {
    logout();
    message.success("已退出登录。");
    navigate("/login", { replace: true });
  };

  useEffect(() => {
    if (meQuery.isError) {
      logout();
      message.error(extractErrorMessage(meQuery.error));
      navigate("/login", { replace: true });
    }
  }, [logout, meQuery.error, meQuery.isError, navigate]);

  if (meQuery.isError) {
    return <Spin fullscreen />;
  }

  return (
    <Layout className="app-shell">
      <Sider
        breakpoint="lg"
        collapsedWidth="72"
        theme="light"
        width={256}
        className="app-shell__sider"
      >
        <div className="app-shell__brand">
          <div className="app-shell__brand-mark">岩</div>
          <div>
            <Typography.Title level={4} className="app-shell__brand-title">
              岩石薄片智能分析
            </Typography.Title>
            <Typography.Text type="secondary">课程项目演示平台</Typography.Text>
          </div>
        </div>

        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          className="app-shell__menu"
          items={menuItems}
        />
      </Sider>

      <Layout>
        <Header className="app-shell__header">
          <div className="app-shell__header-inner">
            <div>
              <Typography.Text className="app-shell__header-subtitle">
                智慧油气田开发课程项目
              </Typography.Text>
              <Typography.Title level={3} className="app-shell__header-title">
                {pageTitle}
              </Typography.Title>
            </div>

            <Space size="middle" className="app-shell__header-actions">
              {meQuery.isLoading ? (
                <Spin size="small" />
              ) : (
                <>
                  <Avatar icon={<UserOutlined />} />
                  <div className="app-shell__user">
                    <Typography.Text strong>
                      {meQuery.data?.nickname ?? meQuery.data?.username}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {meQuery.data?.role ?? "user"}
                    </Typography.Text>
                  </div>
                </>
              )}
              <Button icon={<LogoutOutlined />} onClick={handleLogout}>
                退出
              </Button>
            </Space>
          </div>
        </Header>

        <Content className="app-shell__content">
          <div className="app-shell__content-inner">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
};
