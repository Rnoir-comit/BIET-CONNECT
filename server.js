// Vercel Express entry point for the BIET CONNECT website and API.
const express = require("express");
const path = require("path");
const app = express();

// Serve the single-file frontend at the public root URL.
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Keep all backend API routes available under /api.
app.use(require("./server/server"));

module.exports = app;
