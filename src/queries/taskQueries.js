const pool = require("../config/db");

//SELECT ALL TASKS
const getAllTasks = async () => {
    const result = await pool.query(
        "SELECT * FROM workzzotask ORDER BY id ASC"
    );
    return result.rows;
};

//INSERT NEW TASK
const insertTask = async (task_name, description, assign_to) => {
    const result = await pool.query(
        `INSERT INTO workzzotask 
        (task_name, description, assign_to)
        VALUES ($1, $2, $3)
        RETURNING *`,
        [task_name, description, assign_to]
    )
    return result.rows[0];
};

module.exports = {
    getAllTasks,
    insertTask
};