import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { PersonalizationProvider } from './components/personalization/PersonalizationProvider';
import { BehaviorTracker } from './components/personalization/BehaviorTracker';
import { PersonalizedLayout } from './components/layout/PersonalizedLayout';
import ErrorBoundary from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { ProductPage } from './pages/ProductPage';
import { LoginPage } from './pages/LoginPage';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { WishlistPage } from './pages/WishlistPage';
import { OrdersPage } from './pages/OrdersPage';

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <AuthProvider>
          <PersonalizationProvider>
            <BehaviorTracker>
              <Routes>
              <Route
                path="/admin"
                element={<AdminPage />}
              />
              <Route
                path="/login"
                element={<LoginPage />}
              />
              <Route
                path="/"
                element={
                  <PersonalizedLayout>
                    <HomePage />
                  </PersonalizedLayout>
                }
              />
              <Route
                path="/product/:id"
                element={
                  <PersonalizedLayout>
                    <ProductPage />
                  </PersonalizedLayout>
                }
              />
              <Route
                path="/cart"
                element={
                  <PersonalizedLayout>
                    <CartPage />
                  </PersonalizedLayout>
                }
              />
              <Route
                path="/wishlist"
                element={
                  <PersonalizedLayout>
                    <WishlistPage />
                  </PersonalizedLayout>
                }
              />
              <Route
                path="/orders"
                element={
                  <PersonalizedLayout>
                    <OrdersPage />
                  </PersonalizedLayout>
                }
              />
              </Routes>
            </BehaviorTracker>
          </PersonalizationProvider>
        </AuthProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;

