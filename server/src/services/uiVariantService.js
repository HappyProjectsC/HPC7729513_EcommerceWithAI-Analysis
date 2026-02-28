import UIConfig from '../models/UIConfig.js';
import { v4 as uuidv4 } from 'uuid';

class UIVariantService {
  // Get active UI variant for a user
  static async getVariantForUser(userContext = {}) {
    try {
      const variants = await UIConfig.findMatchingVariants(userContext);
      
      if (variants.length === 0) {
        return await this.getDefaultVariant();
      }
      
      // Select variant based on weight
      return this.selectVariantByWeight(variants);
    } catch (error) {
      console.error('Error getting UI variant:', error);
      return this.getDefaultVariant();
    }
  }

  // Get default variant
  static async getDefaultVariant() {
    return {
      name: 'default',
      layout: {
        type: 'grid',
        grid: {
          columns: 4,
          gap: '1rem',
          cardVariant: 'standard'
        }
      },
      styling: {
        theme: {
          primaryColor: '#2563eb',
          secondaryColor: '#4f46e5',
          backgroundColor: '#ffffff',
          textColor: '#1f2937',
          borderRadius: '0.5rem',
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)'
        },
        typography: {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          baseSize: '16px',
          priceSize: '1.25rem',
          priceWeight: 'bold'
        }
      }
    };
  }

  // Select variant based on weight
  static selectVariantByWeight(variants) {
    const totalWeight = variants.reduce((sum, variant) => sum + (variant.weight || 1), 0);
    let random = Math.random() * totalWeight;
    
    for (const variant of variants) {
      random -= variant.weight || 1;
      if (random <= 0) {
        return variant;
      }
    }
    
    return variants[0];
  }

  // Apply variant to product data
  static applyVariantToProducts(products, variant) {
    if (!variant || !variant.pricing) return products;
    
    return products.map(product => {
      // Create a deep copy of the product
      const productCopy = JSON.parse(JSON.stringify(product));
      
      // Apply fake discounts if enabled
      if (variant.pricing.fakeDiscounts?.enabled) {
        const shouldApply = this.shouldApplyFakeDiscount(productCopy, variant);
        if (shouldApply) {
          const discount = this.calculateFakeDiscount(variant);
          productCopy.originalPrice = productCopy.price;
          productCopy.discountPercentage = discount;
          productCopy.price = Math.round(productCopy.price * (100 - discount) / 100 * 100) / 100;
          productCopy.hasDiscount = true;
        }
      }
      
      return productCopy;
    });
  }

  static shouldApplyFakeDiscount(product, variant) {
    const { fakeDiscounts } = variant.pricing;
    if (!fakeDiscounts?.enabled) return false;

    switch (fakeDiscounts.applyTo) {
      case 'all': return true;
      case 'selected_categories':
        return product.categories?.some(cat => fakeDiscounts.selectedCategories?.includes(cat));
      case 'selected_products':
        return fakeDiscounts.selectedProducts?.some(id => id.equals?.(product._id) || id === product._id?.toString());
      case 'random':
        return Math.random() * 100 <= (fakeDiscounts.randomPercentage || 20);
      default: return false;
    }
  }

  static calculateFakeDiscount(variant) {
    const { minPercentage = 10, maxPercentage = 30 } = variant.pricing.fakeDiscounts;
    return Math.floor(Math.random() * (maxPercentage - minPercentage + 1)) + minPercentage;
  }

  // Create sample variants (for initial setup)
  static async createSampleVariants() {
    const sampleVariants = [
      // Budget-conscious users
      {
        name: 'Budget Focus',
        description: 'For price-sensitive users',
        isActive: true,
        weight: 30,
        conditions: {
          userSegments: ['budget', 'exploratory'],
          priceSensitivity: ['high'],
          deviceTypes: ['mobile', 'desktop']
        },
        layout: {
          type: 'grid',
          grid: {
            columns: 2,
            cardVariant: 'minimal',
            gap: '0.75rem'
          }
        },
        styling: {
          theme: {
            primaryColor: '#10b981',
            secondaryColor: '#059669',
            backgroundColor: '#f9fafb'
          },
          typography: {
            priceSize: '1.5rem',
            priceWeight: 'bold',
            discountBadge: {
              show: true,
              position: 'top-right',
              style: 'percentage'
            }
          }
        },
        pricing: {
          showDiscounts: true,
          fakeDiscounts: {
            enabled: true,
            minPercentage: 15,
            maxPercentage: 40,
            applyTo: 'random',
            randomPercentage: 50
          },
          showYouSave: true
        },
        content: {
          showRatings: true,
          showStockStatus: true,
          highlightSavings: true,
          savingsText: 'Save {amount}%!'
        }
      },
      // Premium users
      {
        name: 'Premium Experience',
        description: 'For high-value customers',
        isActive: true,
        weight: 20,
        conditions: {
          userSegments: ['premium', 'active'],
          priceSensitivity: ['low'],
          deviceTypes: ['desktop', 'tablet']
        },
        layout: {
          type: 'featured',
          grid: {
            columns: 3,
            cardVariant: 'detailed',
            gap: '1.5rem'
          },
          featuredProduct: {
            position: 'top',
            maxItems: 3
          }
        },
        styling: {
          theme: {
            primaryColor: '#7c3aed',
            secondaryColor: '#5b21b6',
            backgroundColor: '#ffffff'
          },
          typography: {
            fontFamily: '"Inter", system-ui, sans-serif',
            priceSize: '1.25rem',
            priceWeight: 'semibold'
          },
          animations: {
            hoverEffect: 'scale',
            pageTransitions: true
          }
        },
        content: {
          showRatings: true,
          showQuickView: true,
          showWishlist: true,
          truncateDescription: false
        },
        specialOffers: {
          enabled: true,
          style: 'ribbon',
          position: 'top-right',
          content: 'Exclusive Offer',
          showCountdown: true
        }
      },
      // New users
      {
        name: 'New User Experience',
        description: 'For first-time visitors',
        isActive: true,
        weight: 50,
        conditions: {
          userSegments: ['new', 'guest'],
          deviceTypes: ['mobile', 'desktop', 'tablet']
        },
        layout: {
          type: 'carousel',
          grid: {
            columns: 1,
            cardVariant: 'standard',
            gap: '1rem'
          }
        },
        styling: {
          theme: {
            primaryColor: '#3b82f6',
            secondaryColor: '#2563eb',
            backgroundColor: '#f8fafc'
          },
          typography: {
            priceSize: '1.3rem',
            priceWeight: 'bold',
            discountBadge: {
              show: true,
              position: 'top-left',
              style: 'both'
            }
          }
        },
        pricing: {
          fakeDiscounts: {
            enabled: true,
            minPercentage: 20,
            maxPercentage: 35,
            applyTo: 'random',
            randomPercentage: 40
          },
          showYouSave: true
        },
        specialOffers: {
          enabled: true,
          style: 'banner',
          position: 'top',
          content: 'Welcome! Enjoy special discounts for new customers',
          showCountdown: true,
          countdownDuration: 172800 // 48 hours
        }
      }
    ];

    try {
      // Delete existing variants
      await UIConfig.deleteMany({});
      
      // Insert new variants
      const created = await UIConfig.insertMany(sampleVariants);
      console.log(`Created ${created.length} UI variants`);
      return created;
    } catch (error) {
      console.error('Error creating sample variants:', error);
      throw error;
    }
  }
}

export default UIVariantService;
