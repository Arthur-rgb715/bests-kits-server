
import { pool } from "../database/db.js";
import { sendJSON } from "../utils/response.js";
import { readJSON } from "../utils/readJSON.js";
import { requireLogin } from "../middlewares/authentication.js";


// FIND LOOK BY ID
async function findLook(lookId, userId) {

    const [looks] = await pool.execute(
        `SELECT
            id,
            user_id,
            name,
            description,
            created_at
        FROM looks
        WHERE id = ?
        AND user_id = ?`,
        [lookId, userId]
    );

    return looks[0] || null;
}


// VALIDATE ID
function validateId(id) {

    const number = Number(id);

    if (!Number.isInteger(number) || number <= 0) {
        const error = new Error("Please provide a valid ID.");
        error.status = 400;
        throw error;
    }

    return number;
}


// VALIDATE LOOK DATA
function validateLook(data) {

    const name = data.name?.trim();

    if (!name) {
        const error = new Error("The look name is required.");
        error.status = 400;
        throw error;
    }

    if (name.length > 100) {
        const error = new Error(
            "The look name must have a maximum of 100 characters."
        );

        error.status = 400;
        throw error;
    }

    let description = null;

    if (data.description !== undefined && data.description !== null) {

        if (typeof data.description !== "string") {
            const error = new Error(
                "The description must be a text."
            );

            error.status = 400;
            throw error;
        }

        description = data.description.trim() || null;
    }

    return {
        name,
        description
    };
}


// LOOK ROUTES
export async function looksRoutes(req, res, url) {

    if (
        url.pathname !== "/api/looks" &&
        !url.pathname.startsWith("/api/looks/")
    ) {
        return false;
    }

    const userId = requireLogin(req, res);

    if (!userId) {
        return true;
    }


    // GET ALL LOOKS
    if (
        req.method === "GET" &&
        url.pathname === "/api/looks"
    ) {

        const [looks] = await pool.execute(
            `SELECT
                l.id,
                l.user_id,
                l.name,
                l.description,
                l.created_at,
                COUNT(lc.clothes_id) AS clothes_count
            FROM looks l
            LEFT JOIN look_clothes lc
                ON lc.look_id = l.id
            WHERE l.user_id = ?
            GROUP BY
                l.id,
                l.user_id,
                l.name,
                l.description,
                l.created_at
            ORDER BY l.id DESC`,
            [userId]
        );

        sendJSON(res, 200, {
            success: true,
            looks
        });

        return true;
    }


    // CREATE LOOK
    if (
        req.method === "POST" &&
        url.pathname === "/api/looks"
    ) {

        const receivedData = await readJSON(req);
        const data = validateLook(receivedData);

        const [result] = await pool.execute(
            `INSERT INTO looks (
                user_id,
                name,
                description
            ) VALUES (?, ?, ?)`,
            [
                userId,
                data.name,
                data.description
            ]
        );

        const look = await findLook(
            result.insertId,
            userId
        );

        sendJSON(res, 201, {
            success: true,
            message: "Look created successfully.",
            look
        });

        return true;
    }


    // GET LOOK CLOTHES
    // ADD CLOTHING TO LOOK
    const clothesByLookRoute = url.pathname.match(
        /^\/api\/looks\/(\d+)\/clothes$/
    );

    if (clothesByLookRoute) {

        const lookId = validateId(clothesByLookRoute[1]);

        const look = await findLook(
            lookId,
            userId
        );

        if (!look) {
            sendJSON(res, 404, {
                success: false,
                message: "Look not found."
            });

            return true;
        }


        // GET CLOTHES BY LOOK
        if (req.method === "GET") {

            const [clothes] = await pool.execute(
                `SELECT
                    cl.id,
                    cl.user_id,
                    cl.category_id,
                    c.name AS category_name,
                    cl.name,
                    cl.size,
                    cl.brand,
                    cl.description,
                    cl.image,
                    cl.is_favorite,
                    cl.times_worn
                FROM look_clothes lc
                INNER JOIN clothes cl
                    ON cl.id = lc.clothes_id
                INNER JOIN categories c
                    ON c.id = cl.category_id
                WHERE lc.look_id = ?
                AND cl.user_id = ?
                ORDER BY cl.id DESC`,
                [
                    lookId,
                    userId
                ]
            );

            sendJSON(res, 200, {
                success: true,
                look,
                count: clothes.length,
                clothes
            });

            return true;
        }


        // ADD CLOTHING TO LOOK
        if (req.method === "POST") {

            const data = await readJSON(req);
            const clothesId = validateId(data.clothesId);

            const [clothes] = await pool.execute(
                `SELECT id
                 FROM clothes
                 WHERE id = ?
                 AND user_id = ?`,
                [
                    clothesId,
                    userId
                ]
            );

            if (clothes.length === 0) {
                sendJSON(res, 404, {
                    success: false,
                    message: "Clothing item not found."
                });

                return true;
            }

            await pool.execute(
                `INSERT INTO look_clothes (
                    look_id,
                    clothes_id
                ) VALUES (?, ?)`,
                [
                    lookId,
                    clothesId
                ]
            );

            sendJSON(res, 201, {
                success: true,
                message: "Clothing item added to the look successfully."
            });

            return true;
        }

        return false;
    }


    // REMOVE CLOTHING FROM LOOK
    const clothesLookRoute = url.pathname.match(
        /^\/api\/looks\/(\d+)\/clothes\/(\d+)$/
    );

    if (
        req.method === "DELETE" &&
        clothesLookRoute
    ) {

        const lookId = validateId(clothesLookRoute[1]);
        const clothesId = validateId(clothesLookRoute[2]);

        const look = await findLook(
            lookId,
            userId
        );

        if (!look) {
            sendJSON(res, 404, {
                success: false,
                message: "Look not found."
            });

            return true;
        }

        const [result] = await pool.execute(
            `DELETE FROM look_clothes
             WHERE look_id = ?
             AND clothes_id = ?`,
            [
                lookId,
                clothesId
            ]
        );

        if (result.affectedRows === 0) {
            sendJSON(res, 404, {
                success: false,
                message: "This clothing item is not associated with the look."
            });

            return true;
        }

        sendJSON(res, 200, {
            success: true,
            message: "Clothing item removed from the look successfully."
        });

        return true;
    }


    // GET LOOK BY ID
    // UPDATE LOOK
    // DELETE LOOK
    const lookRoute = url.pathname.match(
        /^\/api\/looks\/(\d+)$/
    );

    if (lookRoute) {

        const lookId = validateId(lookRoute[1]);

        const look = await findLook(
            lookId,
            userId
        );

        if (!look) {
            sendJSON(res, 404, {
                success: false,
                message: "Look not found."
            });

            return true;
        }


        // GET LOOK BY ID
        if (req.method === "GET") {

            sendJSON(res, 200, {
                success: true,
                look
            });

            return true;
        }


        // UPDATE LOOK
        if (req.method === "PUT") {

            const receivedData = await readJSON(req);
            const data = validateLook(receivedData);

            await pool.execute(
                `UPDATE looks
                 SET name = ?,
                     description = ?
                 WHERE id = ?
                 AND user_id = ?`,
                [
                    data.name,
                    data.description,
                    lookId,
                    userId
                ]
            );

            const updatedLook = await findLook(
                lookId,
                userId
            );

            sendJSON(res, 200, {
                success: true,
                message: "Look updated successfully.",
                look: updatedLook
            });

            return true;
        }


        // DELETE LOOK
        if (req.method === "DELETE") {

            await pool.execute(
                `DELETE FROM looks
                 WHERE id = ?
                 AND user_id = ?`,
                [
                    lookId,
                    userId
                ]
            );

            sendJSON(res, 200, {
                success: true,
                message: "Look deleted successfully."
            });

            return true;
        }
    }

    return false;
}
