import { useState } from 'react';
import api from '../../services/api';
import './AIAssistant.css';

export const AIAssistant = ({ onContentGenerated }) => {
  const [productIntro, setProductIntro] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerate = async () => {
    if (!productIntro.trim()) {
      setError('Please provide a product introduction');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.post('/admin/ai/generate-content', {
        productIntro,
        category,
        brand,
        price: parseFloat(price) || 0,
      });

      if (onContentGenerated) {
        onContentGenerated(response.data);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate content');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-assistant">
      <h3>AI Content Generator</h3>
      <div className="ai-form">
        <div className="form-group">
          <label>Product Introduction *</label>
          <textarea
            value={productIntro}
            onChange={(e) => setProductIntro(e.target.value)}
            placeholder="Enter a brief description or rough details about the product..."
            rows={4}
          />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g., Electronics, Clothing"
            />
          </div>
          <div className="form-group">
            <label>Brand</label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Brand name"
            />
          </div>
          <div className="form-group">
            <label>Price</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              step="0.01"
              min="0"
            />
          </div>
        </div>
        {error && <div className="error-message">{error}</div>}
        <button
          className="generate-btn"
          onClick={handleGenerate}
          disabled={loading || !productIntro.trim()}
        >
          {loading ? 'Generating...' : 'Generate Content'}
        </button>
      </div>
    </div>
  );
};



