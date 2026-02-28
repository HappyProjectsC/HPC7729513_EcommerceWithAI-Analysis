import { useEffect, useRef } from 'react';
import './LazyLoadTrigger.css';

export const LazyLoadTrigger = ({ onLoadMore, hasMore, loading }) => {
  const observerRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    // Don't set up observer if there's no more content or if currently loading
    if (!hasMore || loading) {
      if (observerRef.current && triggerRef.current) {
        observerRef.current.unobserve(triggerRef.current);
        observerRef.current = null;
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          onLoadMore();
        }
      },
      {
        rootMargin: '100px', // Start loading 100px before the trigger is visible
        threshold: 0.1,
      }
    );

    observerRef.current = observer;

    if (triggerRef.current) {
      observer.observe(triggerRef.current);
    }

    return () => {
      if (observerRef.current && triggerRef.current) {
        observerRef.current.unobserve(triggerRef.current);
      }
    };
  }, [hasMore, loading, onLoadMore]);

  // Don't render anything if there's no more content to load
  // Don't render if there's no more content or if loading state is invalid
  if (!hasMore || loading === undefined) return null;

  return (
    <div ref={triggerRef} className="lazy-load-trigger">
      {loading && (
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading more products...</p>
        </div>
      )}
    </div>
  );
};

