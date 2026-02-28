from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import os
from services.content_generator import ContentGenerator

load_dotenv()

app = FastAPI(title="E-commerce ML Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

content_generator = ContentGenerator()

class ProductContentRequest(BaseModel):
    productIntro: str
    category: str = ""
    brand: str = ""
    price: float = 0.0

class ProductContentResponse(BaseModel):
    title: str
    description: str
    features: list[str]
    tags: list[str]
    marketingCopy: str

@app.get("/api/health")
async def health():
    return {"status": "ok"}

@app.post("/api/generate/product-content", response_model=ProductContentResponse)
async def generate_product_content(request: ProductContentRequest):
    try:
        content = await content_generator.generate_content(
            product_intro=request.productIntro,
            category=request.category,
            brand=request.brand,
            price=request.price
        )
        return content
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)



