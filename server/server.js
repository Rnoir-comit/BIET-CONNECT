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

let databaseConnection;
async function ensureDatabaseConnected() {
    if (databaseConnection) return databaseConnection;
    databaseConnection = connectDB().catch(error => {
        databaseConnection = null;
        throw error;
    });
    return databaseConnection;
}

// Middleware
app.use(cors());
app.use(express.json());

// Vercel health checks should work even when MongoDB is temporarily unavailable.
app.use(async (req, res, next) => {
    if (req.path === "/api/chat/health") return next();
    try {
        await ensureDatabaseConnected();
        next();
    } catch (error) {
        console.error("Database unavailable:", error.message);
        res.status(503).json({ error: "The database is temporarily unavailable." });
    }
});

// Routes
app.use("/api/students", studentRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/admins", adminRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/chat", chatRoutes);

app.get("/", (req, res) => {
    res.json({ message: "BIET CONNECT backend is running!" });
});

// Run the persistent listener and periodic notice sync only for local/server hosting.
// Vercel imports this app as a function and handles request lifecycle itself.
if (require.main === module) {
    ensureDatabaseConnected().then(() => {
        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });

        syncOfficialNotices()
            .then(result => console.log("Initial official notice sync:", result))
            .catch(error => console.error("Initial notice sync failed:", error.message));

        setInterval(() => {
            syncOfficialNotices()
                .then(result => console.log("Automatic notice sync:", result))
                .catch(error => console.error("Automatic notice sync failed:", error.message));
        }, 30 * 60 * 1000);
    }).catch(error => {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    });
}

module.exports = app;
