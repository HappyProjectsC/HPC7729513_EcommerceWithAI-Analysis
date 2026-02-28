import { useState, useEffect } from 'react';
import api from '../../services/api';
import './OfferManager.css';

export const OfferManager = () => {
  const [offers, setOffers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'brand',
    targetBrand: '',
    targetPriceSegment: '',
    targetCategory: '',
    discount: '',
    validFrom: '',
    validTo: '',
    active: true,
    targetUserSegments: [],
    targetUIModes: [],
    targetTimeWindows: [],
    targetUserCohorts: [],
    uiModeBindings: [],
    displayPriority: 5,
    productBindings: [],
    categoryBindings: [],
    brandBindings: [],
    requiresInteractionSignals: {
      minViews: 0,
      minDwellTime: 0,
      minCategoryEngagement: 0,
    },
    uiConfig: {
      bannerStyle: 'subtle',
      layoutPriority: 'medium',
      components: [],
    },
    bannerConfig: {
      position: 'top',
      style: 'subtle',
      frequency: 1,
    },
  });
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    fetchOffers();
    fetchProducts();
    fetchCategories();
    fetchBrands();
  }, []);

  const fetchProducts = async () => {
    try {
      // Fetch all products for admin - use admin endpoint if available, otherwise use regular endpoint with higher limit
      const response = await api.get('/admin/products?limit=10000').catch(() => 
        api.get('/products?limit=10000')
      );
      setProducts(response.data.products || []);
    } catch (error) {
      console.error('Error fetching products:', error);
      // Fallback: try fetching in batches
      try {
        const batch1 = await api.get('/products?limit=100&page=1');
        const batch2 = await api.get('/products?limit=100&page=2');
        const batch3 = await api.get('/products?limit=100&page=3');
        setProducts([
          ...(batch1.data.products || []),
          ...(batch2.data.products || []),
          ...(batch3.data.products || [])
        ]);
      } catch (fallbackError) {
        console.error('Error fetching products in batches:', fallbackError);
      }
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/products');
      const allProducts = response.data.products || [];
      const uniqueCategories = [...new Set(allProducts.map(p => p.category).filter(Boolean))];
      setCategories(uniqueCategories);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchBrands = async () => {
    try {
      const response = await api.get('/products');
      const allProducts = response.data.products || [];
      const uniqueBrands = [...new Set(allProducts.map(p => p.brand).filter(Boolean))];
      setBrands(uniqueBrands);
    } catch (error) {
      console.error('Error fetching brands:', error);
    }
  };

  const fetchOffers = async () => {
    try {
      const response = await api.get('/admin/offers');
      setOffers(response.data.offers);
    } catch (error) {
      console.error('Error fetching offers:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name.startsWith('uiConfig.')) {
      const configKey = name.split('.')[1];
      setFormData((prev) => ({
        ...prev,
        uiConfig: {
          ...prev.uiConfig,
          [configKey]: type === 'checkbox' ? checked : value,
        },
      }));
    } else if (name.startsWith('requiresInteractionSignals.')) {
      const signalKey = name.split('.')[1];
      setFormData((prev) => ({
        ...prev,
        requiresInteractionSignals: {
          ...prev.requiresInteractionSignals,
          [signalKey]: parseInt(value) || 0,
        },
      }));
    } else if (name === 'targetUserSegments' || name === 'targetUIModes' || name === 'uiModeBindings') {
      const options = Array.from(e.target.selectedOptions, option => option.value);
      setFormData((prev) => ({
        ...prev,
        [name]: options,
      }));
    } else if (name.startsWith('bannerConfig.')) {
      const configKey = name.split('.')[1];
      setFormData((prev) => ({
        ...prev,
        bannerConfig: {
          ...prev.bannerConfig,
          [configKey]: type === 'checkbox' ? checked : (type === 'number' ? parseInt(value) || 1 : value),
        },
      }));
    } else if (name === 'productBindings' || name === 'categoryBindings' || name === 'brandBindings') {
      const options = Array.from(e.target.selectedOptions, option => option.value);
      setFormData((prev) => ({
        ...prev,
        [name]: options,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      }));
    }
  };

  const handleTimeWindowAdd = () => {
    setFormData((prev) => ({
      ...prev,
      targetTimeWindows: [
        ...prev.targetTimeWindows,
        { startTime: '09:00', endTime: '17:00', daysOfWeek: [] },
      ],
    }));
  };

  const handleTimeWindowChange = (index, field, value) => {
    setFormData((prev) => {
      const newWindows = [...prev.targetTimeWindows];
      if (field === 'daysOfWeek') {
        newWindows[index].daysOfWeek = Array.isArray(value) ? value : [value];
      } else {
        newWindows[index][field] = value;
      }
      return {
        ...prev,
        targetTimeWindows: newWindows,
      };
    });
  };

  const handleTimeWindowRemove = (index) => {
    setFormData((prev) => ({
      ...prev,
      targetTimeWindows: prev.targetTimeWindows.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingOffer) {
        await api.put(`/admin/offers/${editingOffer._id}`, formData);
      } else {
        await api.post('/admin/offers', formData);
      }
      setShowForm(false);
      setEditingOffer(null);
      setFormData({
        name: '',
        type: 'brand',
        targetBrand: '',
        targetPriceSegment: '',
        targetCategory: '',
        discount: '',
        validFrom: '',
        validTo: '',
        active: true,
        targetUserSegments: [],
        targetUIModes: [],
        targetTimeWindows: [],
        targetUserCohorts: [],
        uiModeBindings: [],
        displayPriority: 5,
        productBindings: [],
        categoryBindings: [],
        brandBindings: [],
        requiresInteractionSignals: {
          minViews: 0,
          minDwellTime: 0,
          minCategoryEngagement: 0,
        },
        uiConfig: {
          bannerStyle: 'subtle',
          layoutPriority: 'medium',
          components: [],
        },
        bannerConfig: {
          position: 'top',
          style: 'subtle',
          frequency: 1,
        },
      });
      fetchOffers();
    } catch (error) {
      console.error('Error saving offer:', error);
      alert('Failed to save offer');
    }
  };

  const handleEdit = (offer) => {
    setEditingOffer(offer);
    setFormData({
      name: offer.name,
      type: offer.type,
      targetBrand: offer.targetBrand || '',
      targetPriceSegment: offer.targetPriceSegment || '',
      targetCategory: offer.targetCategory || '',
      discount: offer.discount,
      validFrom: offer.validFrom ? new Date(offer.validFrom).toISOString().slice(0, 16) : '',
      validTo: offer.validTo ? new Date(offer.validTo).toISOString().slice(0, 16) : '',
      active: offer.active,
      targetUserSegments: offer.targetUserSegments || [],
      targetUIModes: offer.targetUIModes || [],
      targetTimeWindows: offer.targetTimeWindows || [],
      targetUserCohorts: offer.targetUserCohorts || [],
      uiModeBindings: offer.uiModeBindings || [],
      displayPriority: offer.displayPriority || 5,
      productBindings: offer.productBindings ? offer.productBindings.map(p => p._id || p) : [],
      categoryBindings: offer.categoryBindings || [],
      brandBindings: offer.brandBindings || [],
      requiresInteractionSignals: offer.requiresInteractionSignals || {
        minViews: 0,
        minDwellTime: 0,
        minCategoryEngagement: 0,
      },
      uiConfig: offer.uiConfig || {
        bannerStyle: 'subtle',
        layoutPriority: 'medium',
        components: [],
      },
      bannerConfig: offer.bannerConfig || {
        position: 'top',
        style: 'subtle',
        frequency: 1,
      },
    });
    setShowForm(true);
  };

  return (
    <div className="offer-manager">
      <div className="offer-header">
        <h2>Offer Management</h2>
        <button onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Create Offer'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="offer-form">
          <div className="form-group">
            <label>Offer Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Type *</label>
            <select name="type" value={formData.type} onChange={handleChange} required>
              <option value="brand">Brand</option>
              <option value="priceSegment">Price Segment</option>
              <option value="category">Category</option>
            </select>
          </div>
          {formData.type === 'brand' && (
            <div className="form-group">
              <label>Target Brand *</label>
              <input
                type="text"
                name="targetBrand"
                value={formData.targetBrand}
                onChange={handleChange}
                required
              />
            </div>
          )}
          {formData.type === 'priceSegment' && (
            <div className="form-group">
              <label>Target Price Segment *</label>
              <select
                name="targetPriceSegment"
                value={formData.targetPriceSegment}
                onChange={handleChange}
                required
              >
                <option value="">Select...</option>
                <option value="budget">Budget</option>
                <option value="premium">Premium</option>
              </select>
            </div>
          )}
          {formData.type === 'category' && (
            <div className="form-group">
              <label>Target Category *</label>
              <input
                type="text"
                name="targetCategory"
                value={formData.targetCategory}
                onChange={handleChange}
                required
              />
            </div>
          )}
          <div className="form-group">
            <label>Discount (%) *</label>
            <input
              type="number"
              name="discount"
              value={formData.discount}
              onChange={handleChange}
              min="0"
              max="100"
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Valid From *</label>
              <input
                type="datetime-local"
                name="validFrom"
                value={formData.validFrom}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-group">
              <label>Valid To *</label>
              <input
                type="datetime-local"
                name="validTo"
                value={formData.validTo}
                onChange={handleChange}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label>Banner Style</label>
            <select
              name="uiConfig.bannerStyle"
              value={formData.uiConfig.bannerStyle}
              onChange={handleChange}
            >
              <option value="aggressive">Aggressive</option>
              <option value="subtle">Subtle</option>
              <option value="inline">Inline</option>
            </select>
          </div>
          <div className="form-group">
            <label>Layout Priority</label>
            <select
              name="uiConfig.layoutPriority"
              value={formData.uiConfig.layoutPriority}
              onChange={handleChange}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          
          <div className="form-section">
            <h3>Advanced Targeting</h3>
            
            <div className="form-group">
              <label>Target User Segments (leave empty for all)</label>
              <select
                name="targetUserSegments"
                multiple
                value={formData.targetUserSegments}
                onChange={handleChange}
                size="3"
              >
                <option value="guest">Guest</option>
                <option value="exploratory">Exploratory</option>
                <option value="active">Active</option>
              </select>
              <small>Hold Ctrl/Cmd to select multiple</small>
            </div>
            
            <div className="form-group">
              <label>Target UI Modes (leave empty for all)</label>
              <select
                name="targetUIModes"
                multiple
                value={formData.targetUIModes}
                onChange={handleChange}
                size="6"
              >
                <option value="brand">Brand</option>
                <option value="offer">Offer</option>
                <option value="price">Price</option>
                <option value="interaction">Interaction</option>
                <option value="exploration">Exploration</option>
                <option value="premium">Premium</option>
              </select>
              <small>Hold Ctrl/Cmd to select multiple</small>
            </div>
            
            <div className="form-group">
              <label>UI Mode Bindings (bind offer to specific UI layouts)</label>
              <select
                name="uiModeBindings"
                multiple
                value={formData.uiModeBindings}
                onChange={handleChange}
                size="6"
              >
                <option value="brand">Brand Mode - Brand-focused layouts with brand sections</option>
                <option value="offer">Offer Mode - Deal-focused layouts with flash sales</option>
                <option value="price">Price Mode - Price-focused layouts with filters</option>
                <option value="interaction">Interaction Mode - Dense grids for heavy users</option>
                <option value="exploration">Exploration Mode - Carousel layouts for discovery</option>
                <option value="premium">Premium Mode - Elegant layouts for premium shoppers</option>
              </select>
              <small>Hold Ctrl/Cmd to select multiple. Leave empty to apply to all modes. When bound, offer will only appear in selected UI modes.</small>
            </div>
            
            <div className="form-group">
              <label>UI Layout Preview</label>
              <div className="ui-layout-preview">
                {formData.uiModeBindings.length > 0 ? (
                  <div className="preview-modes">
                    <p>This offer will appear in:</p>
                    <ul>
                      {formData.uiModeBindings.map(mode => (
                        <li key={mode}>
                          <strong>{mode.charAt(0).toUpperCase() + mode.slice(1)} Mode:</strong>{' '}
                          {mode === 'brand' && 'Brand hero sections, brand offer blocks'}
                          {mode === 'offer' && 'Flash sale banners, deal highlights'}
                          {mode === 'price' && 'Price filters, savings indicators'}
                          {mode === 'interaction' && 'Dense product grids'}
                          {mode === 'exploration' && 'Category carousels, discovery sections'}
                          {mode === 'premium' && 'Elegant hero sections'}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="preview-note">Select UI modes above to see preview. If none selected, offer appears in all modes.</p>
                )}
              </div>
            </div>
            
            <div className="form-group">
              <label>Display Priority (1-10)</label>
              <input
                type="number"
                name="displayPriority"
                value={formData.displayPriority}
                onChange={handleChange}
                min="1"
                max="10"
              />
              <small>Higher priority offers appear first. Default: 5</small>
            </div>
            
            <div className="form-group">
              <label>Banner Configuration</label>
              <div className="form-row">
                <div className="form-group">
                  <label>Position</label>
                  <select
                    name="bannerConfig.position"
                    value={formData.bannerConfig.position}
                    onChange={handleChange}
                  >
                    <option value="top">Top</option>
                    <option value="inline">Inline</option>
                    <option value="floating">Floating</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Style</label>
                  <select
                    name="bannerConfig.style"
                    value={formData.bannerConfig.style}
                    onChange={handleChange}
                  >
                    <option value="aggressive">Aggressive</option>
                    <option value="subtle">Subtle</option>
                    <option value="inline">Inline</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Frequency (1-10)</label>
                  <input
                    type="number"
                    name="bannerConfig.frequency"
                    value={formData.bannerConfig.frequency}
                    onChange={handleChange}
                    min="1"
                    max="10"
                  />
                </div>
              </div>
            </div>
            
            <div className="form-group">
              <label>Product Bindings (specific products)</label>
              <select
                name="productBindings"
                multiple
                value={formData.productBindings}
                onChange={handleChange}
                size="5"
              >
                {products.map(product => (
                  <option key={product._id} value={product._id}>
                    {product.title} - {product.brand}
                  </option>
                ))}
              </select>
              <small>Hold Ctrl/Cmd to select multiple products</small>
            </div>
            
            <div className="form-group">
              <label>Category Bindings</label>
              <select
                name="categoryBindings"
                multiple
                value={formData.categoryBindings}
                onChange={handleChange}
                size="5"
              >
                {categories.map(category => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <small>Hold Ctrl/Cmd to select multiple categories</small>
            </div>
            
            <div className="form-group">
              <label>Brand Bindings</label>
              <select
                name="brandBindings"
                multiple
                value={formData.brandBindings}
                onChange={handleChange}
                size="5"
              >
                {brands.map(brand => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
              <small>Hold Ctrl/Cmd to select multiple brands</small>
            </div>
            
            <div className="form-group">
              <label>Time Windows</label>
              {formData.targetTimeWindows.map((window, index) => (
                <div key={index} className="time-window-row">
                  <input
                    type="time"
                    value={window.startTime}
                    onChange={(e) => handleTimeWindowChange(index, 'startTime', e.target.value)}
                    placeholder="Start"
                  />
                  <input
                    type="time"
                    value={window.endTime}
                    onChange={(e) => handleTimeWindowChange(index, 'endTime', e.target.value)}
                    placeholder="End"
                  />
                  <select
                    multiple
                    value={window.daysOfWeek}
                    onChange={(e) => handleTimeWindowChange(index, 'daysOfWeek', Array.from(e.target.selectedOptions, opt => parseInt(opt.value)))}
                    size="3"
                  >
                    <option value="0">Sunday</option>
                    <option value="1">Monday</option>
                    <option value="2">Tuesday</option>
                    <option value="3">Wednesday</option>
                    <option value="4">Thursday</option>
                    <option value="5">Friday</option>
                    <option value="6">Saturday</option>
                  </select>
                  <button type="button" onClick={() => handleTimeWindowRemove(index)}>Remove</button>
                </div>
              ))}
              <button type="button" onClick={handleTimeWindowAdd}>Add Time Window</button>
            </div>
            
            <div className="form-group">
              <label>Interaction Signal Requirements</label>
              <div className="form-row">
                <div className="form-group">
                  <label>Min Views</label>
                  <input
                    type="number"
                    name="requiresInteractionSignals.minViews"
                    value={formData.requiresInteractionSignals.minViews}
                    onChange={handleChange}
                    min="0"
                  />
                </div>
                <div className="form-group">
                  <label>Min Dwell Time (ms)</label>
                  <input
                    type="number"
                    name="requiresInteractionSignals.minDwellTime"
                    value={formData.requiresInteractionSignals.minDwellTime}
                    onChange={handleChange}
                    min="0"
                  />
                </div>
                <div className="form-group">
                  <label>Min Category Engagement</label>
                  <input
                    type="number"
                    name="requiresInteractionSignals.minCategoryEngagement"
                    value={formData.requiresInteractionSignals.minCategoryEngagement}
                    onChange={handleChange}
                    min="0"
                  />
                </div>
              </div>
            </div>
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
          <button type="submit">Save Offer</button>
        </form>
      )}

      <div className="offers-list">
        {offers.map((offer) => (
          <div key={offer._id} className="offer-card">
            <h3>{offer.name}</h3>
            <p>Type: {offer.type}</p>
            <p>Discount: {offer.discount}%</p>
            <p>Valid: {new Date(offer.validFrom).toLocaleDateString()} - {new Date(offer.validTo).toLocaleDateString()}</p>
            <p>Status: {offer.active ? 'Active' : 'Inactive'}</p>
            <button onClick={() => handleEdit(offer)}>Edit</button>
          </div>
        ))}
      </div>
    </div>
  );
};

