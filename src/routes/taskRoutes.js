const express = require("express");

const router = express.Router();

//Import tash controller
const { getTasks, createTask } = require("../controllers/taskController");


//GET ALL TASKS
router.get("/getalltasks", getTasks);

//Create
router.post("/inserttask", createTask);

module.exports = router;