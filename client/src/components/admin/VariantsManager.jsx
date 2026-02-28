import React, { useState, useEffect } from 'react';
import { 
  Table, Button, Space, Modal, Form, Input, Select, 
  InputNumber, Switch, Divider, Card, Tabs, message, Popconfirm 
} from 'antd';
import { 
  PlusOutlined, EditOutlined, DeleteOutlined, 
  EyeOutlined, CopyOutlined, CheckOutlined, CloseOutlined 
} from '@ant-design/icons';
import api from '../../services/api';

const { TabPane } = Tabs;
const { Option } = Select;
const { TextArea } = Input;

const VariantsManager = () => {
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState('grid');

  // Fetch variants from API
  const fetchVariants = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/ui-variants');
      setVariants(response.data.data || []);
    } catch (error) {
      console.error('Error fetching variants:', error);
      message.error('Failed to load variants');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVariants();
  }, []);

  // Handle form submission
  const handleSubmit = async (values) => {
    try {
      if (editingVariant) {
        await api.put(`/api/ui-variants/${editingVariant._id}`, values);
        message.success('Variant updated successfully');
      } else {
        await api.post('/api/ui-variants', values);
        message.success('Variant created successfully');
      }
      setIsModalVisible(false);
      fetchVariants();
    } catch (error) {
      console.error('Error saving variant:', error);
      message.error('Failed to save variant');
    }
  };

  // Delete a variant
  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/ui-variants/${id}`);
      message.success('Variant deleted successfully');
      fetchVariants();
    } catch (error) {
      console.error('Error deleting variant:', error);
      message.error('Failed to delete variant');
    }
  };

  // Duplicate a variant
  const handleDuplicate = async (variant) => {
    try {
      const { _id, ...variantData } = variant;
      variantData.name = `${variantData.name} (Copy)`;
      await api.post('/api/ui-variants', variantData);
      message.success('Variant duplicated successfully');
      fetchVariants();
    } catch (error) {
      console.error('Error duplicating variant:', error);
      message.error('Failed to duplicate variant');
    }
  };

  // Toggle variant status
  const toggleVariantStatus = async (variant) => {
    try {
      await api.patch(`/api/ui-variants/${variant._id}`, {
        isActive: !variant.isActive
      });
      message.success(`Variant ${variant.isActive ? 'deactivated' : 'activated'} successfully`);
      fetchVariants();
    } catch (error) {
      console.error('Error toggling variant status:', error);
      message.error('Failed to update variant status');
    }
  };

  // Open modal for editing or creating a variant
  const showVariantModal = (variant = null) => {
    setEditingVariant(variant);
    if (variant) {
      form.setFieldsValue({
        ...variant,
        'conditions.userSegments': variant.conditions?.userSegments || [],
        'conditions.priceSensitivity': variant.conditions?.priceSensitivity || [],
        'conditions.deviceTypes': variant.conditions?.deviceTypes || [],
      });
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  // Table columns
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <Space>
          <span>{text}</span>
          {record.isDefault && (
            <span className="ant-tag ant-tag-green">Default</span>
          )}
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'status',
      render: (isActive) => (
        <span style={{ color: isActive ? '#52c41a' : '#ff4d4f' }}>
          {isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      title: 'Layout',
      dataIndex: ['layout', 'type'],
      key: 'layout',
      render: (type) => type || 'Grid',
    },
    {
      title: 'Priority',
      dataIndex: 'weight',
      key: 'weight',
      sorter: (a, b) => a.weight - b.weight,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space size="middle">
          <Button 
            icon={<EyeOutlined />} 
            onClick={() => showVariantModal(record)}
            title="Preview"
          />
          <Button 
            icon={<EditOutlined />} 
            onClick={() => showVariantModal(record)}
            title="Edit"
          />
          <Button 
            icon={<CopyOutlined />} 
            onClick={() => handleDuplicate(record)}
            title="Duplicate"
          />
          <Switch
            checked={record.isActive}
            onChange={() => toggleVariantStatus(record)}
            checkedChildren={<CheckOutlined />}
            unCheckedChildren={<CloseOutlined />}
          />
          <Popconfirm
            title="Are you sure you want to delete this variant?"
            onConfirm={() => handleDelete(record._id)}
            okText="Yes"
            cancelText="No"
          >
            <Button 
              icon={<DeleteOutlined />} 
              danger 
              title="Delete"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // Form layout
  const formItemLayout = {
    labelCol: { span: 8 },
    wrapperCol: { span: 16 },
  };

  return (
    <div className="variants-manager">
      <div style={{ marginBottom: 16 }}>
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          onClick={() => showVariantModal()}
        >
          Add Variant
        </Button>
      </div>

      <Tabs defaultActiveKey="grid" onChange={setActiveTab}>
        <TabPane tab="Grid View" key="grid">
          <Table 
            columns={columns} 
            dataSource={variants} 
            rowKey="_id"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        </TabPane>
        <TabPane tab="Card View" key="card">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {variants.map(variant => (
              <Card 
                key={variant._id}
                title={variant.name}
                extra={
                  <Space>
                    <Switch
                      checked={variant.isActive}
                      onChange={() => toggleVariantStatus(variant)}
                      size="small"
                    />
                    <Button 
                      icon={<EditOutlined />} 
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        showVariantModal(variant);
                      }}
                    />
                  </Space>
                }
                style={{ width: '100%' }}
                hoverable
              >
                <p><strong>Layout:</strong> {variant.layout?.type || 'Grid'}</p>
                <p><strong>Priority:</strong> {variant.weight}</p>
                <p><strong>Status:</strong> 
                  <span style={{ color: variant.isActive ? '#52c41a' : '#ff4d4f', marginLeft: 8 }}>
                    {variant.isActive ? 'Active' : 'Inactive'}
                  </span>
                </p>
                <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between' }}>
                  <Button 
                    type="primary" 
                    size="small"
                    onClick={() => showVariantModal(variant)}
                  >
                    Edit
                  </Button>
                  <Button 
                    icon={<CopyOutlined />} 
                    size="small"
                    onClick={() => handleDuplicate(variant)}
                  >
                    Duplicate
                  </Button>
                  <Popconfirm
                    title="Delete this variant?"
                    onConfirm={() => handleDelete(variant._id)}
                    okText="Yes"
                    cancelText="No"
                  >
                    <Button danger size="small">
                      Delete
                    </Button>
                  </Popconfirm>
                </div>
              </Card>
            ))}
          </div>
        </TabPane>
      </Tabs>

      {/* Variant Form Modal */}
      <Modal
        title={editingVariant ? 'Edit Variant' : 'Create New Variant'}
        visible={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        footer={null}
        width={800}
        destroyOnClose
      >
        <Form
          {...formItemLayout}
          form={form}
          onFinish={handleSubmit}
          initialValues={{
            isActive: true,
            weight: 1,
            layout: {
              type: 'grid',
              grid: {
                columns: 4,
                gap: '1rem',
                cardVariant: 'standard'
              }
            },
            conditions: {
              userSegments: [],
              priceSensitivity: [],
              deviceTypes: []
            }
          }}
        >
          <Tabs defaultActiveKey="basic">
            <TabPane tab="Basic Info" key="basic">
              <Form.Item
                label="Variant Name"
                name="name"
                rules={[{ required: true, message: 'Please enter a name' }]}
              >
                <Input placeholder="Enter variant name" />
              </Form.Item>
              
              <Form.Item
                label="Description"
                name="description"
              >
                <TextArea rows={3} placeholder="Enter description" />
              </Form.Item>
              
              <Form.Item
                label="Priority"
                name="weight"
                tooltip="Higher number means higher priority"
              >
                <InputNumber min={1} max={100} />
              </Form.Item>
              
              <Form.Item
                label="Active"
                name="isActive"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </TabPane>
            
            <TabPane tab="Layout" key="layout">
              <Form.Item
                label="Layout Type"
                name={['layout', 'type']}
              >
                <Select>
                  <Option value="grid">Grid</Option>
                  <Option value="list">List</Option>
                  <Option value="masonry">Masonry</Option>
                  <Option value="carousel">Carousel</Option>
                  <Option value="featured">Featured</Option>
                </Select>
              </Form.Item>
              
              <Form.Item
                label="Grid Columns"
                name={['layout', 'grid', 'columns']}
              >
                <InputNumber min={1} max={6} />
              </Form.Item>
              
              <Form.Item
                label="Card Variant"
                name={['layout', 'grid', 'cardVariant']}
              >
                <Select>
                  <Option value="standard">Standard</Option>
                  <Option value="minimal">Minimal</Option>
                  <Option value="detailed">Detailed</Option>
                  <Option value="featured">Featured</Option>
                </Select>
              </Form.Item>
              
              <Form.Item
                label="Gap Between Items"
                name={['layout', 'grid', 'gap']}
              >
                <Input placeholder="e.g., 1rem or 16px" />
              </Form.Item>
            </TabPane>
            
            <TabPane tab="Conditions" key="conditions">
              <Form.Item
                label="User Segments"
                name={['conditions', 'userSegments']}
              >
                <Select mode="multiple" placeholder="Select segments">
                  <Option value="guest">Guest</Option>
                  <Option value="new">New User</Option>
                  <Option value="returning">Returning</Option>
                  <Option value="premium">Premium</Option>
                  <Option value="inactive">Inactive</Option>
                </Select>
              </Form.Item>
              
              <Form.Item
                label="Price Sensitivity"
                name={['conditions', 'priceSensitivity']}
              >
                <Select mode="multiple" placeholder="Select price sensitivity">
                  <Option value="low">Low</Option>
                  <Option value="medium">Medium</Option>
                  <Option value="high">High</Option>
                </Select>
              </Form.Item>
              
              <Form.Item
                label="Device Types"
                name={['conditions', 'deviceTypes']}
              >
                <Select mode="multiple" placeholder="Select device types">
                  <Option value="desktop">Desktop</Option>
                  <Option value="tablet">Tablet</Option>
                  <Option value="mobile">Mobile</Option>
                </Select>
              </Form.Item>
            </TabPane>
          </Tabs>
          
          <Divider />
          
          <div style={{ textAlign: 'right' }}>
            <Button onClick={() => setIsModalVisible(false)} style={{ marginRight: 8 }}>
              Cancel
            </Button>
            <Button type="primary" htmlType="submit">
              {editingVariant ? 'Update Variant' : 'Create Variant'}
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default VariantsManager;
