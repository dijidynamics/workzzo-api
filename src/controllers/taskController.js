//add here taskquerires from queries
const { getAllTasks, insertTask, insertAdmin, getAdminByEmail } = require("../queries/taskQueries");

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

// INSERT NEW ADMIN
const signupAdmin = async (req, res) => {
    try {

        const {
            username,
            password_hash,
            organization_name
        } = req.body;

        // CHECK REQUIRED FIELDS
        if (
            !username ||
            !password_hash ||
            !organization_name
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        // CALL INSERT QUERY
        const admin = await insertAdmin(
            username,
            password_hash,
            organization_name
        );

        // SUCCESS RESPONSE
        return res.status(201).json({
            success: true,
            message: "Admin created successfully",
            data: admin
        });

    } catch (error) {

        // DUPLICATE EMAIL
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Email already exists. Please try a different email."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create admin"
        });
    }
};


const loginAdmin = async (req, res) => {

    try {
        const { username, password_hash } = req.body;

        // CHECK REQUIRED FIELDS
        if (!username || !password_hash) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        // FIND ADMIN BY EMAIL
        const admin = await getAdminByEmail(username);

        // CHECK EMAIL
        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // LOCAL TESTING ONLY - CHECK PASSWORD
        if (admin.password_hash !== password_hash) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // LOGIN SUCCESS
        return res.status(200).json({
            success: true,
            message: "Login successful",
            user: {
                id: admin.id,
                username: admin.username,
                organization_name: admin.organization_name
            }
        });

    } catch (error) {

        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

// EXPORT FUNCTIONS
module.exports = {
    getTasks,
    createTask,
    signupAdmin,
    loginAdmin
};