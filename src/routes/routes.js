
import * as view from "../views/views.js";
import { pool } from "../database/db.js";

export async function routes(req, res) {

    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    if (req.method === "GET" && url.pathname === "/") {

        res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8"
        });

        return res.end("<h1>Hello World</h1>");
    }

    res.writeHead(404, {
        "Content-Type": "text/html; charset=utf-8"
    });

    return res.end("<h1>404 - Página não encontrada</h1>");
}
