import { useState } from 'react';
import { ProductList } from './ProductList';
import { ProductForm } from './ProductForm';
import { OfferManager } from './OfferManager';
import './AdminDashboard.css';

export const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('products');
  const [editingProduct, setEditingProduct] = useState(null);
  const [showProductForm, setShowProductForm] = useState(false);

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setShowProductForm(true);
  };

  const handleNewProduct = () => {
    setEditingProduct(null);
    setShowProductForm(true);
  };

  const handleSaveProduct = () => {
    setShowProductForm(false);
    setEditingProduct(null);
  };

  const handleCancelProduct = () => {
    setShowProductForm(false);
    setEditingProduct(null);
  };

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <h1>Admin Dashboard</h1>
        <nav className="admin-tabs">
          <button
            className={activeTab === 'products' ? 'active' : ''}
            onClick={() => setActiveTab('products')}
          >
            Products
          </button>
          <button
            className={activeTab === 'offers' ? 'active' : ''}
            onClick={() => setActiveTab('offers')}
          >
            Offers
          </button>
        </nav>
      </header>

      <main className="admin-main">
        {activeTab === 'products' && (
          <div className="products-section">
            {showProductForm ? (
              <ProductForm
                product={editingProduct}
                onSave={handleSaveProduct}
                onCancel={handleCancelProduct}
              />
            ) : (
              <>
                <div className="section-header">
                  <h2>Products</h2>
                  <button onClick={handleNewProduct}>Create Product</button>
                </div>
                <ProductList onEdit={handleEditProduct} />
              </>
            )}
          </div>
        )}

        {activeTab === 'offers' && <OfferManager />}
      </main>
    </div>
  );
};



