

import { pool } from "../database/db.js";
import { sendJSON } from "../utils/response.js";
import { requireLogin } from "../middlewares/authentication.js";

export async function categoriesRoutes(req, res, url) {

    // GET ALL CATEGORIES
    if (
        req.method === "GET" &&
        url.pathname === "/api/categories"
    ) {

        const [categories] = await pool.execute(`
            SELECT
                id,
                name,
                icon
            FROM categories
            ORDER BY name ASC
        `);

        sendJSON(res, 200, {
            success: true,
            count: categories.length,
            categories
        });

        return true;
    }


    // GET USER CATEGORIES
    if (
        req.method === "GET" &&
        url.pathname === "/api/categories/my"
    ) {

        const userId = requireLogin(req, res);

        if (!userId) {
            return true;
        }

        const [categories] = await pool.execute(`
            SELECT DISTINCT
                c.id,
                c.name,
                c.icon
            FROM categories c
            INNER JOIN clothes cl
                ON cl.category_id = c.id
            WHERE cl.user_id = ?
            ORDER BY c.name ASC
        `, [userId]);

        sendJSON(res, 200, {
            success: true,
            count: categories.length,
            categories
        });

        return true;
    }


    // GET CATEGORY CLOTHING COUNT
    if (
        req.method === "GET" &&
        url.pathname === "/api/categories/count"
    ) {

        const userId = requireLogin(req, res);

        if (!userId) {
            return true;
        }

        const [categories] = await pool.execute(`
            SELECT
                c.id,
                c.name,
                c.icon,
                COUNT(cl.id) AS count
            FROM categories c
            INNER JOIN clothes cl
                ON cl.category_id = c.id
            WHERE cl.user_id = ?
            GROUP BY
                c.id,
                c.name,
                c.icon
            ORDER BY c.name ASC
        `, [userId]);

        sendJSON(res, 200, {
            success: true,
            categoryCount: categories.length,
            categories
        });

        return true;
    }


    // GET CLOTHES BY CATEGORY ID
    const clothesByCategoryRoute = url.pathname.match(
        /^\/api\/categories\/(\d+)\/clothes$/
    );

    if (
        req.method === "GET" &&
        clothesByCategoryRoute
    ) {

        const userId = requireLogin(req, res);

        if (!userId) {
            return true;
        }

        const categoryId = Number(clothesByCategoryRoute[1]);

        const [categories] = await pool.execute(
            `SELECT
                id,
                name,
                icon
             FROM categories
             WHERE id = ?`,
            [categoryId]
        );

        if (categories.length === 0) {

            sendJSON(res, 404, {
                success: false,
                message: "Category not found."
            });

            return true;
        }

        const [clothes] = await pool.execute(
            `SELECT
                cl.id,
                cl.name,
                cl.size,
                cl.brand,
                cl.description,
                cl.image,
                cl.is_favorite,
                cl.times_worn,
                c.id AS category_id,
                c.name AS category_name,
                c.icon AS category_icon
            FROM clothes cl
            INNER JOIN categories c
                ON c.id = cl.category_id
            WHERE cl.category_id = ?
            AND cl.user_id = ?
            ORDER BY cl.id DESC`,
            [categoryId, userId]
        );

        sendJSON(res, 200, {
            success: true,
            category: categories[0],
            count: clothes.length,
            clothes
        });

        return true;
    }


    // GET CATEGORY BY ID
    const categoryRoute = url.pathname.match(
        /^\/api\/categories\/(\d+)$/
    );

    if (
        req.method === "GET" &&
        categoryRoute
    ) {

        const categoryId = Number(categoryRoute[1]);

        const [categories] = await pool.execute(
            `SELECT
                id,
                name,
                icon
             FROM categories
             WHERE id = ?`,
            [categoryId]
        );

        if (categories.length === 0) {

            sendJSON(res, 404, {
                success: false,
                message: "Category not found."
            });

            return true;
        }

        sendJSON(res, 200, {
            success: true,
            category: categories[0]
        });

        return true;
    }

    return false;
}
