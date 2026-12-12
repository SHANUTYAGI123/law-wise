import os
import json
import logging
from typing import Optional, List
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pypdf import PdfReader
from pypdf.errors import PdfStreamError
import httpx

# Load .env file if present
_env_path = os.path.join(os.path.dirname(__file__), ".env")
if os.path.exists(_env_path):
    with open(_env_path, "r", encoding="utf-8") as _f:
        for _line in _f:
            _line = _line.strip()
            if _line and not _line.startswith("#") and "=" in _line:
                _k, _v = _line.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip())

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("ai-service")

app = FastAPI(
    title="LawWise AI Service",
    description="Lightweight legal document analyzer and case chat service using Gemini API."
)

# Enable CORS for frontend and gateway
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Fetch Gemini API Key
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
if not GEMINI_API_KEY:
    GEMINI_API_KEY = os.getenv("GROK_API_KEY", "")

is_configured = bool(GEMINI_API_KEY)
if is_configured:
    logger.info("Gemini API key configured successfully.")
else:
    logger.warning("GEMINI_API_KEY / GROK_API_KEY environment variable is not set. Running in MOCK mode.")

# Configurable model & timeout settings
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_TIMEOUT_SECONDS = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "45.0"))

# Pydantic schema validation for chat endpoint with bounds
class ChatRequest(BaseModel):
    report_text: str = Field(..., max_length=50000)
    question: str = Field(..., min_length=1, max_length=2000)

async def call_gemini_api(
    prompt: str,
    system_instruction: Optional[str] = None,
    json_mode: bool = False
) -> str:
    """Makes a direct REST call to the Gemini API using httpx with configurable timeout."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ]
    }
    
    if system_instruction:
        payload["systemInstruction"] = {
            "parts": [
                {"text": system_instruction}
            ]
        }
        
    if json_mode:
        payload["generationConfig"] = {
            "responseMimeType": "application/json"
        }
        
    headers = {"Content-Type": "application/json"}
    
    async with httpx.AsyncClient(timeout=GEMINI_TIMEOUT_SECONDS) as httpx_client:
        logger.info(f"Posting request to Gemini API (json_mode={json_mode}, timeout={GEMINI_TIMEOUT_SECONDS}s)...")
        try:
            response = await httpx_client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException:
            logger.error(f"Gemini API timed out after {GEMINI_TIMEOUT_SECONDS}s")
            raise HTTPException(status_code=504, detail=f"Gemini API timed out after {GEMINI_TIMEOUT_SECONDS}s.")
        except httpx.RequestError as exc:
            logger.error(f"Gemini API network error: {str(exc)}")
            raise HTTPException(status_code=502, detail=f"Gemini API connection error: {str(exc)}")
        
        if response.status_code != 200:
            error_detail = response.text
            logger.error(f"Gemini API returned status code {response.status_code}: {error_detail}")
            raise HTTPException(status_code=502, detail=f"Gemini API error ({response.status_code}): {error_detail}")
            
        res_json = response.json()
        try:
            text = res_json["candidates"][0]["content"]["parts"][0]["text"]
            return text.strip()
        except (KeyError, IndexError) as e:
            logger.error(f"Malformed Gemini response format: {res_json}")
            raise HTTPException(status_code=502, detail="Failed to parse output text from Gemini response structure.")

@app.get("/health")
def health_check():
    """Health status and configuration diagnostics."""
    return {
        "status": "healthy",
        "gemini_configured": is_configured or bool(os.getenv("GEMINI_API_KEY") or os.getenv("GROK_API_KEY")),
        "environment": "development" if not os.getenv("PORT") else "production"
    }

@app.post("/analyze")
async def analyze_report(file: UploadFile = File(...)):
    """
    Accepts legal document PDF file, extracts its text,
    calls Gemini API to retrieve a structured legal analysis, and returns it.
    """
    if not file.filename.lower().endswith('.pdf'):
        logger.error(f"Unsupported file type: {file.filename}")
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    extracted_text = ""
    try:
        # Extract text page-by-page using pypdf (low memory usage)
        logger.info(f"Extracting text from PDF file: {file.filename}")
        reader = PdfReader(file.file)
        for i, page in enumerate(reader.pages):
            page_text = page.extract_text()
            if page_text:
                extracted_text += f"--- Page {i+1} ---\n{page_text}\n"
    except Exception as e:
        logger.exception("Failed to parse PDF with pypdf")
        raise HTTPException(status_code=400, detail=f"Failed to extract text from PDF: The document may be corrupted, encrypted, or invalid ({str(e)}).")

    extracted_text = extracted_text.strip()
    if not extracted_text:
        logger.error("No extractable text found in the uploaded PDF.")
        raise HTTPException(status_code=400, detail="Uploaded PDF contains no extractable text. Scanned images are not supported.")

    if not GEMINI_API_KEY:
        logger.info("Gemini key not available in environment. Returning simulated mock analysis.")
        return {
            "summary": "Simulated analysis: Contract review reveals potential liability clauses and missing indemnification provisions.",
            "document_type": "Contract / Agreement",
            "severity": "low",
            "key_issues": [
                {
                    "finding": "Indemnification Clause",
                    "value": "Missing",
                    "legal_standard": "Standard inclusion in contracts",
                    "explanation": "The contract lacks an indemnification clause, which could expose one party to unreasonable liability in case of breach or third-party claims."
                },
                {
                    "finding": "Termination Provisions",
                    "value": "30-day notice only",
                    "legal_standard": "60-90 day notice typical",
                    "explanation": "The termination notice period is shorter than industry standard, which may not provide adequate time for transition."
                }
            ],
            "potential_issues": [
                "Missing Indemnification Provisions",
                "Inadequate Termination Notice Period"
            ],
            "recommended_practice_areas": [
                "General Practice",
                "Corporate Law"
            ],
            "next_steps": [
                "Consult with a General Practice lawyer to review the indemnification provisions.",
                "Negotiate extended termination notice periods (60-90 days recommended).",
                "Review liability caps and ensure adequate protection for all parties."
            ],
            "requires_urgent_attention": False,
            "urgent_reason": None,
            "client_friendly_explanation": "Your contract review indicates that most provisions are standard. The main areas for attention are the missing indemnification clause and a shorter-than-typical termination notice period. These are common issues that can typically be addressed through negotiation and contract amendments as advised by your lawyer.",
            "disclaimer": "This analysis is AI-generated and is for informational purposes only. It does not replace professional legal judgment. Please consult with a licensed attorney.",
            "extracted_text": extracted_text
        }

    # Prompt crafting for structured legal document insights
    prompt = f"""
    You are an expert legal document analyzer. Analyze the text extracted from a client's legal document and output a highly structured analysis in JSON format.
    
    Legal Document Extracted Text:
    ===
    {extracted_text}
    ===

    You must output a single valid JSON object containing exactly the following keys:
    - "summary": A short 1-2 sentence overview of the document's general findings/assessment.
    - "document_type": The type of legal document (e.g. "Contract", "Lease Agreement", "Court Filing", "Legal Notice", "Will/Trust").
    - "severity": The general legal urgency level. Must be exactly one of: "low", "medium", "high", or "critical".
    - "key_issues": A list of objects containing details of notable legal issues. Each object must have:
      - "finding": The legal issue or clause name.
      - "value": The current state or provision.
      - "legal_standard": The standard or recommended legal practice.
      - "explanation": A client-friendly explanation of what this issue means and why it needs attention.
    - "potential_issues": A list of strings listing legal risks or concerns flagged by the document analysis.
    - "recommended_practice_areas": A list of relevant practice areas the client should consult. Match these EXACTLY to any of:
      "General Practice", "Corporate Lawyer", "Criminal Lawyer", "Family Law", "Immigration Law", "Real Estate Law", "Intellectual Property".
    - "next_steps": A list of helpful, practical, and actionable next steps or recommendations.
    - "requires_urgent_attention": A boolean indicating if there is a severe legal risk requiring immediate attention.
    - "urgent_reason": A string detailing the reason for urgency if requires_urgent_attention is true, otherwise null.
    - "client_friendly_explanation": A warm, encouraging, easy-to-understand explanation of the overall findings in client-friendly terms, avoiding complex legal jargon.
    - "disclaimer": Standard legal disclaimer warning the client to seek professional legal counsel.

    CRITICAL RULES:
    1. Do not include markdown code block formatting (like ```json) or any conversational text before or after the JSON.
    2. Output must be raw valid JSON only.
    """

    try:
        analysis_json = await call_gemini_with_validation(prompt, tries=2)
        analysis_json["extracted_text"] = extracted_text
        return analysis_json
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to analyze legal document via Gemini")
        raise HTTPException(status_code=500, detail=f"Failed to analyze report: {str(e)}")

async def call_gemini_with_validation(prompt: str, tries: int = 2) -> dict:
    """Queries Gemini, attempts to parse and validate, retries once if json parsing fails."""
    system_instruction = "You are a legal document AI assistant that outputs structured findings strictly in JSON format. Do not write any markdown code blocks or explanations outside of the JSON."
    
    for attempt in range(tries):
        try:
            logger.info(f"Querying Gemini (attempt {attempt+1}/{tries})...")
            content = await call_gemini_api(
                prompt=prompt,
                system_instruction=system_instruction,
                json_mode=True
            )
            
            # Strip markdown formatting if the model returned it anyway
            if content.startswith("```"):
                lines = content.splitlines()
                if lines[0].startswith("```"):
                    lines = lines[1:]
                if lines[-1].startswith("```"):
                    lines = lines[:-1]
                content = "\n".join(lines).strip()
            
            # Attempt parsing
            parsed_data = json.loads(content)
            
            # Validation checks
            required_keys = ["summary", "document_type", "severity", "key_issues", "recommended_practice_areas", "client_friendly_explanation", "disclaimer"]
            for key in required_keys:
                if key not in parsed_data:
                    raise KeyError(f"Missing required key in JSON output: {key}")
            
            return parsed_data
        except HTTPException:
            # Re-raise HTTP exceptions (504 timeouts, 502 connection/Gemini errors) immediately without retrying
            raise
        except (json.JSONDecodeError, KeyError) as e:
            logger.warning(f"Failed to parse Gemini response on attempt {attempt+1}: {str(e)}")
            if attempt == tries - 1:
                raise HTTPException(status_code=502, detail=f"AI returned invalid or incomplete JSON structure: {str(e)}")
            prompt += f"\n\nERROR: Your previous response was invalid JSON or missed some fields. Ensure you output a valid JSON object with the following fields: summary, document_type, severity, key_issues (with finding, value, legal_standard, explanation), potential_issues, recommended_practice_areas, next_steps, requires_urgent_attention, urgent_reason, client_friendly_explanation, disclaimer."
        except Exception as e:
            logger.warning(f"Unexpected error in Gemini query attempt {attempt+1}: {str(e)}")
            if attempt == tries - 1:
                raise HTTPException(status_code=500, detail=f"AI query failed: {str(e)}")

@app.post("/chat")
async def chat_about_report(req: ChatRequest):
    """
    Processes client questions regarding their analyzed legal document text,
    returning context-aware legal explanations.
    """
    if not GEMINI_API_KEY:
        return {
            "answer": f"Mock Chat Response: Regarding your question about '{req.question}', based on the document analysis, the key provisions appear standard with some areas requiring attention. Please consult with a qualified lawyer for specific legal advice."
        }

    prompt = f"""
    The client is asking a question about their legal document.
    Below is the full text of the legal document:
    ===
    {req.report_text}
    ===

    Client's Question:
    "{req.question}"

    Provide a clear, reassuring, and highly accurate answer in simple, layman's terms. Emphasize the client's legal rights and protections.
    If the question is completely unrelated to the legal document or legal concerns, politely steer the conversation back to their legal document.
    Always append a small reminder that this is AI support and they should consult their lawyer for formal legal advice.
    """

    try:
        logger.info("Processing client chat query with Gemini...")
        answer = await call_gemini_api(
            prompt=prompt,
            system_instruction="You are a professional legal AI assistant helping clients understand their legal documents and case details."
        )
        return {"answer": answer}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to process chat query")
        raise HTTPException(status_code=500, detail=f"Failed to query AI assistant: {str(e)}")
