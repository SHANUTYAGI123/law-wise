import unittest
import io
import os
from fastapi.testclient import TestClient
from main import app, GEMINI_TIMEOUT_SECONDS

client = TestClient(app)

class TestAIService(unittest.TestCase):
    def test_timeout_configuration(self):
        """Verifies configurable timeout defaults to 45s."""
        self.assertGreaterEqual(GEMINI_TIMEOUT_SECONDS, 45.0)

    def test_health_check(self):
        """Verifies health check endpoint returns 200 and healthy status."""
        response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data.get("status"), "healthy")

    def test_reject_non_pdf(self):
        """Verifies upload of non-PDF extension is rejected with HTTP 400."""
        files = {"file": ("test.txt", b"plain text", "text/plain")}
        response = client.post("/analyze", files=files)
        self.assertEqual(response.status_code, 400)
        self.assertIn("Only PDF files are supported", response.json()["detail"])

    def test_reject_invalid_magic_bytes(self):
        """Verifies upload of non-PDF file renamed as .pdf is rejected with HTTP 400."""
        files = {"file": ("fake.pdf", b"NOT A VALID PDF FILE", "application/pdf")}
        response = client.post("/analyze", files=files)
        self.assertEqual(response.status_code, 400)
        detail = response.json()["detail"].lower()
        self.assertTrue("corrupted" in detail or "invalid" in detail)

    def test_reject_empty_or_scanned_pdf(self):
        """Verifies PDF without extractable text fails with HTTP 400 and clear extraction error."""
        # Minimal valid PDF structure with no text streams
        empty_pdf = (
            b"%PDF-1.4\n"
            b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
            b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n"
            b"xref\n0 4\n0000000000 65535 f \n0000000010 00000 n \n0000000060 00000 n \n0000000117 00000 n \n"
            b"trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF"
        )
        files = {"file": ("empty.pdf", empty_pdf, "application/pdf")}
        response = client.post("/analyze", files=files)
        self.assertEqual(response.status_code, 400)
        self.assertIn("no extractable text", response.json()["detail"])

    def test_chat_bounds_validation(self):
        """Verifies chat endpoint requires non-empty question and validates body."""
        response = client.post("/chat", json={"report_text": "sample text", "question": ""})
        self.assertEqual(response.status_code, 422) # Pydantic validation error

if __name__ == "__main__":
    unittest.main()
