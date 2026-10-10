# Nivasa Hub — REST API Specification & Plan

## 1. Architecture & Conventions
- **Base URL**: `http://localhost:5001/api`
- **Data Format**: `application/json`
- **Status Codes**:
  - `200 OK`: Request succeeded.
  - `201 Created`: Resource successfully created.
  - `400 Bad Request`: Validation failure or malformed payload.
  - `401 Unauthorized`: Authentication required or token invalid.
  - `403 Forbidden`: Insufficient permissions for user role.
  - `404 Not Found`: Target resource does not exist.
  - `500 Internal Server Error`: Unhandled server exception.

---

## 2. Standard Response Envelope
All API responses follow a uniform envelope:

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional descriptive status",
  "timestamp": "2026-10-10T12:00:00.000Z"
}
```

### Error Response
```json
{
  "success": false,
  "error": "ErrorType",
  "message": "Human-readable description of error",
  "timestamp": "2026-10-10T12:00:00.000Z"
}
```

---

## 3. Implemented Endpoints (Step 1)

### `GET /api`
Returns base API information, version, and active service links.
- **Access**: Public
- **Response**:
```json
{
  "success": true,
  "name": "Nivasa Hub API",
  "version": "1.0.0",
  "status": "active",
  "environment": "development",
  "endpoints": {
    "root": "/api",
    "health": "/api/health"
  }
}
```

### `GET /api/health`
Returns system uptime, environment, and MySQL database connectivity status.
- **Access**: Public
- **Response**:
```json
{
  "success": true,
  "status": "ok",
  "service": "nivasa-hub-backend",
  "uptimeSeconds": 142,
  "environment": "development",
  "database": {
    "connected": false,
    "message": "MySQL disconnected or not configured (operating in detached mode)"
  }
}
```

---

## 4. Planned Endpoints (Upcoming Steps)

### Step 2: Authentication & Profiles
- `POST /api/auth/register` — Create student, teacher, or room_owner account.
- `POST /api/auth/login` — Authenticate and receive JWT token.
- `GET /api/auth/me` — Retrieve current authenticated profile and roles.
- `PUT /api/users/profile` — Update academic details or contact information.

### Step 3: Properties & Verification
- `POST /api/properties` — Create a draft/pending property (Room Owners).
- `PUT /api/properties/:id` — Update property details or availability.
- `POST /api/properties/:id/images` — Upload listing photos.
- `GET /api/admin/properties/pending` — List properties awaiting admin verification.
- `PATCH /api/admin/properties/:id/status` — Approve or reject listing.

### Step 4: Search & Discovery
- `GET /api/colleges` — List colleges for campus autocomplete.
- `GET /api/properties` — Public search by `college_id`, `property_type`, `max_rent`, and `target_tenant`.
- `GET /api/properties/:id` — Get full property details, images, and owner contact (verified users only).

### Step 5: Enquiries & Bookmarks
- `POST /api/enquiries` — Send direct enquiry to room owner.
- `GET /api/enquiries/sent` — View student's sent enquiries.
- `GET /api/enquiries/received` — View owner's incoming enquiries.
- `POST /api/saved-properties/:propertyId` — Bookmark property.
- `GET /api/saved-properties` — List user's bookmarked properties.

### Step 6: Reviews & Moderation
- `POST /api/properties/:id/reviews` — Submit tenant review (1-5 stars).
- `POST /api/reports` — File fraud or violation report.
- `GET /api/admin/reports` — Admin view of pending reports.
