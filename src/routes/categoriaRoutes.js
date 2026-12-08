
import { pool } from "../database/db.js";
import { responderJSON } from "../utils/responder.js";

export async function categoriasRoutes(req, res, url) {

    if (
        req.method === "GET" &&
        url.pathname === "/api/categorias"
    ) {

        const [categorias] = await pool.query(`
            SELECT
                id,
                nome,
                icone
            FROM categorias
            ORDER BY nome ASC
        `);

        return responderJSON(res, 200, {
            sucesso: true,
            quantidade: categorias.length,
            categorias
        });
    }

    return false;
}
