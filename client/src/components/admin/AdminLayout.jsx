import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Layout, Menu, theme } from 'antd';
import {
  DashboardOutlined,
  SkinOutlined,
  BarChartOutlined,
  ExperimentOutlined,
  SettingOutlined,
  UserOutlined
} from '@ant-design/icons';

const { Header, Sider, Content } = Layout;

const AdminLayout = () => {
  const {
    token: { colorBgContainer },
  } = theme.useToken();

  const menuItems = [
    {
      key: 'dashboard',
      icon: <DashboardOutlined />,
      label: <NavLink to="/admin">Dashboard</NavLink>,
    },
    {
      key: 'variants',
      icon: <SkinOutlined />,
      label: <NavLink to="/admin/variants">UI Variants</NavLink>,
    },
    {
      key: 'analytics',
      icon: <BarChartOutlined />,
      label: <NavLink to="/admin/analytics">Analytics</NavLink>,
    },
    {
      key: 'experiments',
      icon: <ExperimentOutlined />,
      label: <NavLink to="/admin/experiments">A/B Testing</NavLink>,
    },
    {
      key: 'users',
      icon: <UserOutlined />,
      label: <NavLink to="/admin/users">Users</NavLink>,
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: <NavLink to="/admin/settings">Settings</NavLink>,
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={250} theme="light" collapsible>
        <div className="logo" style={{
          height: '64px',
          margin: '16px',
          background: 'rgba(0, 0, 0, 0.1)',
          borderRadius: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 'bold',
          fontSize: '18px'
        }}>
          UI Personalization
        </div>
        <Menu
          theme="light"
          mode="inline"
          defaultSelectedKeys={['dashboard']}
          items={menuItems}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header style={{
          padding: '0 24px',
          background: colorBgContainer,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 1px 4px rgba(0,21,41,.08)'
        }}>
          <h2>Admin Dashboard</h2>
          <div className="user-actions">
            {/* User dropdown or notifications can go here */}
          </div>
        </Header>
        <Content style={{
          margin: '24px 16px',
          padding: 24,
          minHeight: 280,
          background: colorBgContainer,
          borderRadius: '8px'
        }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default AdminLayout;
