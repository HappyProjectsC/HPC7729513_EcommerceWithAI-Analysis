import { useState, useEffect } from 'react';
import { AIAssistant } from './AIAssistant';
import api from '../../services/api';
import './ProductForm.css';

export const ProductForm = ({ product, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    originalPrice: '',
    brand: '',
    category: '',
    images: [''],
    features: [''],
    tags: [''],
    stock: '',
    active: true,
  });

  useEffect(() => {
    if (product) {
      setFormData({
        title: product.title || '',
        description: product.description || '',
        price: product.price || '',
        originalPrice: product.originalPrice || '',
        brand: product.brand || '',
        category: product.category || '',
        images: product.images?.length > 0 ? product.images : [''],
        features: product.features?.length > 0 ? product.features : [''],
        tags: product.tags?.length > 0 ? product.tags : [''],
        stock: product.stock || '',
        active: product.active !== false,
      });
    }
  }, [product]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleArrayChange = (field, index, value) => {
    setFormData((prev) => {
      const newArray = [...prev[field]];
      newArray[index] = value;
      return { ...prev, [field]: newArray };
    });
  };

  const addArrayItem = (field) => {
    setFormData((prev) => ({
      ...prev,
      [field]: [...prev[field], ''],
    }));
  };

  const removeArrayItem = (field, index) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  };

  const handleAIContent = (content) => {
    setFormData((prev) => ({
      ...prev,
      title: content.title || prev.title,
      description: content.description || prev.description,
      features: content.features || prev.features,
      tags: content.tags || prev.tags,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      price: parseFloat(formData.price),
      originalPrice: formData.originalPrice ? parseFloat(formData.originalPrice) : undefined,
      images: formData.images.filter((img) => img.trim()),
      features: formData.features.filter((f) => f.trim()),
      tags: formData.tags.filter((t) => t.trim()),
      stock: parseInt(formData.stock) || 0,
    };

    try {
      if (product?._id) {
        await api.put(`/admin/products/${product._id}`, submitData);
      } else {
        await api.post('/admin/products', submitData);
      }
      if (onSave) onSave();
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Failed to save product');
    }
  };

  return (
    <div className="product-form">
      <h2>{product ? 'Edit Product' : 'Create Product'}</h2>
      <AIAssistant onContentGenerated={handleAIContent} />
      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h3>Basic Information</h3>
          <div className="form-group">
            <label>Title *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Description *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={6}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Price *</label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleChange}
                step="0.01"
                min="0"
                required
              />
            </div>
            <div className="form-group">
              <label>Original Price</label>
              <input
                type="number"
                name="originalPrice"
                value={formData.originalPrice}
                onChange={handleChange}
                step="0.01"
                min="0"
              />
            </div>
            <div className="form-group">
              <label>Stock</label>
              <input
                type="number"
                name="stock"
                value={formData.stock}
                onChange={handleChange}
                min="0"
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Brand *</label>
              <input
                type="text"
                name="brand"
                value={formData.brand}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-group">
              <label>Category *</label>
              <input
                type="text"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Images</h3>
          {formData.images.map((image, index) => (
            <div key={index} className="array-item">
              <input
                type="url"
                value={image}
                onChange={(e) => handleArrayChange('images', index, e.target.value)}
                placeholder="Image URL"
              />
              {formData.images.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeArrayItem('images', index)}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={() => addArrayItem('images')}>
            Add Image
          </button>
        </div>

        <div className="form-section">
          <h3>Features</h3>
          {formData.features.map((feature, index) => (
            <div key={index} className="array-item">
              <input
                type="text"
                value={feature}
                onChange={(e) => handleArrayChange('features', index, e.target.value)}
                placeholder="Feature"
              />
              <button
                type="button"
                onClick={() => removeArrayItem('features', index)}
              >
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={() => addArrayItem('features')}>
            Add Feature
          </button>
        </div>

        <div className="form-section">
          <h3>Tags</h3>
          {formData.tags.map((tag, index) => (
            <div key={index} className="array-item">
              <input
                type="text"
                value={tag}
                onChange={(e) => handleArrayChange('tags', index, e.target.value)}
                placeholder="Tag"
              />
              <button
                type="button"
                onClick={() => removeArrayItem('tags', index)}
              >
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={() => addArrayItem('tags')}>
            Add Tag
          </button>
        </div>

        <div className="form-group">
          <label>
            <input
              type="checkbox"
              name="active"
              checked={formData.active}
              onChange={handleChange}
            />
            Active
          </label>
        </div>

        <div className="form-actions">
          <button type="submit">Save Product</button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
};



