
import { randomUUID } from "node:crypto";
import { sendJSON } from "../utils/response.js";

const sessions = new Map();

const SESSION_DURATION = 24 * 60 * 60 * 1000;

const SESSION_COOKIE = "bestkits_session";


function readCookie(req, name) {

    const cookies = req.headers.cookie || "";

    const cookieList = cookies.split(";");

    for (const item of cookieList) {

        const [key, ...value] = item.trim().split("=");

        if (key === name) {
            return value.join("=");
        }
    }

    return null;
}


export function createSession(res, userId) {

    const token = randomUUID();

    sessions.set(token, {
        userId,
        expiration: Date.now() + SESSION_DURATION
    });

    res.setHeader(
        "Set-Cookie",
        `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`
    );
}


function getUserId(req) {

    const token = readCookie(req, SESSION_COOKIE);

    if (!token) {
        return null;
    }

    const session = sessions.get(token);

    if (!session) {
        return null;
    }

    if (Date.now() > session.expiration) {

        sessions.delete(token);

        return null;
    }

    return session.userId;
}


export function requireLogin(req, res) {

    const userId = getUserId(req);

    if (!userId) {

        sendJSON(res, 401, {
            success: false,
            message: "You must be authenticated."
        });

        return null;
    }

    return userId;
}


export function endSession(req, res) {

    const token = readCookie(req, SESSION_COOKIE);

    if (token) {
        sessions.delete(token);
    }

    res.setHeader(
        "Set-Cookie",
        `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
    );

    sendJSON(res, 200, {
        success: true,
        message: "Logout successful."
    });
}
