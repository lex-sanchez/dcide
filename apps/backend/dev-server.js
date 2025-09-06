// Simple development server for local testing
require('dotenv').config({ path: '.env.local' });

const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// Import the main API handler
const apiHandler = require('./api/index.ts');

// For development, we'll simulate the Vercel environment
const simulateVercelRequest = (req, res) => {
  // Transform Express req/res to match Vercel's format
  const vercelReq = {
    ...req,
    query: req.query,
    body: req.body,
    headers: req.headers,
    method: req.method,
    url: req.url
  };

  const vercelRes = {
    status: (code) => res.status(code),
    json: (data) => res.json(data),
    send: (data) => res.send(data),
    setHeader: (name, value) => res.setHeader(name, value),
    end: () => res.end()
  };

  return apiHandler.default(vercelReq, vercelRes);
};

// Use the API handler for all routes
app.use('/', simulateVercelRequest);

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🗳️  Vote endpoint: http://localhost:${PORT}/api/decisions/vote`);
});