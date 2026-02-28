/**
 * Smart Search Query Parser
 * Extracts price filters and keywords from natural language search queries
 */

/**
 * Parse a search query and extract price filters and cleaned search terms
 * @param {string} query - The search query to parse
 * @returns {Object} - { searchTerms: string, minPrice: number, maxPrice: number }
 */
export function parseSearchQuery(query) {
  if (!query || typeof query !== 'string') {
    return { searchTerms: '', minPrice: null, maxPrice: null };
  }

  let searchTerms = query.toLowerCase().trim();
  let minPrice = null;
  let maxPrice = null;

  // Price keywords mapping
  const priceKeywords = {
    cheap: { max: 500 },
    affordable: { max: 500 },
    budget: { max: 1000 },
    'low cost': { max: 500 },
    'low price': { max: 500 },
    inexpensive: { max: 500 },
    'mid-range': { min: 500, max: 2000 },
    'mid range': { min: 500, max: 2000 },
    moderate: { min: 500, max: 2000 },
    expensive: { min: 2000 },
    premium: { min: 2000 },
    luxury: { min: 5000 },
    'high-end': { min: 3000 },
    'high end': { min: 3000 },
  };

  // Check for price keywords
  for (const [keyword, priceRange] of Object.entries(priceKeywords)) {
    const regex = new RegExp(`\\b${keyword}\\b`, 'i');
    if (regex.test(searchTerms)) {
      if (priceRange.min !== undefined) minPrice = priceRange.min;
      if (priceRange.max !== undefined) maxPrice = priceRange.max;
      // Remove the keyword from search terms
      searchTerms = searchTerms.replace(regex, '').trim();
    }
  }

  // Pattern: "under X", "below X", "less than X", "< X"
  const underPatterns = [
    /(?:under|below|less\s+than|<)\s*(?:rs\.?|₹|\$)?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/gi,
  ];

  underPatterns.forEach(pattern => {
    const matches = searchTerms.match(pattern);
    if (matches) {
      matches.forEach(match => {
        const priceMatch = match.match(/(\d+(?:,\d{3})*(?:\.\d{2})?)/);
        if (priceMatch) {
          const price = parseFloat(priceMatch[1].replace(/,/g, ''));
          maxPrice = maxPrice === null ? price : Math.min(maxPrice, price);
        }
        // Remove this pattern from search terms
        searchTerms = searchTerms.replace(match, '').trim();
      });
    }
  });

  // Pattern: "above X", "over X", "more than X", "> X"
  const abovePatterns = [
    /(?:above|over|more\s+than|greater\s+than|>)\s*(?:rs\.?|₹|\$)?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/gi,
  ];

  abovePatterns.forEach(pattern => {
    const matches = searchTerms.match(pattern);
    if (matches) {
      matches.forEach(match => {
        const priceMatch = match.match(/(\d+(?:,\d{3})*(?:\.\d{2})?)/);
        if (priceMatch) {
          const price = parseFloat(priceMatch[1].replace(/,/g, ''));
          minPrice = minPrice === null ? price : Math.max(minPrice, price);
        }
        // Remove this pattern from search terms
        searchTerms = searchTerms.replace(match, '').trim();
      });
    }
  });

  // Pattern: "between X and Y", "from X to Y", "X-Y"
  const rangePatterns = [
    /(?:between|from)\s*(?:rs\.?|₹|\$)?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)\s*(?:and|to|-)\s*(?:rs\.?|₹|\$)?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/gi,
    /(\d+(?:,\d{3})*(?:\.\d{2})?)\s*-\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/g,
  ];

  rangePatterns.forEach(pattern => {
    const matches = searchTerms.match(pattern);
    if (matches) {
      matches.forEach(match => {
        const priceMatches = match.match(/(\d+(?:,\d{3})*(?:\.\d{2})?)/g);
        if (priceMatches && priceMatches.length >= 2) {
          const price1 = parseFloat(priceMatches[0].replace(/,/g, ''));
          const price2 = parseFloat(priceMatches[1].replace(/,/g, ''));
          minPrice = Math.min(price1, price2);
          maxPrice = Math.max(price1, price2);
        }
        // Remove this pattern from search terms
        searchTerms = searchTerms.replace(match, '').trim();
      });
    }
  });

  // Clean up multiple spaces and common connecting words
  searchTerms = searchTerms
    .replace(/\s+/g, ' ')
    .replace(/\b(for|with|at|in|on|the|a|an)\b/gi, ' ')
    .trim();

  return {
    searchTerms: searchTerms || null,
    minPrice,
    maxPrice,
  };
}

/**
 * Example usage and test cases
 */
export function testSearchParser() {
  const testCases = [
    'cheap mobile phones',
    'laptops under 1000',
    'premium headphones',
    'mobile phones under 1000',
    'affordable smartphones below 500',
    'expensive watches above 5000',
    'laptop between 500 and 2000',
    'budget gaming laptop',
    'phones under $1000',
    'cheap wireless earbuds',
  ];

  console.log('\n=== Search Parser Test Cases ===\n');
  testCases.forEach(query => {
    const result = parseSearchQuery(query);
    console.log(`Query: "${query}"`);
    console.log(`  → Search: "${result.searchTerms}"`);
    console.log(`  → Price: ${result.minPrice || '∞'} - ${result.maxPrice || '∞'}`);
    console.log('');
  });
}

// Uncomment to run tests:
// testSearchParser();


