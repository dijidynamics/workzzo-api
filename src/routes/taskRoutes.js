const express = require("express");

const router = express.Router();

// IMPORT TASK CONTROLLERS
const {
    getTasks,
    createTask,
    signupAdmin,
    loginAdmin,
    checkSession,
    logoutAdmin
} = require("../controllers/taskController");


// GET ALL TASKS
router.get("/getalltasks", getTasks);


// CREATE TASK
router.post("/inserttask", createTask);


// ADMIN SIGNUP
router.post("/insertAdmin", signupAdmin);


// ADMIN LOGIN
router.post("/loginAdmin", loginAdmin);


// CHECK LOGIN SESSION
router.get("/checkSession", checkSession);


// LOGOUT ADMIN
router.post("/logoutAdmin", logoutAdmin);


module.exports = router;