
import { pool } from "../database/db.js";
import { sendJSON } from "../utils/response.js";
import { readMultipart } from "../utils/readMultipart.js";
import { readJSON } from "../utils/readJSON.js";
import { requireLogin } from "../middlewares/authentication.js";

import { randomUUID } from "node:crypto";
import path from "node:path";
import { mkdir, writeFile, unlink } from "node:fs/promises";

const UPLOAD_FOLDER = path.resolve("uploads/clothes");


// VALIDATE CLOTHING DATA
function validateClothing(fields = {}) {

    const name = fields.name?.trim();
    const categoryId = Number(fields.category_id);

    if (!name) {
        const error = new Error("Clothing name is required.");
        error.status = 400;
        throw error;
    }

    if (name.length > 100) {
        const error = new Error(
            "Clothing name must contain a maximum of 100 characters."
        );
        error.status = 400;
        throw error;
    }

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
        const error = new Error("Please provide a valid category.");
        error.status = 400;
        throw error;
    }

    const brand = fields.brand?.trim() || null;

    if (brand && brand.length > 50) {
        const error = new Error(
            "Brand must contain a maximum of 50 characters."
        );
        error.status = 400;
        throw error;
    }

    let isFavorite = null;

    if (fields.is_favorite !== undefined) {

        if (
            fields.is_favorite === "1" ||
            fields.is_favorite === "true"
        ) {
            isFavorite = 1;

        } else if (
            fields.is_favorite === "0" ||
            fields.is_favorite === "false"
        ) {
            isFavorite = 0;

        } else {
            const error = new Error(
                "The is_favorite field must be 1, 0, true or false."
            );

            error.status = 400;
            throw error;
        }
    }

    return {
        name,
        categoryId,
        size: fields.size?.trim() || null,
        brand,
        description: fields.description?.trim() || null,
        isFavorite
    };
}


// SAVE IMAGE
async function saveImage(file) {

    if (!file || !file.buffer?.length) {
        return null;
    }

    const buffer = file.buffer;

    let extension;

    // JPEG
    if (
        buffer.length >= 3 &&
        buffer[0] === 0xFF &&
        buffer[1] === 0xD8 &&
        buffer[2] === 0xFF
    ) {
        extension = ".jpg";

    // PNG
    } else if (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(
            Buffer.from([
                0x89, 0x50, 0x4E, 0x47,
                0x0D, 0x0A, 0x1A, 0x0A
            ])
        )
    ) {
        extension = ".png";

    // WEBP
    } else if (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
        extension = ".webp";

    } else {
        const error = new Error(
            "Invalid image format. Please upload a JPG, PNG or WEBP image."
        );

        error.status = 400;
        throw error;
    }

    await mkdir(UPLOAD_FOLDER, { recursive: true });

    const fileName = `${randomUUID()}${extension}`;

    const filePath = path.join(
        UPLOAD_FOLDER,
        fileName
    );

    await writeFile(filePath, buffer);

    return `/uploads/clothes/${fileName}`;
}


// DELETE IMAGE
async function deleteImage(databasePath) {

    if (!databasePath) {
        return;
    }

    const fileName = path.basename(databasePath);

    const filePath = path.join(
        UPLOAD_FOLDER,
        fileName
    );

    try {

        await unlink(filePath);

    } catch (error) {

        if (error.code !== "ENOENT") {
            console.error("Error deleting image:", error);
        }
    }
}


// VERIFY CATEGORY
async function verifyCategory(categoryId) {

    const [categories] = await pool.execute(
        "SELECT id FROM categories WHERE id = ?",
        [categoryId]
    );

    if (categories.length === 0) {

        const error = new Error("Category not found.");
        error.status = 400;

        throw error;
    }
}


// FIND CLOTHING BY ID
async function findClothingById(clothingId, userId) {

    const [clothes] = await pool.execute(
        `SELECT
            cl.id,
            cl.user_id,
            cl.category_id,
            ca.name AS category,
            cl.name,
            cl.size,
            cl.brand,
            cl.description,
            cl.image,
            cl.is_favorite,
            cl.times_worn
        FROM clothes cl
        INNER JOIN categories ca
            ON ca.id = cl.category_id
        WHERE cl.id = ?
        AND cl.user_id = ?`,
        [clothingId, userId]
    );

    return clothes[0] || null;
}


// CLOTHING ROUTES
export async function clothesRoutes(req, res, url) {

    if (!url.pathname.startsWith("/api/clothes")) {
        return false;
    }

    const userId = requireLogin(req, res);

    if (!userId) {
        return true;
    }


    // GET ALL CLOTHES
    if (
        req.method === "GET" &&
        url.pathname === "/api/clothes"
    ) {

        const [clothes] = await pool.execute(
            `SELECT
                cl.id,
                cl.user_id,
                cl.category_id,
                ca.name AS category,
                cl.name,
                cl.size,
                cl.brand,
                cl.description,
                cl.image,
                cl.is_favorite,
                cl.times_worn
            FROM clothes cl
            INNER JOIN categories ca
                ON ca.id = cl.category_id
            WHERE cl.user_id = ?
            ORDER BY cl.id DESC`,
            [userId]
        );

        sendJSON(res, 200, {
            success: true,
            clothes
        });

        return true;
    }


    // CREATE CLOTHING
    if (
        req.method === "POST" &&
        url.pathname === "/api/clothes"
    ) {

        const { fields, file } = await readMultipart(req);

        const data = validateClothing(fields);

        await verifyCategory(data.categoryId);

        let imagePath = null;

        try {

            if (file) {
                imagePath = await saveImage(file);
            }

            const [result] = await pool.execute(
                `INSERT INTO clothes (
                    user_id,
                    category_id,
                    name,
                    size,
                    brand,
                    description,
                    image,
                    is_favorite,
                    times_worn
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                [
                    userId,
                    data.categoryId,
                    data.name,
                    data.size,
                    data.brand,
                    data.description,
                    imagePath,
                    data.isFavorite ?? 0
                ]
            );

            const clothing = await findClothingById(
                result.insertId,
                userId
            );

            sendJSON(res, 201, {
                success: true,
                message: "Clothing created successfully.",
                clothing
            });

        } catch (error) {

            if (imagePath) {
                await deleteImage(imagePath);
            }

            throw error;
        }

        return true;
    }


    const clothingRoute = url.pathname.match(
        /^\/api\/clothes\/(\d+)$/
    );


    // GET CLOTHING BY ID
    if (
        req.method === "GET" &&
        clothingRoute
    ) {

        const clothingId = Number(clothingRoute[1]);

        const clothing = await findClothingById(
            clothingId,
            userId
        );

        if (!clothing) {

            sendJSON(res, 404, {
                success: false,
                message: "Clothing not found."
            });

            return true;
        }

        sendJSON(res, 200, {
            success: true,
            clothing
        });

        return true;
    }


    // UPDATE CLOTHING
    if (
        req.method === "PUT" &&
        clothingRoute
    ) {

        const clothingId = Number(clothingRoute[1]);

        const { fields, file } = await readMultipart(req);

        const data = validateClothing(fields);

        await verifyCategory(data.categoryId);

        const [clothes] = await pool.execute(
            `SELECT image
             FROM clothes
             WHERE id = ?
             AND user_id = ?`,
            [clothingId, userId]
        );

        if (clothes.length === 0) {

            sendJSON(res, 404, {
                success: false,
                message: "Clothing not found."
            });

            return true;
        }

        const oldImage = clothes[0].image;

        let newImage = null;
        let updateCompleted = false;

        try {

            if (file) {
                newImage = await saveImage(file);
            }

            const finalImage = newImage || oldImage;

            const values = [
                data.categoryId,
                data.name,
                data.size,
                data.brand,
                data.description,
                finalImage,
                data.isFavorite,
                clothingId,
                userId
            ];

            await pool.execute(
                `UPDATE clothes
                 SET
                    category_id = ?,
                    name = ?,
                    size = ?,
                    brand = ?,
                    description = ?,
                    image = ?,
                    is_favorite = COALESCE(?, is_favorite)
                 WHERE id = ?
                 AND user_id = ?`,
                values
            );

            updateCompleted = true;

            if (newImage && oldImage) {
                await deleteImage(oldImage);
            }

            const updatedClothing = await findClothingById(
                clothingId,
                userId
            );

            sendJSON(res, 200, {
                success: true,
                message: "Clothing updated successfully.",
                clothing: updatedClothing
            });

        } catch (error) {

            if (newImage && !updateCompleted) {
                await deleteImage(newImage);
            }

            throw error;
        }

        return true;
    }


    // DELETE CLOTHING
    if (
        req.method === "DELETE" &&
        clothingRoute
    ) {

        const clothingId = Number(clothingRoute[1]);

        const [clothes] = await pool.execute(
            `SELECT image
             FROM clothes
             WHERE id = ?
             AND user_id = ?`,
            [clothingId, userId]
        );

        if (clothes.length === 0) {

            sendJSON(res, 404, {
                success: false,
                message: "Clothing not found."
            });

            return true;
        }

        await pool.execute(
            `DELETE FROM clothes
             WHERE id = ?
             AND user_id = ?`,
            [clothingId, userId]
        );

        if (clothes[0].image) {
            await deleteImage(clothes[0].image);
        }

        sendJSON(res, 200, {
            success: true,
            message: "Clothing deleted successfully."
        });

        return true;
    }


    // UPDATE FAVORITE STATUS
    const favoriteRoute = url.pathname.match(
        /^\/api\/clothes\/(\d+)\/favorite$/
    );

    if (
        req.method === "PATCH" &&
        favoriteRoute
    ) {

        const clothingId = Number(favoriteRoute[1]);

        const data = await readJSON(req);

        if (typeof data.is_favorite !== "boolean") {

            sendJSON(res, 400, {
                success: false,
                message: "Please provide is_favorite as true or false."
            });

            return true;
        }

        const [result] = await pool.execute(
            `UPDATE clothes
             SET is_favorite = ?
             WHERE id = ?
             AND user_id = ?`,
            [
                data.is_favorite,
                clothingId,
                userId
            ]
        );

        if (result.affectedRows === 0) {

            sendJSON(res, 404, {
                success: false,
                message: "Clothing not found."
            });

            return true;
        }

        sendJSON(res, 200, {
            success: true,
            message: data.is_favorite
                ? "Clothing added to favorites."
                : "Clothing removed from favorites.",
            is_favorite: data.is_favorite
        });

        return true;
    }


    return false;
}
