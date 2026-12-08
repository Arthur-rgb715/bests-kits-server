
import { userRoutes } from "./userRoutes.js";
import { clothesRoutes } from "./clothesRoutes.js";
import { looksRoutes } from "./looksRoutes.js";
import { categoriesRoutes } from "./categoryRoutes.js";

import { sendJSON } from "../utils/response.js";

export async function routes(req, res) {

    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    try {

        // USER ROUTES
        const userHandled = await userRoutes(req, res, url);

        if (userHandled) {
            return;
        }


        // CLOTHING ROUTES
        const clothesHandled = await clothesRoutes(req, res, url);

        if (clothesHandled) {
            return;
        }


        // LOOK ROUTES
        const looksHandled = await looksRoutes(req, res, url);

        if (looksHandled) {
            return;
        }


        // CATEGORY ROUTES
        const categoriesHandled = await categoriesRoutes(req, res, url);

        if (categoriesHandled) {
            return;
        }


        // ROUTE NOT FOUND
        return sendJSON(res, 404, {
            success: false,
            message: "Route not found."
        });

    } catch (error) {

        console.error("Route error:", error);

        if (res.writableEnded) {
            return;
        }

        if (error.status === 400 || error.status === 413) {

            return sendJSON(res, error.status, {
                success: false,
                message: error.message
            });
        }

        if (error.code === "ER_DUP_ENTRY") {

            return sendJSON(res, 409, {
                success: false,
                message: "A record with this information already exists."
            });
        }

        return sendJSON(res, 500, {
            success: false,
            message: "Internal server error."
        });
    }
}
