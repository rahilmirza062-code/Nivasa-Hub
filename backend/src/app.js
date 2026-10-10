const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/apiRoutes');
const errorHandler = require('./middleware/errorHandler');
const notFoundHandler = require('./middleware/notFound');

const app = express();

// Allowed origins configured from environment variable
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

// CORS Middleware
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, postman) or matching frontend
    if (!origin || origin === clientUrl || origin.startsWith('http://localhost:')) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body Parsing Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api', apiRoutes);

// 404 Handler for undefined API routes
app.use(notFoundHandler);

// Central Error Handler
app.use(errorHandler);

module.exports = app;
