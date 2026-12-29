// IMPORT QUERY FUNCTIONS
// IMPORT QUERY FUNCTIONS
const {
    getAllTasks,
    insertTask,
    getAdminByEmail,
    insertAdminSession,
    getAdminSession,
    revokeAdminSession,
    createAdminWithVerification,
    confirmEmailVerification,
    getOrganizationAdmin,
    getTeamMembers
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

// GET ALL TEAM MEMBERS
const getAllTeamMembers = async (req, res) => {

    try {

        // STEP 1: READ LOGIN TOKEN
        const tokenHash = getTokenHash(req);

        if (!tokenHash) {
            return res.status(401).json({
                success: false,
                message: "Session token required"
            });
        }

        // STEP 2: CHECK LOGIN SESSION
        const session = await getAdminSession(
            tokenHash
        );

        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired session"
            });
        }

        // STEP 3: CHECK ORGANIZATION ADMIN
        const organizations = await getOrganizationAdmin(
            session.id
        );

        if (organizations.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Organization admin access required"
            });
        }

        // STEP 4: CHECK ONE ORGANIZATION
        if (organizations.length !== 1) {
            return res.status(409).json({
                success: false,
                message: "Organization configuration error"
            });
        }

        const organization = organizations[0];

        // STEP 5: GET TEAM MEMBERS
        const members = await getTeamMembers(
            organization.organization_id
        );

        // STEP 6: SEND RESPONSE
        return res.status(200).json({
            success: true,
            message: "Team members retrieved successfully",
            organization: {
                id: organization.organization_id,
                name: organization.organization_name
            },
            data: members
        });

    } catch (error) {

        console.error(
            "Get team members error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve team members"
        });
    }
};


// ADD TEAM MEMBER
const addTeamMember = async (req, res) => {

    try {

        // STEP 1: READ LOGIN TOKEN
        const tokenHash = getTokenHash(req);

        if (!tokenHash) {
            return res.status(401).json({
                success: false,
                message: "Session token required"
            });
        }

        // STEP 2: VERIFY LOGIN SESSION
        const session = await getAdminSession(
            tokenHash
        );

        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired session"
            });
        }

        // STEP 3: VERIFY ORGANIZATION ADMIN
        const organizations = await getOrganizationAdmin(
            session.id
        );

        if (organizations.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Organization admin access required"
            });
        }

        if (organizations.length !== 1) {
            return res.status(409).json({
                success: false,
                message: "Organization configuration error"
            });
        }

        const organization = organizations[0];

        // STEP 4: READ MEMBER DETAILS
        const { full_name, email, position, role } =
            req.body || {};

        // STEP 5: VALIDATE REQUIRED FIELDS
        if (
            typeof full_name !== "string" ||
            typeof email !== "string" ||
            typeof position !== "string" ||
            typeof role !== "string" ||
            !full_name.trim() ||
            !email.trim() ||
            !position.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        // STEP 6: VALIDATE EMAIL
        const normalizedEmail =
            email.trim().toLowerCase();

        if (
            normalizedEmail.length > 254 ||
            !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(
                normalizedEmail
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid email address"
            });
        }

        // STEP 7: VALIDATE TEXT LENGTH
        if (
            full_name.trim().length > 150 ||
            position.trim().length > 150
        ) {
            return res.status(400).json({
                success: false,
                message: "Name or designation is too long"
            });
        }

        // STEP 8: VALIDATE MEMBER ROLE
        const allowedRoles = [
            "staff",
            "team_leader",
            "manager"
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid member role"
            });
        }

        // STEP 9: INVITATION NOT ENABLED YET
        return res.status(501).json({
            success: false,
            message:
                "Member invitation is not enabled yet"
        });

    } catch (error) {

        console.error(
            "Add team member error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to process team member"
        });
    }
};

// EXPORT FUNCTIONS
// EXPORT FUNCTIONS
module.exports = {
    getTasks,
    createTask,
    signupAdmin,
    loginAdmin,
    checkSession,
    logoutAdmin,
    verifyAdminEmail,
    getAllTeamMembers,
    addTeamMember
};