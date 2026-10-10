# Nivasa Hub 🎓🏠

> **Academic Capstone Semester Project**  
> A dedicated web platform connecting college students and teachers with verified rooms, flats, and PG accommodations near university campuses.

---

## 📌 Project Overview

**Nivasa Hub** eliminates middleman exploitation, fake property advertisements, and daily commute friction for the higher-education community. Students and faculty can discover accommodations within walking distance of campus, inspect verified photos and house amenities, review feedback from campus peers, and connect directly with local room owners without broker commissions.

### Core Personas
1. **Student**: Finds budget-friendly PGs, single rooms, or shared flats within walking distance of their college.
2. **Teacher / Faculty**: Finds peaceful, well-furnished apartments or single rooms suited for research and academic schedules.
3. **Room Owner**: Directly advertises available rental properties to college members with zero broker deductions.
4. **Admin**: Verifies campus credentials, approves property listings, moderates reviews, and manages reports.

---

## 🛠️ Technology Stack

- **Frontend**: React 18, Vite, JavaScript (ESM), Vanilla CSS design system (Navy `#080d1a` & Teal `#14b8a6` palette).
- **Backend**: Node.js, Express.js REST API.
- **Database**: MySQL 8.0+ (relational schema with foreign keys, indexes, and constraints).
- **Architecture**: Decoupled Client-Server REST architecture.
- **Version Control**: Git & GitHub.

---

## 📂 Project Folder Structure

```
nivasa-hub/
├── frontend/                       # Client React application
│   ├── public/                     # Static assets & favicon
│   ├── src/
│   │   ├── assets/                 # Brand illustrations & SVG assets
│   │   ├── components/             # Reusable UI components (Navbar, Hero, Cards, Modal)
│   │   ├── pages/                  # Route views (LandingPage, future routes)
│   │   ├── layouts/                # Shared layout templates
│   │   ├── services/               # REST API fetch client
│   │   ├── hooks/                  # Custom React hooks (useDebounce, etc.)
│   │   ├── utils/                  # Mock demo dataset & helper functions
│   │   ├── App.jsx                 # Main application component
│   │   ├── main.jsx                # React DOM root entry
│   │   └── index.css               # Midnight navy & vibrant teal CSS design tokens
│   ├── .env.example                # Safe environment variables template
│   ├── package.json                # Frontend dependencies & scripts
│   └── vite.config.js              # Vite server & proxy configuration
├── backend/                        # Express.js REST API server
│   ├── src/
│   │   ├── config/                 # Safe database pool & environment setup
│   │   ├── controllers/            # Request handlers (API meta, health checks)
│   │   ├── middleware/             # Central error handler & 404 handler
│   │   ├── routes/                 # REST API route declarations
│   │   ├── services/               # Domain business logic modules (future steps)
│   │   ├── validators/             # Request payload validation (future steps)
│   │   ├── app.js                  # Express middleware & router assembly
│   │   └── server.js               # HTTP listener with graceful DB connection test
│   ├── database/
│   │   └── schema.sql              # MySQL DDL relational schema definitions
│   ├── tests/                      # Automated API integration tests (supertest)
│   ├── .env.example                # Safe backend environment variables template
│   └── package.json                # Backend dependencies & scripts
├── docs/                           # Documentation
│   ├── project-overview.md         # Comprehensive problem statement & roadmap
│   └── api-plan.md                 # REST API endpoints & payload specifications
├── .gitignore                      # Git exclusion rules (node_modules, .env, dist)
├── .editorconfig                   # Consistent multi-editor formatting
├── package.json                    # Root workspace automation scripts
└── README.md                       # Main project documentation
```

---

## ⚡ Prerequisites

Make sure you have the following installed on your machine:
- **Node.js**: `v18.0.0` or higher (Recommended: `v20.x` or `v24.x`)
- **npm**: `v9.0.0` or higher
- **MySQL**: `v8.0+` (optional for Step 1 — backend operates gracefully in standalone mode if MySQL is not running)
- **Git**: `v2.30+`

---

## 🚀 Getting Started & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/nivasa-hub.git
cd nivasa-hub
```

### 2. Install Dependencies
You can install dependencies for root, backend, and frontend with a single command:
```bash
npm run install:all
```
*(Or install manually in each folder: `npm install`, `cd backend && npm install`, `cd ../frontend && npm install`)*

---

## ⚙️ Environment Configuration

Both frontend and backend include safe `.env.example` templates.

### Backend Configuration
Create a `.env` file inside the `backend/` directory:
```bash
cp backend/.env.example backend/.env
```
Default configuration values:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MySQL Credentials (Optional in Step 1)
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password_here
DB_NAME=nivasa_hub_db
```
> **Note**: In Step 1, the backend starts smoothly even if MySQL is offline or not configured. It issues a non-blocking warning without leaking credentials.

### Frontend Configuration
Create a `.env` file inside the `frontend/` directory (optional, defaults to proxy):
```bash
cp frontend/.env.example frontend/.env
```
Default values:
```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_APP_NAME=Nivasa Hub
```

---

## 🗄️ Database Setup (MySQL)

When ready to initialize your MySQL database:

1. Open MySQL CLI or MySQL Workbench:
```sql
CREATE DATABASE IF NOT EXISTS nivasa_hub_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. Execute the schema script:
```bash
mysql -u root -p nivasa_hub_db < backend/database/schema.sql
```

The schema creates 9 relational tables:
- `colleges`: Academic institutions and location pins.
- `users`: User accounts with roles (`student`, `teacher`, `room_owner`, `admin`).
- `student_teacher_profiles`: Academic department and verification proofs.
- `properties`: Rental accommodation listings with status (`pending`, `approved`, `rejected`, `unavailable`).
- `property_images`: Image gallery URLs for listings.
- `saved_properties`: Bookmarks/favorites.
- `enquiries`: Direct communication threads.
- `reviews`: Community ratings (1-5 stars) and comments.
- `reports`: Fraud/grievance moderation queue.

---

## 💻 Development Commands

From the **project root directory**:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs **both** Backend (`:5000`) and Frontend (`:5173`) concurrently |
| `npm run dev:frontend` | Starts only the Vite React frontend dev server |
| `npm run dev:backend` | Starts only the Express backend with hot reloading (`nodemon`) |
| `npm run build` | Builds the React frontend production bundle into `frontend/dist/` |
| `npm test` | Runs the automated API test suite (`backend/tests/api.test.js`) |

---

## 🧪 Testing the API

Run the automated backend test suite:
```bash
npm test
```
Or test via `curl` / browser:
- API Info: `http://localhost:5000/api`
- Health Check: `http://localhost:5000/api/health`

---

## 🌿 Git & GitHub Workflow

1. Always branch from `main`:
   ```bash
   git checkout -b feature/step-1-foundation
   ```
2. Verify environment files are ignored:
   ```bash
   git status
   # Ensure .env is NEVER staged
   ```
3. Commit with semantic messages:
   ```bash
   git add .
   git commit -m "feat: complete step 1 project foundation and landing page"
   ```
4. Push to remote repository:
   ```bash
   git push origin feature/step-1-foundation
   ```

---

## 📋 Roadmap Status

- [x] **Step 1: Project Foundation & Landing Page** (Completed)
- [ ] **Step 2: Authentication & User Profiles** (Next)
- [ ] **Step 3: Property Listing & Admin Verification**
- [ ] **Step 4: Live Search & Campus Proximity Engine**
- [ ] **Step 5: Direct Enquiries & Saved Bookmarks**
- [ ] **Step 6: Peer Reviews, Moderation & Reports**

---

## 📄 Academic Project Notice
This project is developed solely for academic demonstration. All property records displayed in Step 1 are sample mock listings. No real landlord contact numbers or personal information are published.
