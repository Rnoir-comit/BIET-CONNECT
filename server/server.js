const express = require("express");
const cors = require("cors");
require("dotenv").config({
    path: require("path").join(__dirname, ".env")
});
const connectDB = require("./config/db");

const { syncOfficialNotices } = require("./services/noticeSync");

const studentRoutes = require("./routes/students");
const noticeRoutes = require("./routes/notices");
const adminRoutes = require("./routes/admins");
const complaintRoutes = require("./routes/complaints");
const chatRoutes = require("./routes/chat");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/students", studentRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/admins", adminRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/chat", chatRoutes);

// Test route
app.get("/", (req, res) => {
    res.json({
        message: "BIET CONNECT backend is running!"
    });
});

// Chat API
app.post("/api/chat", (req, res) => {
    const { message, history } = req.body;

    if (!message || !message.trim()) {
        return res.status(400).json({
            answer: "Please enter a message.",
            sources: []
        });
    }

    const answer = `Your message received: ${message}. BIET CONNECT backend is working!`;

    res.json({
        answer: answer,
        sources: []
    });
});

// Start server and automatic notice syncing
connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });

    // First sync when server starts
    syncOfficialNotices()
        .then(result => {
            console.log("Initial official notice sync:", result);
        })
        .catch(error => {
            console.error("Initial notice sync failed:", error.message);
        });

    // Sync every 30 minutes
    setInterval(() => {
        syncOfficialNotices()
            .then(result => {
                console.log("Automatic notice sync:", result);
            })
            .catch(error => {
                console.error("Automatic notice sync failed:", error.message);
            });
    }, 30 * 60 * 1000);
});