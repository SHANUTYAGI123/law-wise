# LawWise ⚖️

**LawWise** is a full-stack digital legal consultation and case advisory platform. It connects clients with verified legal practitioners (advocates) while incorporating Gemini AI intelligence to analyze legal contracts, agreements, and case documents.

The platform supports advocate discovery, detailed advocate profiles with client ratings & feedback, slot booking, Razorpay payments (with test/sandbox simulation), real-time Socket.io chat & WebRTC rooms, official PDF legal opinions/invoices, and role-separated dashboards.

---

## 🌟 Key Features

### 👤 Strictly Separated Role-Based Portals
*   **Client Portal (`ClientDashboard` & Directory):** Browse verified advocates by practice area, language, or fee; view detailed advocate profiles & reviews; book consultation slots; complete payments; chat in real time; upload & analyze legal PDFs with AI; rate advocates; and delete cancelled consultations.
*   **Advocate Portal (`LawyerDashboard` & `LawyerHome`):** Dedicated pages for **Consultations** (categorized & priority-sorted), **Slots Publication** (publish/delete 30-min availability windows), **Chats**, and **My Profile**, plus live earnings tracking and digital legal opinion publishing.
*   **Admin Portal (`AdminDashboard`):** Dedicated **Advocates Verification** (`Pending`, `Approved`, `All`) and **Global Consultations** tabs with Bar Council license approvals/revocations, refund processing, and cancelled consultation cleanup.
*   **Interactive URLs & Auto-Sync:** Every tab, filter, chat, and modal syncs with hash URLs (`#/dashboard/...`, `#/home?lawyer=...`) and silently auto-syncs across open views without manual refreshes.

### 🧠 Gemini AI Legal Document Analyzer & Case Intake
*   **PDF Text Extraction:** Extracts text from contracts, notices, and legal agreements (PDFs) with low-memory parsing via `pypdf`.
*   **Structured Legal Analysis (`gemini-3.5-flash-lite`):** Generates executive summaries, risk severity levels, key clauses, standard practice benchmarks, and actionable next steps.
*   **AI Case Intake Analyzer:** Recommends the matching legal practice area from a client's case description and auto-filters the advocate directory.
*   **Interactive Document Assistant:** Context-aware chatbot allowing clients to ask questions about their uploaded legal documents.

### 💳 Secure Payments, Ratings & Slot Booking
*   **Razorpay Integration:** Order creation, HMAC-SHA256 signature verification, test/sandbox confirmation, and admin refunds.
*   **Slot Management:** Dynamic 30-minute advocate availability schedules with duplicate/double-booking prevention.
*   **Client Feedback & Ratings:** Clients who have paid for a consultation can rate advocates (1–5 stars) and leave written feedback, updating the advocate's live rating.

### 💬 Real-Time Consultations & Notifications
*   **Socket.io & WebRTC Rooms:** Real-time chat persisted in MongoDB with image attachment support.
*   **PDF Generation:** On-the-fly official digital legal opinions and fee invoices generated via `PDFKit`.
*   **Email Notifications:** Automated transactional emails via Gmail SMTP / Custom SMTP (Nodemailer), with console preview fallback when SMTP is unconfigured.

---

## 🛠️ Technology Stack

### Frontend
*   **Framework:** React 19, Vite
*   **Styling:** Custom Vanilla CSS (Responsive Navy & Gold Legal Aesthetic, Glassmorphism)
*   **Icons:** Lucide React
*   **Real-time Communication:** Socket.io Client

### Backend
*   **Runtime:** Node.js, Express
*   **Database:** MongoDB (Local or MongoDB Atlas) with Mongoose ODM
*   **Authentication:** JWT (`jsonwebtoken`) + `bcryptjs`
*   **Real-time Communication:** Socket.io
*   **Payments:** Razorpay Node.js SDK
*   **Storage:** Cloudinary API (optional, falls back to local disk `/uploads`)
*   **Emails:** Nodemailer (Gmail SMTP / Custom SMTP / Console Mock)
*   **Document Generation:** PDFKit

### AI Service
*   **Framework:** FastAPI, Python 3
*   **Server:** Uvicorn
*   **Parsing:** `pypdf` (PDF text extraction)
*   **Client:** HTTPX (Asynchronous REST client)
*   **LLM API:** Google Gemini API (`gemini-3.5-flash-lite`)

---

## 📁 Repository Structure

```text
law-wise/
├── frontend/                 # React (Vite) App
│   ├── src/
│   │   ├── components/       # Navbar, LawyerCard, ChatRoom, Modal
│   │   ├── pages/            # Home, ClientDashboard, LawyerDashboard, LawyerHome, AdminDashboard, LoginRegister, LegalPages
│   │   ├── utils/            # urlState.js, curatedErrors.js
│   │   └── App.jsx           # Hash routing and AuthContext
├── backend/                  # Express API Server
│   ├── models/               # Mongoose schemas (User, Appointment, Slot, Report, LegalOpinion, Message, Review)
│   ├── middleware/           # JWT auth & role authorization
│   ├── routes/               # authRoutes, lawyerRoutes, appointmentRoutes, slotRoutes, paymentRoutes, reportRoutes
│   ├── services/             # storageService, emailService, pdfService, aiService
│   ├── seed_lawyers.js       # Seeds demo lawyers, slots, client, and admin
│   ├── view_db.js            # Prints MongoDB collection summaries
│   └── server.js             # Express + Socket.io server entry point
└── ai-service/               # Python FastAPI AI Microservice
    ├── main.py               # /health, /analyze, /chat endpoints
    ├── test_ai_service.py    # FastAPI unit tests
    └── requirements.txt      # Python dependencies
```

---

## 🚀 Setup & Installation

### 📋 Prerequisites
*   Node.js (v18+) & npm
*   Python 3.8+ & pip
*   MongoDB (Local or MongoDB Atlas)
*   Razorpay developer account credentials (optional — falls back to mock sandbox)
*   Gemini API Key (optional — falls back to mock/keyword mode)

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
4.  Configure environment variables in `ai-service/.env`:
    ```env
    GEMINI_API_KEY=your_gemini_api_key_here
    GEMINI_MODEL=gemini-3.5-flash-lite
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
3.  Configure variables in `backend/.env`:
    ```env
    PORT=5050
    NODE_ENV=development
    MONGODB_URI=mongodb://127.0.0.1:27017/lawwise
    JWT_SECRET=your_jwt_secret_here
    ADMIN_SECRET_KEY=your_secure_admin_passcode_here

    # Razorpay Credentials (Optional - falls back to mock sandbox)
    RAZORPAY_KEY_ID=rzp_test_...
    RAZORPAY_KEY_SECRET=your_razorpay_secret

    # AI Service & Gemini
    AI_SERVICE_URL=http://localhost:8000
    GEMINI_API_KEY=your_gemini_api_key_here
    GEMINI_MODEL=gemini-3.5-flash-lite

    # Email Configuration (Optional - falls back to console mock)
    GMAIL_USER=your_gmail@gmail.com
    GMAIL_APP_PASSWORD=your_app_password
    ```
4.  Seed initial demo lawyers, slots, client, and admin (optional):
    ```bash
    npm run seed
    ```
5.  Launch the backend server:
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
3.  Configure `frontend/.env`:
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

## 🧪 Running Tests

```bash
# Backend tests
cd backend && npm test

# AI service tests
cd ai-service && ./venv/bin/python -m unittest test_ai_service.py

# Frontend production build check
cd frontend && npm run build
```

---

## 🔒 Security & Legal Disclaimers
*   **Informational AI Diagnostics:** The AI microservice parses legal documents for educational and informational purposes. The output is not a replacement for formal legal counsel.
*   **Attorney-Client Privilege:** Case documents and consultation chats are access-controlled per user/advocate assignment.

---

## 📄 License
Distributed under the MIT License.
