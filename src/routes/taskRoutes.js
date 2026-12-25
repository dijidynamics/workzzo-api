const express = require("express");

const router = express.Router();

//Import tash controller
const { getTasks, createTask, signupAdmin } = require("../controllers/taskController");


//GET ALL TASKS
router.get("/getalltasks", getTasks);

//Create
router.post("/inserttask", createTask);

//Create
router.post("/insertAdmin", signupAdmin);

module.exports = router;