const pool = require("../config/db");


// SELECT ALL TASKS
const getAllTasks = async () => {

    const result = await pool.query(
        "SELECT * FROM workzzotask ORDER BY id ASC"
    );

    return result.rows;
};


// INSERT NEW TASK
const insertTask = async (
    task_name,
    description,
    assign_to
) => {

    const result = await pool.query(
        `INSERT INTO workzzotask
        (task_name, description, assign_to)
        VALUES ($1, $2, $3)
        RETURNING *`,
        [task_name, description, assign_to]
    );

    return result.rows[0];
};


// INSERT NEW ADMIN
const insertAdmin = async (
    username,
    password_hash,
    organization_name
) => {

    const result = await pool.query(
        `INSERT INTO workzzoadmin
        (username, password_hash, organization_name)
        VALUES ($1, $2, $3)
        RETURNING id, username, organization_name, created_at`,
        [username, password_hash, organization_name]
    );

    return result.rows[0];
};


// FIND ADMIN BY EMAIL
const getAdminByEmail = async (username) => {

    const result = await pool.query(
        `SELECT
            id,
            username,
            password_hash,
            organization_name,
            is_email_verified,
            account_status
        FROM workzzoadmin
        WHERE username = $1`,
        [username]
    );

    return result.rows[0];
};


// INSERT ADMIN LOGIN SESSION
const insertAdminSession = async (
    admin_id,
    token_hash
) => {

    const result = await pool.query(
        `INSERT INTO workzzosessions
        (admin_id, token_hash, expires_at)
        VALUES (
            $1,
            $2,
            CURRENT_TIMESTAMP + INTERVAL '7 days'
        )
        RETURNING id, admin_id, expires_at`,
        [admin_id, token_hash]
    );

    return result.rows[0];
};


// CHECK ADMIN SESSION
const getAdminSession = async (token_hash) => {

    const result = await pool.query(
        `SELECT
            s.id AS session_id,
            s.expires_at,
            a.id,
            a.username,
            a.organization_name
        FROM workzzosessions s
        INNER JOIN workzzoadmin a
            ON a.id = s.admin_id
        WHERE s.token_hash = $1
            AND s.revoked_at IS NULL
            AND s.expires_at > CURRENT_TIMESTAMP
            AND a.is_email_verified = TRUE
            AND a.account_status = 'active'`,
        [token_hash]
    );

    return result.rows[0];
};


// REVOKE ADMIN SESSION
const revokeAdminSession = async (token_hash) => {

    const result = await pool.query(
        `UPDATE workzzosessions
        SET revoked_at = CURRENT_TIMESTAMP
        WHERE token_hash = $1
        AND revoked_at IS NULL
        RETURNING id`,
        [token_hash]
    );

    return result.rows[0];
};


// CREATE ADMIN AND EMAIL VERIFICATION TOGETHER
const createAdminWithVerification = async (
    username,
    hashedPassword,
    organizationName,
    tokenHash
) => {

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        const adminResult = await client.query(
            `INSERT INTO workzzoadmin
            (
                username,
                password_hash,
                organization_name
            )
            VALUES ($1, $2, $3)
            RETURNING
                id,
                username,
                organization_name,
                created_at`,
            [
                username,
                hashedPassword,
                organizationName
            ]
        );

        const admin = adminResult.rows[0];

        await client.query(
            `INSERT INTO workzzoemailverification
            (
                admin_id,
                token_hash
            )
            VALUES (
                $1,
                $2
            )`,
            [admin.id, tokenHash]
        );

        await client.query("COMMIT");

        return admin;

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();
    }
};


// CONFIRM EMAIL VERIFICATION
const confirmEmailVerification = async (tokenHash) => {

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        // FIND UNUSED TOKEN AND LOCK ACCOUNT
        const verificationResult = await client.query(
            `SELECT
                v.id AS verification_id,
                v.admin_id
            FROM workzzoemailverification v
            INNER JOIN workzzoadmin a
                ON a.id = v.admin_id
            WHERE v.token_hash = $1
                AND v.is_used = FALSE
                AND a.is_email_verified = FALSE
                AND a.account_status = 'pending'
            FOR UPDATE OF a, v`,
            [tokenHash]
        );

        // INVALID, USED OR INELIGIBLE TOKEN
        if (verificationResult.rows.length === 0) {

            await client.query("ROLLBACK");

            return null;
        }

        const { admin_id } = verificationResult.rows[0];

        // ACTIVATE ADMIN ACCOUNT
        const adminResult = await client.query(
            `UPDATE workzzoadmin
            SET
                is_email_verified = TRUE,
                account_status = 'active'
            WHERE id = $1
                AND is_email_verified = FALSE
                AND account_status = 'pending'
            RETURNING
                id,
                username,
                organization_name,
                is_email_verified,
                account_status`,
            [admin_id]
        );

        // INVALIDATE ALL UNUSED TOKENS FOR THIS ADMIN
        await client.query(
            `UPDATE workzzoemailverification
            SET is_used = TRUE
            WHERE admin_id = $1
                AND is_used = FALSE`,
            [admin_id]
        );

        await client.query("COMMIT");

        return adminResult.rows[0];

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();
    }
};




// GET ACTIVE ORGANIZATION ADMIN

const getOrganizationAdmin = async (userId) => {

    const result = await pool.query(
        `SELECT
            o.id AS organization_id,
            o.organization_name,
            m.user_id,
            m.role,
            m.membership_status
        FROM workzzomemberships AS m
        INNER JOIN workzzoorganizations AS o
            ON o.id = m.organization_id
        INNER JOIN workzzoadmin AS a
            ON a.id = m.user_id
        WHERE m.user_id = $1
            AND m.role = 'admin'
            AND m.membership_status = 'active'
            AND a.is_email_verified = TRUE
            AND a.account_status = 'active'`,
        [userId]
    );

    return result.rows;
};


// GET ALL TEAM MEMBERS BY ORGANIZATION

const getTeamMembers = async (
    organizationId
) => {

    const result = await pool.query(
        `SELECT
            m.id AS membership_id,
            m.organization_id,
            m.user_id,
            m.full_name,
            a.username AS email,
            m.position,
            m.role,
            m.membership_status,
            m.created_at
        FROM workzzomemberships AS m
        INNER JOIN workzzoadmin AS a
            ON a.id = m.user_id
        WHERE m.organization_id = $1
        ORDER BY m.id ASC`,
        [organizationId]
    );

    return result.rows;
};


// CREATE INVITED TEAM MEMBER
const createInvitedTeamMember = async (
    organizationId,
    fullName,
    email,
    position,
    role,
    passwordHash,
    passwordExpiresAt
) => {
    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        // 1. CREATE EMPLOYEE LOGIN ACCOUNT
        const userResult = await client.query(
            `INSERT INTO workzzoadmin
            (
                username,
                password_hash,
                organization_name,
                user_role,
                is_email_verified,
                account_status,
                must_change_password,
                temporary_password_expires_at
            )
            SELECT
                $1,
                $2,
                organization_name,
                $3,
                FALSE,
                'pending',
                TRUE,
                $4
            FROM workzzoorganizations
            WHERE id = $5
            RETURNING id, username`,
            [
                email,
                passwordHash,
                role,
                passwordExpiresAt,
                organizationId
            ]
        );

        if (userResult.rows.length !== 1) {
            throw new Error("Organization not found");
        }

        const user = userResult.rows[0];

        // 2. CREATE ORGANIZATION MEMBERSHIP
        const membershipResult = await client.query(
            `INSERT INTO workzzomemberships
            (
                organization_id,
                user_id,
                full_name,
                position,
                role,
                membership_status
            )
            VALUES ($1, $2, $3, $4, $5, 'pending')
            RETURNING
                id,
                organization_id,
                user_id,
                full_name,
                position,
                role,
                membership_status`,
            [
                organizationId,
                user.id,
                fullName,
                position,
                role
            ]
        );

        await client.query("COMMIT");

        return {
            user: user,
            membership: membershipResult.rows[0]
        };

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();

    }
};

// EXPORT QUERY FUNCTIONS
module.exports = {
    getAllTasks,
    insertTask,
    insertAdmin,
    getAdminByEmail,
    insertAdminSession,
    getAdminSession,
    revokeAdminSession,
    createAdminWithVerification,
    confirmEmailVerification,
    getOrganizationAdmin,
    getTeamMembers,
    createInvitedTeamMember,
};