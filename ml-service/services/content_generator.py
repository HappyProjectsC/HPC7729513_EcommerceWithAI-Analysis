import os
import httpx
from typing import Dict, List

class ContentGenerator:
    def __init__(self):
        self.api_key = os.getenv("AI_API_KEY")
        self.api_url = os.getenv("AI_API_URL", "https://api.sambanova.ai/v1/chat/completions")
        self.model = os.getenv("AI_MODEL", "Meta-Llama-3.3-70B-Instruct")
        self.provider = os.getenv("AI_PROVIDER", "sambanova")
        
        if not self.api_key:
            raise ValueError("AI_API_KEY environment variable is not set")

    async def generate_content(
        self,
        product_intro: str,
        category: str = "",
        brand: str = "",
        price: float = 0.0
    ) -> Dict[str, any]:
        price_segment = self._determine_price_segment(price)
        
        system_prompt = """You are an expert e-commerce content writer specializing in product descriptions, titles, and marketing copy. 
Generate high-quality, SEO-optimized content that:
- Is compelling and conversion-focused
- Highlights key features and benefits
- Uses appropriate tone for the price segment
- Includes relevant tags for discoverability
- Aligns with e-commerce best practices
- Is structured and ready for immediate use in product listings

Return content in a structured format that can be directly used in an e-commerce platform."""

        user_prompt = f"""Generate complete product content based on the following information:

Product Introduction/Description: {product_intro}
Category: {category if category else 'Not specified'}
Brand: {brand if brand else 'Not specified'}
Price: ${price:.2f} ({price_segment} segment)

Generate:
1. A compelling, SEO-optimized product title (max 100 characters)
2. A detailed product description (3-5 paragraphs) that highlights features, benefits, and use cases
3. A list of 5-7 key features/benefits (bullet points)
4. Relevant tags/keywords (5-10 tags) for search and filtering
5. Marketing copy (1-2 sentences) optimized for the {price_segment} price segment

Format the response as JSON with the following structure:
{{
    "title": "Product title here",
    "description": "Full product description here",
    "features": ["feature 1", "feature 2", ...],
    "tags": ["tag1", "tag2", ...],
    "marketingCopy": "Marketing copy here"
}}"""

        try:
            headers = {
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}"
            }
            
            payload = {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                "temperature": 0.7,
                "max_tokens": 1500
            }
            
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    self.api_url,
                    headers=headers,
                    json=payload
                )
                response.raise_for_status()
                response_data = response.json()
                
                content_text = response_data["choices"][0]["message"]["content"].strip()
            
            import json
            try:
                content = json.loads(content_text)
            except json.JSONDecodeError:
                content = self._parse_content_from_text(content_text)

            return {
                "title": content.get("title", product_intro[:100]),
                "description": content.get("description", product_intro),
                "features": content.get("features", []),
                "tags": content.get("tags", []),
                "marketingCopy": content.get("marketingCopy", "")
            }
        except Exception as e:
            raise Exception(f"Error generating content: {str(e)}")

    def _determine_price_segment(self, price: float) -> str:
        if price < 50:
            return "budget"
        elif price < 200:
            return "mid-range"
        else:
            return "premium"

    def _parse_content_from_text(self, text: str) -> Dict:
        import re
        content = {}
        
        title_match = re.search(r'title["\']?\s*:\s*["\']([^"\']+)["\']', text, re.IGNORECASE)
        if title_match:
            content["title"] = title_match.group(1)
        
        desc_match = re.search(r'description["\']?\s*:\s*["\']([^"\']+)["\']', text, re.IGNORECASE | re.DOTALL)
        if desc_match:
            content["description"] = desc_match.group(1)
        
        features_match = re.search(r'features["\']?\s*:\s*\[(.*?)\]', text, re.IGNORECASE | re.DOTALL)
        if features_match:
            features_text = features_match.group(1)
            content["features"] = [f.strip().strip('"\'') for f in features_text.split(',')]
        
        tags_match = re.search(r'tags["\']?\s*:\s*\[(.*?)\]', text, re.IGNORECASE | re.DOTALL)
        if tags_match:
            tags_text = tags_match.group(1)
            content["tags"] = [t.strip().strip('"\'') for t in tags_text.split(',')]
        
        copy_match = re.search(r'marketingCopy["\']?\s*:\s*["\']([^"\']+)["\']', text, re.IGNORECASE)
        if copy_match:
            content["marketingCopy"] = copy_match.group(1)
        
        return content

