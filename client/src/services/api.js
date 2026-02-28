import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Remove token but don't automatically redirect
      // Let components handle the error appropriately
      // This prevents automatic logout during checkout or other operations
      const token = localStorage.getItem('token');
      if (token) {
        localStorage.removeItem('token');
        // Dispatch a custom event that components can listen to
        window.dispatchEvent(new CustomEvent('auth:logout', { detail: { reason: 'unauthorized' } }));
      }
    }
    return Promise.reject(error);
  }
);

export default api;

