# Planix

Planix is a comprehensive, multi-platform construction and project management system designed for contractors, site managers, and engineering teams. It integrates AI-powered project estimation, real-time worker attendance tracking, and cross-platform communication across mobile, desktop, and web environments.

## Architecture & Core Components

The repository is organized into three primary layers:

### 1. Backend REST API (`api.py` & `db/`)
* **Framework:** FastAPI with Uvicorn.
* **Database Layer:** Dual-support storage engine (`db/database.py`) supporting live PostgreSQL deployments (via `psycopg2`) with automatic fallback to local SQLite (`data.db`) for isolated development.
* **Security & Auth:** Custom JWT session management, secure PBKDF2 password hashing with per-user salt, and HMAC-verified one-time password (OTP) verification. Includes in-memory rate limiting and production HTTPS enforcement.
* **AI Estimation Engine:** Integrated with Google Gemini API to generate detailed material requirements, cost ranges, and workforce breakdowns from natural language project descriptions.

### 2. Mobile Client (`mobile-app/`)
* **Framework:** React Native with Expo SDK 54.
* **State & Caching:** Resilient offline caching (`fetchWithCache`) utilizing `AsyncStorage` and `SecureStore` to ensure field availability in low-connectivity construction zones.
* **Key Features:**
  * **Global Worker & Team Management:** Consolidated multi-project workforce tracking (`TeamScreen.js`).
  * **Native SMS Announcements:** Direct device-level SMS broadcasting to assigned site workers (`expo-sms`).
  * **Interactive Estimations:** Mobile interface for generating and saving AI construction estimates.
  * **PDF Export & Reports:** Client-side generation of structured project reports and cost breakdowns (`pdfExporter.js`).

### 3. Desktop Client (`ui/`)
* **Framework:** PySide6 (Qt for Python).
* **Key Features:** Native desktop management console with customizable theming (`styles/theme.py`), interactive project scheduling calendar (`calendar_view.py`), and desktop estimation wizard (`estimation_view.py`).

---

## Getting Started

### Prerequisites
* Python 3.10+
* Node.js 18+ and npm
* Expo CLI (`npm install -g expo-cli`)

### Backend Setup

1. Create and activate a Python virtual environment:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   ```

2. Install backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Configure environment variables by copying `.env.example`:
   ```bash
   cp .env.example .env
   ```
   *Modify `JWT_SECRET_KEY` and `GEMINI_API_KEY` with your respective credentials. If `DATABASE_URL` is omitted, the application will automatically initialize a local SQLite database (`data.db`).*

4. Start the API server:
   ```bash
   uvicorn api:app --reload
   ```
   *To make the API accessible to physical mobile devices on your local network, start with `uvicorn api:app --host 0.0.0.0 --reload`.*

### Mobile Client Setup

1. Navigate to the mobile application directory and install dependencies:
   ```bash
   cd mobile-app
   npm install
   ```

2. Configure the local API point in `mobile-app/.env`:
   ```env
   EXPO_PUBLIC_API_URL=http://<your-local-ip>:8000
   ```

3. Launch the Expo development bundler:
   ```bash
   npm start
   ```

### Desktop Client Setup

Ensure your Python virtual environment is active and dependencies are installed, then launch the native desktop application from the project root:
```bash
python main.py
```

---

## Running Tests

Unit tests for authentication flows and estimation endpoints use isolated temporary databases and can be executed via `pytest`:

```bash
pytest tests/
```

---

## License

All rights reserved.
