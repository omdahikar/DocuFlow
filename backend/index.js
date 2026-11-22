const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const convertRouter = require("./routes/convert");
const mergeRouter = require("./routes/merge");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "OPTIONS"],
  exposedHeaders: ["Content-Disposition"],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/", (req, res) => {
  res.json({
    status: "DocuFlow Backend is running",
    version: "1.0.0",
    endpoints: ["/api/convert", "/api/merge"],
  });
});

app.get("/health", (req, res) => res.json({ status: "ok" }));

// Routes
app.use("/api/convert", convertRouter);
app.use("/api/merge", mergeRouter);

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`DocuFlow backend running on port ${PORT}`);
});

module.exports = app;
