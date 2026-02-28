import os
from dotenv import load_dotenv

load_dotenv()

AI_API_KEY = os.getenv("AI_API_KEY")
AI_API_URL = os.getenv("AI_API_URL", "https://api.sambanova.ai/v1/chat/completions")
AI_MODEL = os.getenv("AI_MODEL", "Meta-Llama-3.3-70B-Instruct")
AI_PROVIDER = os.getenv("AI_PROVIDER", "sambanova")
PORT = int(os.getenv("PORT", 8000))

