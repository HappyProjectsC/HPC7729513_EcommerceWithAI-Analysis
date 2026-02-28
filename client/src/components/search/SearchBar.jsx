import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useUserBehavior } from '../../hooks/useUserBehavior';
import './SearchBar.css';

export const SearchBar = ({ placeholder = "Search products...", className = "" }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { trackSearch } = useUserBehavior();

  // Initialize from URL params
  useEffect(() => {
    const query = searchParams.get('search');
    if (query) {
      setSearchQuery(query);
    }
  }, [searchParams]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedQuery = searchQuery.trim();
    
    if (trimmedQuery) {
      console.log('[SearchBar] Searching for:', trimmedQuery);
      trackSearch(trimmedQuery);
      navigate(`/?search=${encodeURIComponent(trimmedQuery)}`);
    } else {
      console.log('[SearchBar] Clearing search');
      navigate('/');
    }
  };

  const handleChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleClear = () => {
    setSearchQuery('');
    console.log('[SearchBar] Search cleared');
    navigate('/');
  };

  return (
    <form className={`search-bar ${className}`} onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder={placeholder}
        value={searchQuery}
        onChange={handleChange}
        className="search-input"
      />
      {searchQuery && (
        <button 
          type="button" 
          onClick={handleClear}
          className="search-clear-button" 
          aria-label="Clear search"
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            padding: '0.5rem',
            fontSize: '1.2rem',
            color: '#999',
            transition: 'color 0.2s'
          }}
          onMouseOver={(e) => e.target.style.color = '#666'}
          onMouseOut={(e) => e.target.style.color = '#999'}
        >
          ✕
        </button>
      )}
      <button type="submit" className="search-button" aria-label="Search">
        🔍
      </button>
    </form>
  );
};

