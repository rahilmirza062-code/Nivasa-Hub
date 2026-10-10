# Nivasa Hub — Project Overview

## 1. Problem Statement
Finding student and faculty accommodation near colleges is consistently plagued by:
- Unreliable and outdated listings with misleading photos.
- Exorbitant broker commissions and middleman fees.
- Lack of campus proximity indicators and verified commute distances.
- Security concerns for outstation students and female scholars.
- Lack of dedicated accommodations suited for professors and teaching staff.

**Nivasa Hub** solves this by establishing a dedicated, campus-centric housing discovery platform connecting verified students and teachers directly with trusted local property owners.

---

## 2. Platform Roles & Capabilities

| Role | Target Users | Key Capabilities |
| :--- | :--- | :--- |
| **Student** | Enrolled undergraduate and postgraduate college students | Search by college & distance, filter by rent/type/amenities, view verified photos, bookmark properties, send direct enquiries. |
| **Teacher** | College professors, lecturers, and academic staff | Filter for faculty-suitable accommodations (peaceful environments, furnished flats, single rooms), verify faculty affiliation, contact owners. |
| **Room Owner** | Local homeowners, PG operators, and landlords | List rooms/flats with detailed specs, photos, rent, and rules; manage incoming student/faculty enquiries; track listing status. |
| **Admin** | Campus coordinators and platform moderators | Review submitted listings (approve/reject), verify campus credentials, moderate user reviews, handle abuse reports. |

---

## 3. Technology Architecture

- **Frontend**: React 18+ powered by Vite (ESM), JavaScript, Vanilla CSS design system.
- **Backend**: Node.js runtime with Express.js REST API server.
- **Database**: MySQL 8.0+ relational database schema with strict foreign keys, indexing, and referential integrity.
- **Security**: Password hashing (bcrypt in future auth step), environment variables for secrets, CORS restriction, SQL injection prevention via parameterized queries (`mysql2/promise`).

---

## 4. Semester Project Implementation Roadmap

- **Step 1: Project Foundation & Landing Page** (Current)
  - Unified project structure, Express REST API boilerplate, health endpoints, MySQL schema design, responsive React landing page with demo data.
- **Step 2: Authentication & User Profiles**
  - JWT authentication, role-based access control (Student, Teacher, Owner, Admin), college selection, ID verification uploads.
- **Step 3: Property Listing & Management**
  - Owner listing submission, photo upload handling, admin approval workflow (pending -> approved -> rejected).
- **Step 4: Search, Proximity & Filtering**
  - Campus proximity calculation, multi-criteria filtering (rent, property type, furnishing, gender/rules).
- **Step 5: Enquiries & Saved Listings**
  - Direct student-to-owner messaging, saved property bookmarks, notification alerts.
- **Step 6: Reviews, Moderation & Reporting**
  - Peer reviews and ratings, community flagging and admin moderation queue.
