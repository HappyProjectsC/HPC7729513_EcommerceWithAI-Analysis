import { useEffect, useRef } from 'react';
import { useUserBehavior } from '../../hooks/useUserBehavior';
import { useAuth } from '../../hooks/useAuth';

export const BehaviorTracker = ({ children }) => {
  const { user } = useAuth();
  const { trackView, trackSearch, trackCategoryEngagement, trackPriceFilter, trackBrandFilter, trackClickPattern } = useUserBehavior();
  const scrollDepthRef = useRef({});
  const batchUpdateTimeoutRef = useRef(null);
  const pendingUpdatesRef = useRef([]);

  // Batch updates every 2 seconds to reduce API calls
  const batchUpdate = () => {
    if (pendingUpdatesRef.current.length === 0) return;
    
    const updates = [...pendingUpdatesRef.current];
    pendingUpdatesRef.current = [];
    
    // Send batched updates (handled by individual track methods)
    updates.forEach(update => {
      if (update.type === 'scrollDepth') {
        // Scroll depth is tracked separately, no need to batch
      } else if (update.type === 'categoryEngagement') {
        trackCategoryEngagement(update.category, update.timeSpent);
      }
    });
  };

  useEffect(() => {
    if (!user) return;

    const handleProductView = (event) => {
      const productId = event.detail?.productId;
      if (productId) {
        trackView(productId);
      }
    };

    const handleSearch = (event) => {
      const query = event.detail?.query;
      if (query) {
        trackSearch(query);
      }
    };

    // Track scroll depth on product pages
    const handleScroll = () => {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollPercent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      
      // Track scroll depth every 25% increment
      const depthLevel = Math.floor(scrollPercent / 25) * 25;
      if (!scrollDepthRef.current[depthLevel] && depthLevel > 0) {
        scrollDepthRef.current[depthLevel] = true;
        // Dispatch scroll depth event
        window.dispatchEvent(new CustomEvent('scroll:depth', { 
          detail: { depth: depthLevel } 
        }));
      }
    };

    // Track click patterns
    const handleClick = (event) => {
      const target = event.target;
      const clickType = target.closest('.add-to-cart-btn') ? 'addToCart' :
                       target.closest('.wishlist-btn') ? 'wishlist' :
                       target.closest('.share-btn') ? 'share' :
                       target.closest('.product-card') ? 'productCard' :
                       null;
      
      if (clickType) {
        const productId = target.closest('.product-card')?.dataset?.productId ||
                         target.closest('[data-product-id]')?.dataset?.productId;
        trackClickPattern(clickType, productId);
      }
    };

    // Track price filter interactions
    const handlePriceFilter = (event) => {
      const { minPrice, maxPrice } = event.detail || {};
      if (minPrice !== undefined || maxPrice !== undefined) {
        trackPriceFilter(minPrice, maxPrice);
      }
    };

    // Track brand filter interactions
    const handleBrandFilter = (event) => {
      const { brand } = event.detail || {};
      if (brand) {
        trackBrandFilter(brand);
      }
    };

    // Track category navigation
    const handleCategoryNavigation = (event) => {
      const { category, timeSpent } = event.detail || {};
      if (category) {
        pendingUpdatesRef.current.push({
          type: 'categoryEngagement',
          category,
          timeSpent: timeSpent || 0
        });
        
        // Clear existing timeout and set new one
        if (batchUpdateTimeoutRef.current) {
          clearTimeout(batchUpdateTimeoutRef.current);
        }
        batchUpdateTimeoutRef.current = setTimeout(batchUpdate, 2000);
      }
    };

    window.addEventListener('product:view', handleProductView);
    window.addEventListener('search:query', handleSearch);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('click', handleClick, true);
    window.addEventListener('price:filter', handlePriceFilter);
    window.addEventListener('brand:filter', handleBrandFilter);
    window.addEventListener('category:navigate', handleCategoryNavigation);

    return () => {
      window.removeEventListener('product:view', handleProductView);
      window.removeEventListener('search:query', handleSearch);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('click', handleClick, true);
      window.removeEventListener('price:filter', handlePriceFilter);
      window.removeEventListener('brand:filter', handleBrandFilter);
      window.removeEventListener('category:navigate', handleCategoryNavigation);
      if (batchUpdateTimeoutRef.current) {
        clearTimeout(batchUpdateTimeoutRef.current);
      }
      batchUpdate();
    };
  }, [user, trackView, trackSearch, trackCategoryEngagement, trackPriceFilter, trackBrandFilter, trackClickPattern]);

  return <>{children}</>;
};

