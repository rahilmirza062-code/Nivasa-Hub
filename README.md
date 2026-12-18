URL:- *https://nivasanest.netlify.app*
# 🏠 Nivasa Hub – Student & Faculty Accommodation Platform

**Nivasa Hub** is a full-stack accommodation discovery platform designed to connect college students and faculty members with property owners. It simplifies the process of finding suitable rooms, PGs, hostels, and shared accommodations near educational institutions.

The platform provides a centralized system where students and teachers can search for accommodation, compare properties, save listings, contact property owners, submit reviews, and report issues. Property owners can manage their listings and enquiries, while administrators oversee platform activities and moderate property submissions.

**Live Website:** https://nivasanest.netlify.app

**Backend API:** https://nivasa-hub-backend.onrender.com

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Objectives](#-objectives)
3. [Key Features](#-key-features)
4. [User Roles](#-user-roles)
5. [Technology Stack](#-technology-stack)
6. [System Architecture](#-system-architecture)
7. [Database Design](#-database-design)
8. [API Modules](#-api-modules)
9. [Project Structure](#-project-structure)
10. [Installation and Setup](#-installation-and-setup)
11. [Testing](#-testing)
12. [Deployment](#-deployment)
13. [Current Limitations](#-current-limitations)
14. [Future Enhancements](#-future-enhancements)

---

## 📖 Project Overview

Finding affordable and suitable accommodation near colleges and universities can be challenging for students and faculty members.

Traditional accommodation searches often involve visiting multiple properties, depending on brokers, and communicating with different property owners without a centralized platform.

Nivasa Hub addresses these challenges by providing a digital accommodation marketplace with role-based access and administrator moderation.

The platform supports:

- Accommodation discovery and advanced property filtering.
- Property listing management for room owners.
- Direct communication between tenants and property owners.
- Property reviews and ratings.
- Saved accommodation listings.
- Grievance reporting and administrator moderation.

---

## 🎯 Objectives

- Develop a centralized accommodation discovery platform.
- Simplify the process of finding rooms, PGs, hostels, and shared flats.
- Connect students and faculty directly with property owners.
- Provide secure authentication and role-based authorization.
- Enable property owners to manage accommodation listings.
- Improve transparency through reviews, ratings, and grievance reporting.
- Maintain platform reliability through administrator moderation.

---

## ✨ Key Features

### 1. Accommodation Discovery
- Search properties by college, city, and location.
- Filter by property type, rent, deposit, and furnishing.
- Filter by occupancy type (single/shared).
- Search using food availability and amenities.
- View detailed property information and image galleries.

### 2. User Authentication
- Student and teacher registration.
- Property owner registration.
- Administrator login.
- Secure password hashing using bcrypt.
- JWT-based authentication.
- Role-based access control.

### 3. Property Management
- Create and edit accommodation listings.
- Upload multiple property images.
- Manage property availability.
- Delete existing listings.
- Submit listings for administrator approval.

### 4. Saved Properties
- Bookmark favourite accommodation listings.
- Access saved properties through the student dashboard.
- Synchronize saved properties with the backend.

### 5. Enquiry Management
- Send enquiries to property owners.
- Receive responses from owners.
- Track enquiry status.
- Allow owners to manage incoming enquiries.

### 6. Reviews and Ratings
- Submit property reviews.
- Provide ratings from 1 to 5 stars.
- Edit and delete personal reviews.
- Administrator review moderation.

### 7. Grievance Reporting
- Report property-related or general issues.
- Track submitted reports.
- Allow administrators to investigate, resolve, or dismiss reports.

### 8. Administrator Dashboard
- Monitor platform activities.
- Approve or reject property listings.
- Manage user accounts.
- Monitor enquiries.
- Moderate reviews.
- Handle grievance reports.

---

## 👥 User Roles

| User Role | Responsibilities |
|---|---|
| Student | Search accommodation, save properties, send enquiries, submit reviews and reports. |
| Teacher | Discover accommodation, save listings, contact owners, submit reviews and reports. |
| Room Owner | Register properties, upload photos, manage listings and respond to enquiries. |
| Administrator | Manage users, approve properties, moderate reviews and handle reports. |

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React.js 18 | User interface development |
| Vite 6 | Frontend build tool |
| JavaScript | Application logic |
| HTML5 | Web structure |
| CSS3 | Styling and responsive design |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | Server-side runtime |
| Express.js 4 | Backend framework |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Multer | Image upload handling |
| Express Validator | Input validation |
| Supertest | Backend API testing |

### Database and Storage

| Technology | Purpose |
|---|---|
| MySQL 8 / TiDB Cloud | Relational database |
| mysql2/promise | Database connectivity |
| Cloudinary | Production image storage |
| Local Disk Storage | Development image storage |

### Deployment and Tools

- Git and GitHub – Version control.
- Netlify – Frontend hosting.
- Render – Backend hosting.
- Cloudinary – Cloud image management.

---

## 🏗️ System Architecture

Nivasa Hub follows a modular full-stack architecture.

**Application Flow:**

```text
             USER
               |
               v
       REACT FRONTEND
          (Vite)
               |
               v
        API REQUESTS
               |
               v
       EXPRESS BACKEND
               |
       -----------------
       |       |       |
       v       v       v
    Routes  Middleware Controllers
                       |
                       v
                    Services
                       |
                       v
                  MySQL / TiDB
                       |
                       v
                  Cloudinary
                (Image Storage)
```

The backend follows a layered architecture:

`Server → App → Routes → Controllers → Validators → Services → Database`

This structure improves modularity, maintainability, and separation of responsibilities.

---

## 🗄️ Database Design

Nivasa Hub uses a relational database with 10 primary tables.

| Table | Description |
|---|---|
| colleges | Stores college and institution information. |
| users | Stores user credentials and role information. |
| student_teacher_profiles | Stores academic and faculty profile information. |
| owner_profiles | Stores property owner details. |
| properties | Stores accommodation listings. |
| property_images | Stores property image references. |
| saved_properties | Stores users' bookmarked properties. |
| enquiries | Stores communication between tenants and owners. |
| reviews | Stores property ratings and feedback. |
| reports | Stores user grievances and reports. |

**Database Relationships:**

- One user can have a student/teacher profile or owner profile.
- One property owner can create multiple properties.
- One property can contain multiple images.
- Users can save multiple properties.
- Users can submit reviews and enquiries.
- Administrators manage property approvals and reports.

Foreign keys, indexes, unique constraints, and cascading operations are used to maintain data integrity.

---

## 🔌 API Modules

The backend exposes RESTful API endpoints under `/api`.

| API Module | Main Functionality |
|---|---|
| `/api/auth` | Registration, login, logout and session management. |
| `/api/users` | User profile management. |
| `/api/properties` | Property creation, search, updates and deletion. |
| `/api/saved-properties` | Bookmark management. |
| `/api/enquiries` | Tenant-owner communication. |
| `/api/reviews` | Reviews and ratings. |
| `/api/reports` | Grievance submission and tracking. |
| `/api/admin` | Administrative operations and moderation. |

The API uses HTTP methods such as GET, POST, PUT, PATCH, and DELETE.

---

## 📁 Project Structure

```text
Nivasa-Hub/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── database/
│   │   ├── schema.sql
│   │   ├── seed_demo_listings.sql
│   │   └── migrations/
│   │
│   ├── scripts/
│   ├── tests/
│   └── package.json
│
├── docs/
├── package.json
├── .gitignore
└── README.md
```

---

## ⚙️ Installation and Setup

### Prerequisites

Install the following before running the project:

- Node.js (version 18 or above).
- npm.
- MySQL 8 or compatible TiDB database.
- Git.

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

```bash
cd Nivasa-Hub
```

### 2. Install Dependencies

Install root dependencies:

```bash
npm install
```

Install frontend dependencies:

```bash
npm --prefix frontend install
```

Install backend dependencies:

```bash
npm --prefix backend install
```

### 3. Configure Environment Variables

Create environment files using the provided examples:

- `backend/.env`
- `frontend/.env`

Configure the required database connection, JWT secret, frontend API URL, and Cloudinary credentials.

Refer to:

- `backend/.env.example`
- `frontend/.env.example`

**Important:** Never upload `.env` files, database passwords, API secrets, or private credentials to GitHub.

### 4. Configure the Database

1. Create your MySQL database.
2. Execute `backend/database/schema.sql`.
3. Configure database credentials in `backend/.env`.
4. Verify the database connection.

### 5. Start the Application

Start the backend:

```bash
npm --prefix backend run dev
```

Start the frontend in another terminal:

```bash
npm --prefix frontend run dev
```

The application will run using the local development URLs configured by the frontend and backend.

---

## 🧪 Testing

The backend uses Node.js built-in testing tools and Supertest.

**Latest recorded audit results:**

| Test Category | Result |
|---|---|
| Backend automated tests | 246 / 246 passed |
| Backend test suites | 6 |
| Frontend production build | Passed |
| Frontend automated tests | Not configured |

Run backend tests:

```bash
npm --prefix backend test
```

Build the frontend:

```bash
npm --prefix frontend run build
```

These results represent the recorded local audit, not a guarantee of current production functionality.

---

## ☁️ Deployment

Nivasa Hub uses the following deployment architecture:

| Component | Hosting Platform |
|---|---|
| Frontend | Netlify |
| Backend | Render |
| Database | TiDB Cloud |
| Image Storage | Cloudinary |

**Live Links:**

- Frontend: https://nivasanest.netlify.app
- Backend: https://nivasa-hub-backend.onrender.com
- API Health Check: https://nivasa-hub-backend.onrender.com/api/health

---

## ⚠️ Current Limitations

The following limitations were identified during the project audit:

- Production database cluster and database identity require further verification.
- Production currently returns zero approved property listings.
- Standalone property photo management has a frontend issue.
- Contact form submission is not connected to a backend service.
- Password reset and email verification are not implemented.
- College directory currently uses static suggestions.
- Frontend automated tests are not configured.
- Some responsive layouts and colour contrast issues need improvement.
- Additional security hardening and API rate limiting are required.

---

## 🚀 Future Enhancements

- Implement password recovery and email verification.
- Integrate a live college directory.
- Introduce interactive maps and location-based accommodation discovery.
- Add advanced property recommendations.
- Improve frontend testing using Vitest and React Testing Library.
- Implement URL-based navigation.
- Improve security with additional middleware and token revocation.
- Add structured property attributes such as bedrooms, bathrooms, amenities, and gender preferences.
- Improve performance through React lazy loading and code splitting.
- Enhance mobile responsiveness and accessibility.

---

## 📊 Project Status

Nivasa Hub has a developed frontend, modular backend, relational database, role-based authentication, and core accommodation management workflows.

The recorded local audit verified 246 backend tests and a successful frontend production build.

However, additional production database verification, security improvements, UI fixes, and live deployment testing are required before the platform can be considered fully production-ready.

---

**Nivasa Hub – Making Student Accommodation Discovery Simpler, Smarter, and More Accessible.**
