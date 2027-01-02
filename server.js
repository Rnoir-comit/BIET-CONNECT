// Vercel entry point: serve the redesigned frontend and the Express API.
const express = require("express");
const path = require("path");
const app = express();

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.use(require("./server/server"));

module.exports = app;
