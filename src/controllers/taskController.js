//add here taskquerires from queries
const { getAllTasks, insertTask } = require("../queries/taskQueries");

//GET ALL TASKS
const getTasks = async (req, res) => {

    try {

        //call the query function
        const tasks = await getAllTasks();

        //send response to client
        res.status(200).json({
            success: true,
            message: "Tasks retrived successfully",
            data: tasks
        });
    } catch (error) {
        console.error("Get tasks error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to retrive tasks"
        });
    }
};


const createTask = async (req, res) => {
    try {
        const {task_name, description, assign_to } = req.body;

              if (!task_name || !assign_to) {
            return res.status(400).json({
                success: false,
                message: "Task name and assign to are required"
            });
        }

        const task = await insertTask(
            task_name,
            description,
            assign_to
        );

        res.status(201).json({
            success: true,
            message: "Task created successfully",
            data: task
        });

    } catch (error) {
        console.error("Create task error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to create task",
            error: error.message
            
        });
    }

};

// EXPORT FUNCTIONS
module.exports = {
    getTasks,
    createTask 
};