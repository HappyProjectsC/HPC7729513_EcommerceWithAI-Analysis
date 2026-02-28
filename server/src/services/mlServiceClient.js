import axios from 'axios';

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

export class MLServiceClient {
  static async generateProductContent(productIntro, category = '', brand = '', price = 0) {
    try {
      const response = await axios.post(
        `${ML_SERVICE_URL}/api/generate/product-content`,
        {
          productIntro,
          category,
          brand,
          price,
        },
        {
          timeout: 30000,
        }
      );

      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(`ML Service error: ${error.response.data.detail || error.response.statusText}`);
      } else if (error.request) {
        throw new Error('ML Service is not available');
      } else {
        throw new Error(`Error: ${error.message}`);
      }
    }
  }

  static async healthCheck() {
    try {
      const response = await axios.get(`${ML_SERVICE_URL}/api/health`, {
        timeout: 5000,
      });
      return response.data;
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }
}



