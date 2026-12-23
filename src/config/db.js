const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
host: process.env.DB_HOST,
port: process.env.DB_PORT,
database: process.env.DB_NAME,
user: process.env.DB_USER,
password: process.env.DB_PASSWORD,
ssl: false

});

//check postgresql connection
pool.on("connect", () =>  {
    console.log("PostgreSQL connected successfully!");    
});

pool.on("error", (error) => {
console.error("PostgreSQL connection error:", error.message);
});

// Test database connection
pool.query("SELECT NOW()", (error, result) => {
    if (error) {
        console.error("Database test failed:", error.message);
    } else {
        console.log("Database test successful!");
        console.log("Server time:", result.rows[0].now);
    }
});

module.exports = pool;