const express = require("express");
const cors = require("cors");
const pool = require("./config/db");
const path = require("path");

const app = express();

// WorkZzo - Admin Email Verification Page
app.get("/verify-email", (req, res) => {
    res.sendFile(
        path.join(__dirname, "views", "verify-email.html")
    );
});

//Middleware
app.use(cors());
app.use(express.json());

const taskRoutes = require("./routes/taskRoutes");
app.use("/api/tasks", taskRoutes);

//Test API
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "WorkZzo API is running!"
    });
});

module.exports = app;