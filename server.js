// Vercel Express entry point.
// Keep an Express app in this root-level entry file so Vercel can detect and
// deploy the application as a Node.js function. The existing routes and
// middleware remain in ./server/server.
const express = require("express");
const app = express();

app.use(require("./server/server"));

module.exports = app;
