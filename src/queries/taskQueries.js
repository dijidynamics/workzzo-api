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

//INSERT NEW ADMIN
const insertAdmin = async (
    username,
    password_hash,
    organization_name ) => {
        const result = await pool.query(
            `INSERT INTO workzzoadmin
            (username, password_hash, organization_name)
            VALUES ($1, $2, $3)
            RETURNING id, username, organization_name, created_at`,
            [username, password_hash, organization_name]
        );
        return result.rows[0];
    };


// check login details
const getAdminByEmail = async (username) => {

    const result = await pool.query(
        `SELECT id, username, password_hash, organization_name
         FROM workzzoadmin WHERE username = $1`,
         [username]
    );
    return result.rows[0];
};

module.exports = {
    getAllTasks,
    insertTask,
    insertAdmin,
    getAdminByEmail
};