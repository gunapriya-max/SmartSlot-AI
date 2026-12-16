# SmartSlot AI – AI-Powered Intelligent Space Management, Occupancy Monitoring & Recommendation System

SmartSlot AI is a full-stack SaaS platform for smart campus space management, real-time AI occupancy monitoring, intelligent space recommendations, booking & approval workflows, consent-based face recognition, and utilization analytics.

---

## Main Features

- **Module 01 – Authentication & User Management:** JWT authentication, `bcrypt` password hashing, and Role-Based Access Control (`ADMIN`, `HOD`, `STAFF`).
- **Module 02 – Space & Infrastructure Management:** Register and manage classrooms, labs, and halls with capacities, facilities, and department-scoped permissions.
- **Module 03 – AI Camera & Occupancy Monitoring:** OpenCV + YOLOv8n/s live person detection, MJPEG streaming, WebSocket occupancy updates, and configurable overcrowding alerts.
- **Module 04 – Smart Space Recommendation:** Rule-based weighted scoring using capacity, mandatory facilities, live Module 03 occupancy, and Module 05 booking conflicts, plus alternative space suggestions.
- **Module 05 – Booking & Approval Management:** Booking requests, conflict prevention, transaction-locked Admin/HOD approvals, rejection reasons, and Daily/Weekly/Monthly calendar views.
- **Module 06 – Face Recognition & Unique User Identification:** Consent-based voluntary face registration and verification using OpenCV YuNet + SFace ONNX with Fernet-encrypted embeddings.
- **Module 07 – Advanced Dashboard & Analytics:** Role-based utilization metrics, Recharts visualizations, peak-hour analysis, rule-based smart insights, and CSV export.

---

## Technology Stack

- **Frontend:** React.js, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide Icons
- **Backend:** Python FastAPI, SQLAlchemy 2.0, Pydantic v2, Uvicorn
- **Database:** MySQL 8+ (via PyMySQL)
- **AI / Computer Vision:** OpenCV (`opencv-python`), Ultralytics YOLOv8 (`ultralytics`), YuNet & SFace ONNX
- **Security:** JWT (`python-jose`), `bcrypt` (`passlib`), Fernet (`cryptography`)

---

## Architecture

```text
SmartSlot_AI/
├── backend/          # FastAPI app, SQLAlchemy models, services, routers, scripts
├── frontend/         # React + Vite + Tailwind CSS SPA (with vercel.json)
├── docs/             # Architecture documentation
├── .gitignore        # Excludes .env, venv, node_modules, .vercel, models, logs
└── README.md
```

---

## Local Development Instructions

### 1. MySQL Setup
```sql
CREATE DATABASE smartslot_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'smartslot_user'@'localhost' IDENTIFIED BY 'your_strong_password';
GRANT ALL PRIVILEGES ON smartslot_ai.* TO 'smartslot_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Edit .env with your MySQL credentials and SECRET_KEY
python scripts/init_db.py
python scripts/create_admin.py --email admin@smartslot.edu --name "System Admin" --department "Administration"
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend Setup
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

---

## Deployment Architecture

- **Frontend (Vercel):** Deploy `frontend/` with `VITE_API_BASE_URL=https://your-backend-domain.com/api/v1`. `frontend/vercel.json` handles React Router SPA rewrites, and WebSockets automatically upgrade to `wss://`.
- **Backend (Render / Railway / VPS):** Deploy `backend/` with `CORS_ORIGINS` set to your Vercel production URL (e.g., `https://smartslot-ai.vercel.app`).

---

## Screenshots

- `[Screenshot Placeholder: Admin & Analytics Dashboard]`
- `[Screenshot Placeholder: Live AI Occupancy Monitoring]`
- `[Screenshot Placeholder: Smart Space Recommendation]`
- `[Screenshot Placeholder: Booking & Approval Calendar]`
