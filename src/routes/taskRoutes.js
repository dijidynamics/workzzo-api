const express = require("express");

const router = express.Router();

//Import tash controller
const { getTasks, createTask, signupAdmin, loginAdmin } = require("../controllers/taskController");


//GET ALL TASKS
router.get("/getalltasks", getTasks);

//Create
router.post("/inserttask", createTask);

//Create
router.post("/insertAdmin", signupAdmin);

router.post("/loginAdmin", loginAdmin);

module.exports = router;