# LawWise ⚖️

**LawWise** is a state-of-the-art, secure, full-stack digital legal consultation and case advisory platform. It bridges the gap between clients and verified legal practitioners (advocates) while incorporating advanced AI intelligence to analyze legal contracts, agreements, and case documents.

The platform supports booking availability slots, processing secure payments, consulting via real-time encrypted chat and audio/video, and generating official digital legal opinions.

---

## 🌟 Key Features

### 👤 Role-Based Dashboards
*   **Client Dashboard:** Browse verified advocates by practice area, book consultation slots, complete secure payments, engage in real-time consultations, upload/analyze legal documents with AI, and download official legal opinion PDFs.
*   **Lawyer Dashboard:** Set dynamic availability slots, review client case briefs and documents, join consultation rooms, and issue digital legal opinions with actionable steps.
*   **Admin Dashboard:** Platform-wide oversight of clients, lawyers, and consultations, including advocate Bar Council registration approvals and refund processing.

### 🧠 Gemini AI Legal Document Analyzer
*   **PDF Text Extraction:** Upload contracts, notices, and legal agreements (PDFs) with low-memory text extraction using `pypdf`.
*   **Structured Legal Analysis:** Evaluates documents to output structured executive summaries, risk severity levels, key clauses, standard practice benchmarks, and actionable next steps using Gemini 2.5 Flash.
*   **Smart Practice Area Routing:** Suggests specific legal practice areas (Corporate, Criminal, Family, IP, Real Estate, Tax) based on issues identified in documents.
*   **Client-Friendly Explanation:** Translates complex statutory jargon into warm, easily understandable guidance for clients.
*   **Interactive Document Assistant:** Context-aware chatbot allowing clients to ask direct questions about their uploaded contracts and documents.

### 💳 Secure Payments & Slot Booking
*   **Razorpay Integration:** Seamless checkout flow. Consultation slots are locked and activated only upon payment confirmation.
*   **Slot Management:** Dynamic advocate availability schedules that prevent double-booking.

### 💬 Real-Time Consultations
*   **Socket.io & WebRTC Rooms:** Instantly connect clients and lawyers when consultation slots begin. Secure chat history stored in MongoDB with attachment support.

### 📄 Digital Legal Opinions & Notifications
*   **PDF Generation:** Advocates generate official, digitally sealed legal opinions and fee invoices on-the-fly using `PDFKit`.
*   **Email Notifications:** Automated transactional email updates for registrations, approvals, booking confirmations, and legal opinion delivery via Resend and Nodemailer.

---

## 🛠️ Technology Stack

### Frontend
*   **Framework:** React 19, Vite (Fast build & HMR)
*   **Styling:** Custom Vanilla CSS (Responsive Design, Navy & Gold Legal Aesthetic, Glassmorphism)
*   **Icons:** Lucide React
*   **Communication:** Socket.io Client

### Backend
*   **Runtime:** Node.js, Express
*   **Database:** MongoDB, Mongoose ODM
*   **Real-time Communication:** Socket.io
*   **Payments:** Razorpay Node.js SDK
*   **Storage:** Cloudinary API (For document and profile storage)
*   **Emails:** Nodemailer & Resend SDK
*   **Document Generation:** PDFKit

### AI Service
*   **Framework:** FastAPI, Python 3
*   **Server:** Uvicorn
*   **Parsing:** pypdf (PDF text extraction)
*   **Client:** HTTPX (Asynchronous REST client)
*   **LLM API:** Google Gemini 2.5 Flash API (with Grok API fallbacks)

---

## 📁 Repository Structure

```text
LawWise/
├── frontend/             # React (Vite) App
│   ├── src/
│   │   ├── components/   # Reusable components (Navbar, LawyerCard, ChatRoom, Modal)
│   │   ├── pages/        # ClientDashboard, LawyerDashboard, AdminDashboard, Home, LoginRegister
│   │   └── App.jsx       # Routing and Client Context
├── backend/              # Express API Server
│   ├── models/           # Mongoose schemas (User, Appointment, Slot, Report, LegalOpinion, Message)
│   ├── routes/           # REST endpoints (authRoutes, lawyerRoutes, appointmentRoutes, slotRoutes, etc.)
│   ├── services/         # Cloudinary, Razorpay, PDFKit, AI, and Email services
│   └── server.js         # Socket.io connection and main server startup
└── ai-service/           # Python FastAPI AI Microservice
    ├── main.py           # Legal document analyzer and Chat endpoints
    └── requirements.txt  # Python package list
```

---

## 🚀 Setup & Installation

### 📋 Prerequisites
*   Node.js (v18+) & npm
*   Python 3.8+ & pip
*   MongoDB Instance (Local or Atlas)
*   Razorpay developer account credentials
*   Gemini API Key

---

### 1️⃣ AI Service Setup (Python)

1.  Navigate into `ai-service/`:
    ```bash
    cd ai-service
    ```
2.  Create and activate a virtual environment:
    ```bash
    python3 -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Configure environment variables in `.env`:
    ```env
    GEMINI_API_KEY=your_gemini_api_key_here
    PORT=8000
    ```
5.  Start the FastAPI server:
    ```bash
    uvicorn main:app --reload --port 8000
    ```

---

### 2️⃣ Backend Setup (Node.js)

1.  Navigate into `backend/`:
    ```bash
    cd ../backend
    ```
2.  Install packages:
    ```bash
    npm install
    ```
3.  Configure variables in `.env`:
    ```env
    PORT=5050
    MONGO_URI=mongodb://127.0.0.1:27017/lawwise
    JWT_SECRET=super_secret_key_lawwise_123!@#
    
    # Razorpay Credentials
    RAZORPAY_KEY_ID=rzp_test_...
    RAZORPAY_KEY_SECRET=your_razorpay_secret
    
    # Cloudinary Credentials (for document uploads)
    CLOUDINARY_CLOUD_NAME=your_cloud_name
    CLOUDINARY_API_KEY=your_cloudinary_key
    CLOUDINARY_API_SECRET=your_cloudinary_secret
    
    # AI Service URL
    AI_SERVICE_URL=http://localhost:8000
    
    # Resend Email Configuration (Optional - falls back to console mock)
    RESEND_API_KEY=re_...
    EMAIL_FROM=noreply@yourdomain.com
    ```
4.  Launch the backend server:
    ```bash
    npm run dev
    ```

---

### 3️⃣ Frontend Setup (Vite + React)

1.  Navigate into `frontend/`:
    ```bash
    cd ../frontend
    ```
2.  Install packages:
    ```bash
    npm install
    ```
3.  Configure `.env`:
    ```env
    VITE_API_URL=http://localhost:5050
    VITE_RAZORPAY_KEY_ID=rzp_test_...
    ```
4.  Start the frontend:
    ```bash
    npm run dev
    ```
    Open `http://localhost:5173` in your browser.

---

## 🔒 Security & Legal Disclaimers
*   **Informational AI Diagnostics:** The AI microservice parses legal documents for educational and informational purposes. The output is not a replacement for formal legal counsel.
*   **Attorney-Client Privilege:** All case documents and consultation chats are encrypted in transit and securely stored.

---

## 📄 License
Distributed under the MIT License.
