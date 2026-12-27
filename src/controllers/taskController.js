// IMPORT QUERY FUNCTIONS
const {
    getAllTasks,
    insertTask,
    getAdminByEmail,
    insertAdminSession,
    getAdminSession,
    revokeAdminSession,
    createAdminWithVerification,
     confirmEmailVerification
} = require("../queries/taskQueries");

const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const {
    sendVerificationEmail
} = require("../config/mailer");


// GET ALL TASKS
const getTasks = async (req, res) => {

    try {

        const tasks = await getAllTasks();

        res.status(200).json({
            success: true,
            message: "Tasks retrieved successfully",
            data: tasks
        });

    } catch (error) {

        console.error("Get tasks error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve tasks"
        });
    }
};


// CREATE TASK
const createTask = async (req, res) => {

    try {

        const { task_name, description, assign_to } = req.body;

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


// GENERATE EMAIL VERIFICATION TOKEN
const generateVerificationToken = () => {

    return crypto.randomBytes(32).toString("hex");
};


// HASH TOKEN BEFORE SAVING
const hashToken = (token) => {

    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
};


// INSERT NEW ADMIN WITH EMAIL VERIFICATION
// INSERT NEW ADMIN WITH EMAIL VERIFICATION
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

        // READ VERIFICATION URL FROM ENV
        const verificationUrl =
            new URL(process.env.VERIFY_EMAIL_URL);

        // VALIDATE URL CONFIGURATION
        if (
            verificationUrl.protocol !== "https:" ||
            verificationUrl.username ||
            verificationUrl.password ||
            verificationUrl.search ||
            verificationUrl.hash
        ) {
            throw new Error(
                "Invalid verification URL configuration"
            );
        }

        // HASH PASSWORD
        const hashedPassword = await bcrypt.hash(
            password_hash,
            12
        );

        // GENERATE SECURE VERIFICATION TOKEN
        const verificationToken =
            generateVerificationToken();

        // HASH TOKEN BEFORE DATABASE STORAGE
        const tokenHash =
            hashToken(verificationToken);

        // ADD RAW TOKEN TO VERIFICATION URL
        verificationUrl.searchParams.set(
            "token",
            verificationToken
        );

        // CREATE ADMIN AND VERIFICATION RECORD
        const admin = await createAdminWithVerification(
            username,
            hashedPassword,
            organization_name,
            tokenHash
        );

        // SEND VERIFICATION EMAIL
        try {

            await sendVerificationEmail(
                username,
                verificationUrl.toString()
            );

        } catch (mailError) {

            console.error(
                "Email sending failed:",
                mailError.message
            );

            return res.status(503).json({
                success: false,
                message:
                    "Account created, but verification email could not be sent. Please contact support."
            });
        }

        // SIGNUP SUCCESS
        return res.status(201).json({
            success: true,
            message:
                "Account created successfully. Please check your email and verify your account.",
            data: admin
        });

    } catch (error) {

        // DUPLICATE EMAIL
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message:
                    "Email already exists. Please try a different email."
            });
        }

        console.error("Signup error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create admin"
        });
    }
};


// LOGIN ADMIN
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

        // FIND ADMIN
        const admin = await getAdminByEmail(username);

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // COMPARE PASSWORD
        const isPasswordValid = await bcrypt.compare(
            password_hash,
            admin.password_hash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // CHECK EMAIL VERIFICATION
        if (
            !admin.is_email_verified ||
            admin.account_status !== "active"
        ) {
            return res.status(403).json({
                success: false,
                message: "Account is not verified or active"
            });
        }

        // GENERATE SESSION TOKEN
        const sessionToken = crypto
            .randomBytes(32)
            .toString("hex");

        // HASH SESSION TOKEN
        const tokenHash = hashToken(sessionToken);

        // SAVE SESSION
        const session = await insertAdminSession(
            admin.id,
            tokenHash
        );

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token: sessionToken,
            expires_at: session.expires_at,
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


// READ AND HASH SESSION TOKEN
const getTokenHash = (req) => {

    const authHeader = req.headers.authorization;

    if (
        !authHeader ||
        !/^Bearer [0-9a-f]{64}$/.test(authHeader)
    ) {
        return null;
    }

    const token = authHeader.slice(7);

    return hashToken(token);
};


// CHECK EXISTING LOGIN SESSION
const checkSession = async (req, res) => {

    try {

        const tokenHash = getTokenHash(req);

        if (!tokenHash) {
            return res.status(401).json({
                success: false,
                message: "Session token required"
            });
        }

        const session = await getAdminSession(tokenHash);

        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired session"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Session is valid",
            expires_at: session.expires_at,
            user: {
                id: session.id,
                username: session.username,
                organization_name: session.organization_name
            }
        });

    } catch (error) {

        console.error("Check session error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to check session"
        });
    }
};


// LOGOUT ADMIN
const logoutAdmin = async (req, res) => {

    try {

        const tokenHash = getTokenHash(req);

        if (!tokenHash) {
            return res.status(401).json({
                success: false,
                message: "Session token required"
            });
        }

        await revokeAdminSession(tokenHash);

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });

    } catch (error) {

        console.error("Logout error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Logout failed"
        });
    }
};

// CONFIRM ADMIN EMAIL VERIFICATION
const verifyAdminEmail = async (req, res) => {

    try {

        const { token } = req.body;

        // CHECK TOKEN FORMAT
        if (
            typeof token !== "string" ||
            !/^[0-9a-f]{64}$/.test(token)
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid verification token"
            });
        }

        // HASH TOKEN BEFORE DATABASE LOOKUP
        const tokenHash = hashToken(token);

        // VERIFY TOKEN AND ACTIVATE ACCOUNT
        const admin = await confirmEmailVerification(
            tokenHash
        );

        if (!admin) {

            return res.status(400).json({
                success: false,
                message: "Invalid or already-used verification link"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Email verified successfully. You can now login.",
            data: {
                id: admin.id,
                username: admin.username,
                organization_name: admin.organization_name,
                is_email_verified: admin.is_email_verified,
                account_status: admin.account_status
            }
        });

    } catch (error) {

        console.error(
            "Email verification error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Email verification failed"
        });
    }
};
// EXPORT FUNCTIONS
module.exports = {
    getTasks,
    createTask,
    signupAdmin,
    loginAdmin,
    checkSession,
    logoutAdmin,
    verifyAdminEmail
};