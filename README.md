# Nivasa Hub 🎓🏠

> **Verified Student & Faculty Accommodation Platform**
> A full-stack web platform connecting university students and faculty with verified rooms, flats, and PG accommodations within walking distance of campuses — free of broker deductions, fraudulent ads, or hidden markups.

---

## 📌 1. Project Overview & Problem Statement

College students and faculty members across India face significant friction when seeking housing near universities:
- **Broker Exploitation**: Middlemen often charge 1–2 months of rent in non-refundable commission fees.
- **Fraudulent & Outdated Listings**: Generic portals advertise unavailable or misrepresented rooms with stock photos.
- **Distance Disconnect**: Listings frequently state "near campus" while being several kilometers away, incurring daily commute stress.
- **Verification Vacuum**: Room owners lack easy ways to reach genuine students, and students lack verification mechanisms to guarantee landlord legitimacy.

**Nivasa Hub** solves this through a dedicated, role-aware platform designed specifically for higher-education communities. It features role-segregated workflows, institutional credentials, administrator moderation, transparent pricing, distance filters, and secure database-backed favorites.

---

## 👥 2. Features by User Role

### 🎓 Students & 👨‍🏫 Faculty
- **Campus Proximity Discovery**: Search and filter accommodations by college, city, property type (single room, shared room, flat, PG/hostel), rent range, and furnishing status.
- **Role-Aware Filters**: Filter listings specifically designated for `student_only`, `teacher_only`, or open to `any`.
- **Database-Backed Favorites**: Bookmark and remove preferred accommodations with real-time MySQL persistence (`saved_properties` table).
- **Graceful Unauthenticated Experience**: Non-logged-in visitors can browse listings; saving a property prompts account creation or login rather than losing data silently.
- **Direct Landlord Contact**: View verified landlord name, business name, and contact number directly on approved property detail modals without intermediary brokers.

### 🏢 Room Owners / Landlords
- **Listing Management Dashboard**: Overview of active, pending, and total accommodations with live metrics.
- **Listing Creation**: Add new listings with photos, rents, security deposits, exact addresses, and house rules.
- **Strict Moderation Lifecycle**: New listings automatically enter `pending` status until approved by campus administrators.
- **Safety Policy for Edits**: Editing core listing details automatically resets the status to `pending` for re-verification, preventing bait-and-switch advertising.
- **Availability Toggles**: Toggle property status to `unavailable` when fully booked and reactivate to `pending` when vacancies arise.
- **Cascading Deletion**: Delete listings safely with transactional cascading of associated images and bookmarks.

### 🛡️ Campus Administrators
- **Administrative Moderation Dashboard**: Comprehensive statistics (total, pending, approved, rejected, unavailable listings).
- **Listing Review & Inspection**: Inspect comprehensive landlord identity details, contact numbers, and complete photo galleries before granting approval.
- **Approval / Rejection Controls**: One-click approval to publish to public search, or rejection with documented feedback.
- **Conflict-of-Interest Safeguard**: Backend logic strictly prevents administrators from moderating or approving listings that they personally own.
- **Isolated CLI Provisioning**: Admin accounts cannot be self-registered via public forms; they are bootstrapped via a protected CLI utility with bcrypt hashing.

---

## 🛠️ 3. Technology Stack

- **Frontend**:
  - React 18 (Hooks, Context API, stateful modal workflows)
  - React Router DOM v7 (Client-side routing with role-based Route Guards)
  - Vite 6 (Lightning-fast development and optimized production bundling)
  - Vanilla CSS Design System (Accessible contrast, vibrant midnight-navy `#080d1a` & teal `#14b8a6` theme, glassmorphism)
- **Backend**:
  - Node.js (v18+ or v20 LTS) & Express.js
  - RESTful architecture with JSON response envelopes
  - Authentication: JSON Web Tokens (JWT) stored in HTTP-Only, SameSite, Secure cookies
  - Password Security: `bcryptjs` (salt rounds: 10)
  - Middleware: CORS with origin validation, `cookie-parser`, `express-rate-limit`, central error handler
- **Database**:
  - MySQL 8.0+ / MariaDB 10.5+
  - Connection pooling via `mysql2/promise` with auto-reconnect and health checks
  - Fully normalized relational schema (10 tables with foreign keys and cascade rules)

---

## 🏛️ 4. System Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Vite React Client                    │
│      (Public Landing, Student & Owner Dashboards,      │
│          Admin Moderation, Auth & Favourites)          │
└───────────────────────────┬────────────────────────────┘
                            │
               HTTPS / JSON REST API / Cookies
                            │
┌───────────────────────────▼────────────────────────────┐
│                  Express.js Backend                    │
│  ├── /api/auth             (Register, Login, Me)       │
│  ├── /api/properties       (Public & Owner Listings)   │
│  ├── /api/saved-properties (Database Bookmarks)        │
│  ├── /api/admin            (Moderation & Stats)        │
│  └── /api/health           (Uptime & DB Probes)        │
└───────────────────────────┬────────────────────────────┘
                            │ Parameterized SQL
                            │ Connection Pool
┌───────────────────────────▼────────────────────────────┐
│               MySQL Relational Database                │
│       (users, colleges, properties, saved_properties,  │
│         property_images, reviews, enquiries, reports)  │
└────────────────────────────────────────────────────────┘
```

---

## 🗄️ 5. Database Setup (MySQL)

### Step 1: Create Database
Open MySQL CLI or your hosted MySQL dashboard (e.g., AWS RDS, PlanetScale, Aiven, Railway):

```sql
CREATE DATABASE IF NOT EXISTS nivasa_hub_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### Step 2: Initialize Schema
Import the relational schema file:

```bash
mysql -u <username> -p nivasa_hub_db < backend/database/schema.sql
```

The database initializes 10 tables:
1. `colleges`: Verified academic institutions, location coordinates, and campus pins.
2. `users`: Core identity table with roles (`student`, `teacher`, `room_owner`, `admin`) and bcrypt password hashes.
3. `student_teacher_profiles`: Academic department, college affiliation, and verification proofs.
4. `owner_profiles`: Landlord business name, alternate phone, and verification records.
5. `properties`: Rental units with status (`pending`, `approved`, `rejected`, `unavailable`) and rents.
6. `property_images`: Gallery images for properties with primary photo indicators.
7. `saved_properties`: User bookmarks with unique composite keys `(user_id, property_id)`.
8. `enquiries`: Direct inquiries between students/teachers and room owners.
9. `reviews`: Community ratings (1–5 stars) and comments.
10. `reports`: Moderation reports for fraud prevention.

---

## ⚙️ 6. Environment Variables Reference

Both frontend and backend include safe `.env.example` templates with placeholders. **Never commit real credentials or `.env` files to Git.**

### Backend (`backend/.env`)
```env
# Server Runtime
PORT=5001
NODE_ENV=production

# CORS Allowed Origins (Comma-separated for multiple origins)
CLIENT_URL=https://your-frontend-domain.com

# Authentication Security
JWT_SECRET=your_jwt_secret_minimum_32_characters_random_string
JWT_EXPIRES_IN=7d
COOKIE_NAME=nivasa_token

# Optional Cookie Overrides for Custom Domains / Cross-Origin Deployments:
# COOKIE_SAME_SITE=none # Use 'none' for cross-domain, 'lax' for same-domain
# COOKIE_SECURE=true    # Must be true when COOKIE_SAME_SITE=none
# COOKIE_DOMAIN=.yourdomain.com

# MySQL Database Connection (Provided by hosting platform)
DB_HOST=your_mysql_host.example.com
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=nivasa_hub_db
```

### Frontend (`frontend/.env`)
```env
# Frontend API Base URL (Must match your backend API endpoint)
VITE_API_BASE_URL=https://your-backend-api.com/api
VITE_APP_NAME=Nivasa Hub
```

---

## 💻 7. Local Development Setup

### 1. Clone & Install
```bash
git clone https://github.com/your-username/nivasa-hub.git
cd nivasa-hub

# Install all root, frontend, and backend dependencies
npm run install:all
```

### 2. Configure Environment Files
```bash
# Setup backend environment
cp backend/.env.example backend/.env

# Setup frontend environment (optional for local proxy)
cp frontend/.env.example frontend/.env
```
*Edit `backend/.env` with your local MySQL credentials.*

### 3. Run Development Servers
```bash
# Starts both Backend (:5001) and Frontend (:5173) concurrently
npm run dev
```

Or start individually:
```bash
# Backend only
npm run dev:backend

# Frontend only
npm run dev:frontend
```

---

## 🧪 8. Test & Production Build Commands

### Run Backend Automated Tests
The project uses the native Node.js test runner with zero extra testing dependencies:
```bash
npm test
# Or directly within backend:
npm --prefix backend test
```
*Executes all 239 automated tests covering unit validators, RBAC authorization, real MySQL persistence, moderation workflows, enquiries, reviews, reports, and direct image uploads.*

### Build Frontend for Production
```bash
npm run build
# Or directly within frontend:
npm --prefix frontend run build
```
*Outputs an optimized, minified production bundle in `frontend/dist/` ready for static deployment.*

---

## 📡 9. API Endpoint Overview

| Method | Endpoint | Access / Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api` | Public | System metadata and API route documentation |
| `GET` | `/api/health` | Public | Service uptime and MySQL connectivity probe |
| `POST` | `/api/auth/register` | Public (Rate-limited) | Register student, teacher, or room owner (admin role forbidden) |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate user and issue secure HTTP-Only cookie |
| `POST` | `/api/auth/logout` | Authenticated | Clears authentication session cookie |
| `GET` | `/api/auth/me` | Authenticated | Retrieve authenticated user profile and permissions |
| `GET` | `/api/users/profile` | Authenticated | Detailed user profile |
| `PUT` | `/api/users/profile` | Authenticated | Update permitted profile fields |
| `GET` | `/api/properties` | Public | Search and browse approved listings with filters & pagination |
| `GET` | `/api/properties/:id` | Public / Auth | Property details (approved public; pending visible to owner/admin) |
| `GET` | `/api/properties/owner/my-listings` | `room_owner` | Retrieve listings belonging to logged-in owner |
| `POST` | `/api/properties` | `room_owner` | Create new listing (starts as `pending`) |
| `PUT` | `/api/properties/:id` | `room_owner` | Edit listing (resets approved listings back to `pending`) |
| `PATCH` | `/api/properties/:id/status` | `room_owner` | Toggle status between `unavailable` and `pending` |
| `DELETE` | `/api/properties/:id` | `room_owner` | Delete owner listing (cascades images & saved bookmarks) |
| `GET` | `/api/properties/:id/images` | Public / Auth | Gallery images for a listing |
| `POST` | `/api/properties/:id/images` | `room_owner` | Upload up to 10 photos (5MB, JPEG/PNG/WebP magic byte verified) |
| `PATCH` | `/api/properties/:id/images/:imageId/primary` | `room_owner` | Set primary cover photo |
| `DELETE` | `/api/properties/:id/images/:imageId` | `room_owner` | Delete listing photo |
| `GET` | `/api/saved-properties/ids` | `student`, `teacher` | Return array of approved saved property IDs |
| `GET` | `/api/saved-properties` | `student`, `teacher` | Paginated list of user's saved, approved accommodations |
| `POST` | `/api/saved-properties/:propertyId` | `student`, `teacher` | Save an approved property to bookmarks (idempotent) |
| `DELETE` | `/api/saved-properties/:propertyId` | `student`, `teacher` | Remove property from user's bookmarks |
| `POST` | `/api/enquiries` | `student`, `teacher` | Submit in-app rental inquiry with anti-spam rate limiting |
| `GET` | `/api/enquiries/my` | `student`, `teacher` | Inquiries sent by student with status tracking |
| `GET` | `/api/enquiries/owner` | `room_owner` | Inquiries received by room owner for their accommodations |
| `PATCH` | `/api/enquiries/:id/respond` | `room_owner` | Landlord reply to inquiry message |
| `POST` | `/api/reviews` | `student`, `teacher` | Submit 1–5 star rating & verified feedback (1 per property) |
| `GET` | `/api/reviews/my` | `student`, `teacher` | Reviews authored by student/faculty member |
| `GET` | `/api/properties/owner/reviews` | `room_owner` | Tenant reviews across owner listings |
| `POST` | `/api/reports` | `student`, `teacher` | File grievance report (rate-limited, 5/15min) |
| `GET` | `/api/reports/me` | `student`, `teacher` | Grievance history and resolution tracking |
| `GET` | `/api/admin/properties` | `admin` | Paginated listing of all properties with moderation filters |
| `PATCH` | `/api/admin/properties/:id/status` | `admin` | Approve or reject listing (conflict-of-interest protected) |
| `GET` | `/api/admin/users` | `admin` | User directory with search and role/status filtering |
| `PATCH` | `/api/admin/users/:id/status` | `admin` | Activate or deactivate user accounts (self-lockout protected) |
| `GET` | `/api/admin/enquiries/stats` | `admin` | System-wide inquiry turnaround telemetry and response SLA |
| `GET` | `/api/admin/reviews` | `admin` | Platform reviews moderation desk |
| `PATCH` | `/api/admin/reviews/:id/moderation` | `admin` | Hide or restore flagged reviews |
| `GET` | `/api/admin/reports` | `admin` | Central grievance desk with status updates and resolution notes |

---

## 🔑 10. Admin Account Provisioning (Secure CLI)

Public registration strictly prohibits assigning the `admin` role. Administrator accounts must be created using the secure bootstrap CLI utility:

```bash
node backend/scripts/createAdmin.js "<Full Name>" "<Email>" "<Password>"
```

**Example:**
```bash
node backend/scripts/createAdmin.js "Campus Housing Admin" "admin@institution.edu" "SuperSecurePass123!"
```

- Enforces a minimum 8-character password.
- Cryptographically hashes the password with bcrypt prior to insertion.
- Sets `is_active = 1` and `is_verified = 1`.

---

## 🚀 11. Production Deployment Checklist

Follow this exact sequence when preparing and launching Nivasa Hub in production:

1. **Provision Hosted MySQL**:
   - Create a managed MySQL 8.0+ instance (e.g., PlanetScale, Railway, AWS RDS, Aiven).
   - Ensure the database character set is `utf8mb4`.
2. **Execute Schema Migration**:
   - Run `backend/database/schema.sql` against the production database.
   - Verify that all 10 tables are created with proper foreign keys and constraints.
3. **Deploy the Express Backend**:
   - Host on a Node.js-capable cloud platform (e.g., Render, Railway, AWS ECS, Fly.io).
   - Configure environment variables: `PORT`, `NODE_ENV=production`, `CLIENT_URL`, `JWT_SECRET`, `DB_*`.
   - Verify the health check at `/api/health` returns `status: ok` and `database.connected: true`.
4. **Deploy the React Frontend**:
   - Host on a static hosting platform (e.g., Vercel, Netlify, Cloudflare Pages).
   - Set build command: `npm run build`, output directory: `dist`.
   - Set environment variable `VITE_API_BASE_URL` pointing to the live backend `/api` endpoint.
5. **Configure HTTPS, CORS & Cookie Domains**:
   - Enforce HTTPS on both domains.
   - If deploying on the same domain or subdomains (e.g., `app.domain.com` and `api.domain.com`), set `COOKIE_SAME_SITE=lax` and `COOKIE_DOMAIN=.domain.com`.
   - If deploying cross-domain (e.g., `*.vercel.app` and `*.onrender.com`), set `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true`.
6. **Bootstrap Initial Administrator**:
   - Run `node backend/scripts/createAdmin.js` using SSH/console or one-off cloud job.
7. **Run Post-Deployment Smoke Tests**:
   - Test student registration and login.
   - Test landlord listing creation.
   - Test admin review and approval.
   - Test public search and bookmarking.

---

## 🔮 12. Production Storage Transition & Future Roadmap

- **Cloud Image Storage**: Stage 12 direct property photo uploads currently use the local file system provider (`backend/uploads/properties/`) with binary magic-byte inspection and UUID naming. For containerized cloud environments (e.g., Render, Railway, AWS ECS) with ephemeral disks, plug in Cloudinary or Cloudflare R2 / AWS S3 via the isolated `storageService.js` adapter.
- **Email Verification**: User registration activates accounts directly for demonstration purposes; production deployments should integrate SMTP/SendGrid/SES to verify student `.edu` institutional email addresses.
- **Direct Real-Time Chat**: Direct enquiries table is structured in the database; WebSocket / Socket.io integration can be added for live real-time messaging.
- **Payment & Rent Escrow**: Secure advance token payments via Razorpay / Stripe for holding deposits.

---

## 📄 Academic Project Notice
This project is developed for academic demonstration. All initial listings are sample listings. No private owner contact credentials or sensitive financial data are published without explicit authorization.
