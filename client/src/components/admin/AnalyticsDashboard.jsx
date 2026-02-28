import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Select, DatePicker, Table, Tabs, Spin, Empty } from 'antd';
import { 
  BarChartOutlined, 
  LineChartOutlined, 
  PieChartOutlined, 
  ShoppingCartOutlined, 
  EyeOutlined,
  DollarOutlined,
  UserOutlined
} from '@ant-design/icons';
import { Bar, Line, Pie } from 'react-chartjs-2';
import api from '../../services/api';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { TabPane } = Tabs;

const AnalyticsDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState([
    dayjs().subtract(30, 'days'),
    dayjs()
  ]);
  const [selectedVariant, setSelectedVariant] = useState('all');
  const [variants, setVariants] = useState([]);
  const [metrics, setMetrics] = useState({
    views: [],
    clicks: [],
    conversions: [],
    revenue: [],
    userEngagement: []
  });
  const [summary, setSummary] = useState({
    totalViews: 0,
    totalClicks: 0,
    conversionRate: 0,
    totalRevenue: 0,
    avgSessionDuration: 0
  });

  // Fetch variants for filter
  const fetchVariants = async () => {
    try {
      const response = await api.get('/api/ui-variants');
      setVariants(response.data.data || []);
    } catch (error) {
      console.error('Error fetching variants:', error);
    }
  };

  // Fetch analytics data
  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const [startDate, endDate] = timeRange;
      
      const params = {
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: endDate.format('YYYY-MM-DD'),
        variantId: selectedVariant !== 'all' ? selectedVariant : undefined
      };
      
      const response = await api.get('/api/analytics/ui-variants', { params });
      
      if (response.data.success) {
        setMetrics(response.data.metrics);
        setSummary(response.data.summary);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVariants();
  }, []);

  useEffect(() => {
    if (timeRange[0] && timeRange[1]) {
      fetchAnalytics();
    }
  }, [timeRange, selectedVariant]);

  // Chart data and options
  const getChartData = (data, label, backgroundColor) => ({
    labels: data.map(item => dayjs(item.date).format('MMM D')),
    datasets: [{
      label,
      data: data.map(item => item.value),
      backgroundColor,
      borderColor: backgroundColor,
      borderWidth: 1,
      tension: 0.1
    }]
  });

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
    },
    scales: {
      y: {
        beginAtZero: true
      }
    }
  };

  // Summary cards
  const summaryCards = [
    {
      title: 'Total Views',
      value: summary.totalViews.toLocaleString(),
      icon: <EyeOutlined style={{ fontSize: '24px', color: '#1890ff' }} />,
      color: '#e6f7ff',
      key: 'views'
    },
    {
      title: 'Total Clicks',
      value: summary.totalClicks.toLocaleString(),
      icon: <ShoppingCartOutlined style={{ fontSize: '24px', color: '#52c41a' }} />,
      color: '#f6ffed',
      key: 'clicks'
    },
    {
      title: 'Conversion Rate',
      value: `${summary.conversionRate.toFixed(1)}%`,
      icon: <UserOutlined style={{ fontSize: '24px', color: '#722ed1' }} />,
      color: '#f9f0ff',
      key: 'conversion'
    },
    {
      title: 'Total Revenue',
      value: `$${summary.totalRevenue.toLocaleString()}`,
      icon: <DollarOutlined style={{ fontSize: '24px', color: '#faad14' }} />,
      color: '#fffbe6',
      key: 'revenue'
    }
  ];

  // Variant comparison table
  const columns = [
    {
      title: 'Variant',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Views',
      dataIndex: 'views',
      key: 'views',
      sorter: (a, b) => a.views - b.views,
      render: (text) => text.toLocaleString(),
    },
    {
      title: 'Clicks',
      dataIndex: 'clicks',
      key: 'clicks',
      sorter: (a, b) => a.clicks - b.clicks,
      render: (text) => text.toLocaleString(),
    },
    {
      title: 'CTR',
      dataIndex: 'ctr',
      key: 'ctr',
      sorter: (a, b) => a.ctr - b.ctr,
      render: (text) => `${(text * 100).toFixed(2)}%`,
    },
    {
      title: 'Conversion',
      dataIndex: 'conversion',
      key: 'conversion',
      sorter: (a, b) => a.conversion - b.conversion,
      render: (text) => `${(text * 100).toFixed(2)}%`,
    },
    {
      title: 'Revenue',
      dataIndex: 'revenue',
      key: 'revenue',
      sorter: (a, b) => a.revenue - b.revenue,
      render: (text) => `$${text.toLocaleString()}`,
    },
  ];

  // Sample data for the table (replace with actual data from API)
  const variantData = variants.map(variant => ({
    key: variant._id,
    name: variant.name,
    views: Math.floor(Math.random() * 10000),
    clicks: Math.floor(Math.random() * 1000),
    ctr: Math.random() * 0.2,
    conversion: Math.random() * 0.1,
    revenue: Math.floor(Math.random() * 10000)
  }));

  return (
    <div className="analytics-dashboard">
      <div style={{ marginBottom: 24 }}>
        <h2>UI Variant Analytics</h2>
        <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
          <RangePicker 
            value={timeRange}
            onChange={setTimeRange}
            style={{ width: 350 }}
            disabledDate={(current) => current && current > dayjs().endOf('day')}
          />
          <Select
            value={selectedVariant}
            onChange={setSelectedVariant}
            style={{ width: 250 }}
            placeholder="Select Variant"
            allowClear
          >
            <Option value="all">All Variants</Option>
            {variants.map(variant => (
              <Option key={variant._id} value={variant._id}>
                {variant.name}
              </Option>
            ))}
          </Select>
        </div>
      </div>

      {/* Summary Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {summaryCards.map(card => (
          <Col xs={24} sm={12} md={6} key={card.key}>
            <Card 
              className="summary-card" 
              style={{ backgroundColor: card.color }}
              loading={loading}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <p style={{ color: 'rgba(0, 0, 0, 0.45)', marginBottom: 4 }}>{card.title}</p>
                  <h3 style={{ margin: 0, fontSize: 24 }}>{card.value}</h3>
                </div>
                <div style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255, 255, 255, 0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {card.icon}
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Main Content */}
      <Tabs defaultActiveKey="overview">
        <TabPane
          tab={
            <span>
              <BarChartOutlined />
              Overview
            </span>
          }
          key="overview"
        >
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} md={12}>
              <Card title="Page Views" loading={loading}>
                {metrics.views.length > 0 ? (
                  <Line 
                    data={getChartData(metrics.views, 'Page Views', 'rgba(24, 144, 255, 0.8)')} 
                    options={chartOptions} 
                  />
                ) : (
                  <Empty description="No data available" />
                )}
              </Card>
            </Col>
            <Col xs={24} md={12}>
              <Card title="Click-Through Rate" loading={loading}>
                {metrics.clicks.length > 0 ? (
                  <Bar 
                    data={getChartData(metrics.clicks, 'CTR', 'rgba(82, 196, 26, 0.8)')} 
                    options={chartOptions} 
                  />
                ) : (
                  <Empty description="No data available" />
                )}
              </Card>
            </Col>
          </Row>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Card title="Conversion Rate" loading={loading}>
                {metrics.conversions.length > 0 ? (
                  <Line 
                    data={getChartData(metrics.conversions, 'Conversion %', 'rgba(114, 46, 209, 0.8)')} 
                    options={chartOptions} 
                  />
                ) : (
                  <Empty description="No data available" />
                )}
              </Card>
            </Col>
            <Col xs={24} md={12}>
              <Card title="Revenue" loading={loading}>
                {metrics.revenue.length > 0 ? (
                  <Bar 
                    data={getChartData(metrics.revenue, 'Revenue ($)', 'rgba(250, 173, 20, 0.8)')} 
                    options={chartOptions} 
                  />
                ) : (
                  <Empty description="No data available" />
                )}
              </Card>
            </Col>
          </Row>
        </TabPane>

        <TabPane
          tab={
            <span>
              <PieChartOutlined />
              Variant Comparison
            </span>
          }
          key="comparison"
        >
          <Card title="Variant Performance" loading={loading}>
            {variantData.length > 0 ? (
              <Table 
                columns={columns} 
                dataSource={variantData} 
                pagination={{ pageSize: 5 }}
                scroll={{ x: 'max-content' }}
              />
            ) : (
              <Empty description="No variant data available" />
            )}
          </Card>
          
          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col xs={24} md={12}>
              <Card title="Views by Variant" loading={loading}>
                {variants.length > 0 ? (
                  <Pie
                    data={{
                      labels: variants.map(v => v.name),
                      datasets: [{
                        data: variants.map(() => Math.floor(Math.random() * 100)),
                        backgroundColor: [
                          '#1890ff',
                          '#52c41a',
                          '#722ed1',
                          '#faad14',
                          '#f5222d',
                          '#13c2c2',
                        ],
                      }]
                    }}
                    options={{
                      responsive: true,
                      plugins: {
                        legend: {
                          position: 'bottom',
                        },
                      },
                    }}
                  />
                ) : (
                  <Empty description="No variants available" />
                )}
              </Card>
            </Col>
            <Col xs={24} md={12}>
              <Card title="Revenue by Variant" loading={loading}>
                {variants.length > 0 ? (
                  <Pie
                    data={{
                      labels: variants.map(v => v.name),
                      datasets: [{
                        data: variants.map(() => Math.floor(Math.random() * 10000)),
                        backgroundColor: [
                          '#1890ff',
                          '#52c41a',
                          '#722ed1',
                          '#faad14',
                          '#f5222d',
                          '#13c2c2',
                        ],
                      }]
                    }}
                    options={{
                      responsive: true,
                      plugins: {
                        legend: {
                          position: 'bottom',
                        },
                      },
                    }}
                  />
                ) : (
                  <Empty description="No variants available" />
                )}
              </Card>
            </Col>
          </Row>
        </TabPane>
      </Tabs>
    </div>
  );
};

export default AnalyticsDashboard;
