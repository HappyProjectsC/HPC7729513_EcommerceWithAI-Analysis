import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PersonalizedGrid } from '../components/products/PersonalizedGrid';
import { PersonalizedHero } from '../components/hero/PersonalizedHero';
import { Pagination } from '../components/pagination/Pagination';
import { LazyLoadTrigger } from '../components/lazy/LazyLoadTrigger';
import { FilterSidebar } from '../components/filters/FilterSidebar';
import { FilterProvider, useFilters } from '../contexts/FilterContext';
import { usePersonalization } from '../hooks/usePersonalization';
import { personalizationService } from '../services/personalizationService';
import api from '../services/api';
import './HomePage.css';

const HomePageContent = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [uiReorganization, setUIReorganization] = useState(null); // UI reorganization config
  const [useLazyLoad, setUseLazyLoad] = useState(true); // Toggle between pagination and lazy load
  const [availableBrands, setAvailableBrands] = useState([]);
  const [availableCategories, setAvailableCategories] = useState([]);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const { userSegment, personalizationMode, uiConfig } = usePersonalization();
  const { filters } = useFilters();

  const currentPage = parseInt(searchParams.get('page')) || 1;
  const searchQuery = searchParams.get('search');

  const fetchProducts = useCallback(async (page = 1, append = false) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      const apiFilters = {};
      if (searchQuery) apiFilters.search = searchQuery;
      
      // Apply filters from FilterContext
      if (filters.brands.length > 0) {
        apiFilters.brand = filters.brands.join(',');
      }
      if (filters.categories.length > 0) {
        apiFilters.category = filters.categories.join(',');
      }
      if (filters.priceRange.min > 0) {
        apiFilters.minPrice = filters.priceRange.min;
      }
      if (filters.priceRange.max < 50000) {
        apiFilters.maxPrice = filters.priceRange.max;
      }

      const token = localStorage.getItem('token');
      if (token) {
        // Use interaction-only personalization (no recommendations)
        const result = await personalizationService.getRecommendations(page, 10, apiFilters);
        // result now includes uiReorganization config for UI layout reorganization
        
        // Validate and ensure we have products array
        const productsArray = Array.isArray(result.products) ? result.products : [];
        
        // Ensure we have valid pagination data
        const paginationData = result.pagination || {
          page: page,
          limit: 10,
          total: productsArray.length,
          pages: productsArray.length > 0 ? Math.ceil(productsArray.length / 10) : 0,
        };
        
        // Ensure pagination values are valid numbers
        paginationData.page = parseInt(paginationData.page) || page;
        paginationData.limit = parseInt(paginationData.limit) || 10;
        paginationData.total = parseInt(paginationData.total) || productsArray.length;
        paginationData.pages = parseInt(paginationData.pages) || Math.ceil(paginationData.total / paginationData.limit);
        
        if (append) {
          setProducts(prev => [...prev, ...productsArray]);
        } else {
          setProducts(productsArray);
          setUIReorganization(result.uiReorganization || null); // Store UI reorganization config
        }
        setPagination(paginationData);
      } else {
        // For guests, use products API
        const params = { page, limit: 10, ...apiFilters };
        const response = await api.get('/products', { params });
        
        if (append) {
          setProducts(prev => [...prev, ...(response.data.products || [])]);
        } else {
          setProducts(response.data.products || []);
        }
        setPagination(response.data.pagination || { page, limit: 20, total: 0, pages: 0 });
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      // Always reset loading states on error
      setLoading(false);
      setLoadingMore(false);
      
      // Fallback to regular products API if personalization fails
      if (!append) {
        try {
          const response = await api.get('/products', { params: { page: 1, limit: 10 } });
          setProducts(response.data.products || []);
          setPagination(response.data.pagination || { page: 1, limit: 10, total: 0, pages: 0 });
        } catch (fallbackError) {
          console.error('Fallback API also failed:', fallbackError);
          setProducts([]);
          setPagination({ page: 1, limit: 10, total: 0, pages: 0 });
        }
      }
    } finally {
      // Ensure loading states are always reset
      setLoading(false);
      setLoadingMore(false);
    }
  }, [searchQuery, filters]);

  // Fetch available brands and categories
  useEffect(() => {
    const fetchAvailableFilters = async () => {
      try {
        const response = await api.get('/products');
        if (response.data.products) {
          const brands = [...new Set(response.data.products.map(p => p.brand).filter(Boolean))];
          const categories = [...new Set(response.data.products.map(p => p.category).filter(Boolean))];
          setAvailableBrands(brands.sort());
          setAvailableCategories(categories.sort());
        }
      } catch (error) {
        console.error('Error fetching available filters:', error);
      }
    };
    fetchAvailableFilters();
  }, []);

  // Initial load and when filters change
  useEffect(() => {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('page'); // Reset to page 1 when filters change
    setSearchParams(newParams, { replace: true });
    fetchProducts(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userSegment, personalizationMode, searchQuery, filters]);

  // Load page when page param changes (only for pagination mode)
  useEffect(() => {
    if (currentPage > 1 && !useLazyLoad && !loading) {
      fetchProducts(currentPage, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, useLazyLoad]);

  const handlePageChange = (newPage) => {
    setSearchParams(prev => {
      const newParams = new URLSearchParams(prev);
      newParams.set('page', newPage.toString());
      return newParams;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadMore = useCallback(() => {
    // Prevent multiple simultaneous loads and ensure there are more pages
    if (loadingMore || !pagination.pages || pagination.page >= pagination.pages) {
      return;
    }
    
    const nextPage = pagination.page + 1;
    fetchProducts(nextPage, true);
    const newParams = new URLSearchParams(searchParams);
    newParams.set('page', nextPage.toString());
    setSearchParams(newParams, { replace: true });
  }, [loadingMore, pagination, fetchProducts, searchParams, setSearchParams]);

  // Show loading only on initial load (not when loading more)
  if (loading && products.length === 0 && !loadingMore) {
    return <div className="loading">Loading products...</div>;
  }

  const homePageClass = `home-page home-page-${personalizationMode}`;
  // Only show "load more" if:
  // 1. Not currently loading more
  // 2. There are more pages available
  // 3. Current page is less than total pages
  // 4. We have products (to avoid showing loader when there are no products)
  const hasMore = !loadingMore && 
                  pagination.pages > 0 && 
                  pagination.page < pagination.pages && 
                  products.length > 0;

  return (
    <div className={homePageClass}>
      <PersonalizedHero />
      
      {/* Mobile Filter Toggle */}
      <button
        className="mobile-filter-toggle"
        onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
      >
        <span className="filter-icon">🔍</span>
        Filters
        {(filters.brands.length > 0 || filters.categories.length > 0 || filters.priceRange.min > 0 || filters.priceRange.max < 50000) && (
          <span className="filter-badge">{filters.brands.length + filters.categories.length + (filters.priceRange.min > 0 ? 1 : 0) + (filters.priceRange.max < 50000 ? 1 : 0)}</span>
        )}
      </button>

      {/* Main Content with Sidebar */}
      <div className="home-page-content">
        {/* Filter Sidebar */}
        <div className={`filter-sidebar-wrapper ${mobileFilterOpen ? 'mobile-open' : ''}`}>
          {mobileFilterOpen && (
            <div className="mobile-overlay" onClick={() => setMobileFilterOpen(false)} />
          )}
          <FilterSidebar
            availableBrands={availableBrands}
            availableCategories={availableCategories}
            onFilterChange={() => {
              setMobileFilterOpen(false);
            }}
          />
        </div>

        {/* Products Grid */}
        <div className="products-section">
          {/* Search Results Info */}
          {searchQuery && products.length > 0 && (
        <div style={{
          textAlign: 'center',
          padding: '1.5rem',
          background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.1) 0%, rgba(34, 211, 238, 0.05) 100%)',
          borderRadius: '12px',
          margin: '1.5rem auto',
          maxWidth: '1400px',
          border: '2px solid rgba(6, 182, 212, 0.2)'
        }}>
          <h2 style={{
            fontSize: '1.5rem',
            fontWeight: '700',
            color: '#0e7490',
            margin: '0 0 0.5rem 0'
          }}>
            🔍 Search Results for "{searchQuery}"
          </h2>
          <p style={{
            fontSize: '1rem',
            color: '#0891b2',
            margin: '0 0 0.5rem 0'
          }}>
            Found {pagination.total} product{pagination.total !== 1 ? 's' : ''}
          </p>
          <p style={{
            fontSize: '0.85rem',
            color: '#0e7490',
            fontStyle: 'italic',
            margin: '0 0 1rem 0'
          }}>
            💡 Try: "cheap phones", "laptops under 1000", "premium watches", "affordable headphones"
          </p>
          <button
            onClick={() => {
              const newParams = new URLSearchParams(searchParams);
              newParams.delete('search');
              setSearchParams(newParams);
            }}
            style={{
              marginTop: '0.5rem',
              padding: '0.5rem 1.5rem',
              background: '#06b6d4',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '0.9rem',
              transition: 'all 0.3s'
            }}
          >
            Clear Search
          </button>
            </div>
          )}
          
          {products.length === 0 && !loading ? (
        <div className="no-products-message" style={{ padding: '2rem', textAlign: 'center' }}>
          <h2>{searchQuery ? `No results found for "${searchQuery}"` : 'Start Exploring!'}</h2>
          <p>
            {searchQuery 
              ? 'Try different keywords or browse all products.'
              : 'Browse products to see personalized recommendations based on your interests.'
            }
          </p>
          {searchQuery ? (
            <button
              onClick={() => setSearchParams(new URLSearchParams())}
              style={{
                marginTop: '1rem',
                padding: '0.75rem 2rem',
                background: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '1rem',
                boxShadow: '0 4px 12px rgba(6, 182, 212, 0.3)',
                transition: 'all 0.3s'
              }}
            >
              View All Products
            </button>
          ) : (
            <p style={{ fontSize: '0.9rem', color: '#666', marginTop: '1rem' }}>
              Your personalized view will appear here once you start viewing and interacting with products.
            </p>
              )}
            </div>
          ) : (
            <PersonalizedGrid products={products} uiReorganization={uiReorganization} />
          )}
          
          {useLazyLoad ? (
            <LazyLoadTrigger
              onLoadMore={handleLoadMore}
              hasMore={hasMore}
              loading={loadingMore}
            />
          ) : (
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={handlePageChange}
            />
          )}
          
          {/* Toggle between lazy load and pagination */}
          <div className="load-mode-toggle">
            <button
              className={`toggle-btn ${useLazyLoad ? 'active' : ''}`}
              onClick={() => setUseLazyLoad(true)}
            >
              Auto Load
            </button>
            <button
              className={`toggle-btn ${!useLazyLoad ? 'active' : ''}`}
              onClick={() => setUseLazyLoad(false)}
            >
              Pages
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HomePage = () => {
  return (
    <FilterProvider>
      <HomePageContent />
    </FilterProvider>
  );
};

