import { pool } from "../database/db.js";
import bcrypt from "bcrypt";

import { sendJSON } from "../utils/response.js";
import { readJSON } from "../utils/readJSON.js";

import {
    createSession,
    requireLogin,
    endSession
} from "../middlewares/authentication.js";


export async function userRoutes(req, res, url) {

    // REGISTER USER
    if (
        req.method === "POST" &&
        url.pathname === "/api/users"
    ) {

        const { name, email, password } = await readJSON(req);

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            sendJSON(res, 400, {
                success: false,
                message: "Please fill in all fields correctly."
            });

            return true;
        }

        const formattedName = name.trim();
        const formattedEmail = email.trim().toLowerCase();

        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!validEmail.test(formattedEmail)) {
            sendJSON(res, 400, {
                success: false,
                message: "Please enter a valid email address."
            });

            return true;
        }

        if (formattedName.length > 100) {
            sendJSON(res, 400, {
                success: false,
                message: "Name must contain a maximum of 100 characters."
            });

            return true;
        }

        if (password.length < 6) {
            sendJSON(res, 400, {
                success: false,
                message: "Password must contain at least 6 characters."
            });

            return true;
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            sendJSON(res, 400, {
                success: false,
                message: "Password must contain a maximum of 72 bytes."
            });

            return true;
        }

        const [existingUsers] = await pool.execute(
            "SELECT id FROM users WHERE email = ?",
            [formattedEmail]
        );

        if (existingUsers.length > 0) {
            sendJSON(res, 409, {
                success: false,
                message: "This email is already registered."
            });

            return true;
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const [result] = await pool.execute(
            `INSERT INTO users (name, email, password)
             VALUES (?, ?, ?)`,
            [
                formattedName,
                formattedEmail,
                passwordHash
            ]
        );

        sendJSON(res, 201, {
            success: true,
            message: "User registered successfully.",
            user: {
                id: result.insertId,
                name: formattedName,
                email: formattedEmail
            }
        });

        return true;
    }


    // USER LOGIN
    if (
        req.method === "POST" &&
        url.pathname === "/api/login"
    ) {

        const { email, password } = await readJSON(req);

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            sendJSON(res, 400, {
                success: false,
                message: "Please provide your email and password."
            });

            return true;
        }

        const formattedEmail = email.trim().toLowerCase();

        const [users] = await pool.execute(
            `SELECT id, name, email, password
             FROM users
             WHERE email = ?`,
            [formattedEmail]
        );

        if (users.length === 0) {
            sendJSON(res, 401, {
                success: false,
                message: "Invalid email or password."
            });

            return true;
        }

        const user = users[0];

        const passwordIsValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordIsValid) {
            sendJSON(res, 401, {
                success: false,
                message: "Invalid email or password."
            });

            return true;
        }

        createSession(res, user.id);

        sendJSON(res, 200, {
            success: true,
            message: "Login successful.",
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

        return true;
    }


    // USER LOGOUT
    if (
        req.method === "POST" &&
        url.pathname === "/api/logout"
    ) {

        endSession(req, res);

        return true;
    }


    // GET USER PROFILE
    if (
        req.method === "GET" &&
        url.pathname === "/api/profile"
    ) {

        const userId = requireLogin(req, res);

        if (!userId) {
            return true;
        }

        const [users] = await pool.execute(
            `SELECT
                id,
                name,
                email,
                profile_photo,
                created_at
             FROM users
             WHERE id = ?`,
            [userId]
        );

        if (users.length === 0) {
            sendJSON(res, 404, {
                success: false,
                message: "User not found."
            });

            return true;
        }

        sendJSON(res, 200, {
            success: true,
            user: users[0]
        });

        return true;
    }


    // UPDATE USER PROFILE
    if (
        req.method === "PUT" &&
        url.pathname === "/api/profile"
    ) {

        const userId = requireLogin(req, res);

        if (!userId) {
            return true;
        }

        const { name, email } = await readJSON(req);

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            !name.trim() ||
            !email.trim()
        ) {
            sendJSON(res, 400, {
                success: false,
                message: "Please provide your name and email."
            });

            return true;
        }

        const formattedName = name.trim();
        const formattedEmail = email.trim().toLowerCase();

        if (formattedName.length > 100) {
            sendJSON(res, 400, {
                success: false,
                message: "Name must contain a maximum of 100 characters."
            });

            return true;
        }

        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!validEmail.test(formattedEmail)) {
            sendJSON(res, 400, {
                success: false,
                message: "Please enter a valid email address."
            });

            return true;
        }

        const [existingUsers] = await pool.execute(
            `SELECT id
             FROM users
             WHERE email = ?
             AND id <> ?`,
            [
                formattedEmail,
                userId
            ]
        );

        if (existingUsers.length > 0) {
            sendJSON(res, 409, {
                success: false,
                message: "This email is already being used by another user."
            });

            return true;
        }

        await pool.execute(
            `UPDATE users
             SET name = ?, email = ?
             WHERE id = ?`,
            [
                formattedName,
                formattedEmail,
                userId
            ]
        );

        sendJSON(res, 200, {
            success: true,
            message: "Profile updated successfully.",
            user: {
                id: userId,
                name: formattedName,
                email: formattedEmail
            }
        });

        return true;
    }

    return false;
}
