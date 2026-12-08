
import { pool } from "../database/db.js";
import { responderJSON } from "../utils/responder.js";
import { exigirLogin } from "../middlewares/autenticacao.js";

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
    const rotaCategoria = url.pathname.match(
        /^\/api\/categorias\/(\d+)$/
    );

    if (
        req.method === "GET" &&
        rotaCategoria
    ) {

        const id = Number(rotaCategoria[1]);

        const [categorias] = await pool.query(
            `SELECT id, nome, icone
             FROM categorias
             WHERE id = ?`,
            [id]
        );

        if (categorias.length === 0) {
            return responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Categoria não encontrada."
            });
        }

        return responderJSON(res, 200, {
            sucesso: true,
            categoria: categorias[0]
        });
    }

    if (
        req.method === "GET" &&
        url.pathname === "/api/categorias/minhas"
    ) {
        const usuarioId = await exigirLogin(req, res);

        if (!usuarioId) {
            return;
        }
        const [categorias] = await pool.query(`
            SELECT DISTINCT
                c.id,
                c.nome,
                c.icone
            FROM categorias c
            INNER JOIN roupas r
                ON r.categoria_id = c.id
            WHERE r.usuario_id = ?
            ORDER BY c.nome ASC
        `, [usuarioId]);

        return responderJSON(res, 200, {
            sucesso: true,
            quantidade: categorias.length,
            categorias
        });
    }


    // GET /api/categorias/:id/roupas
    const rotaRoupasCategoria = url.pathname.match(
        /^\/api\/categorias\/(\d+)\/roupas$/
    );

    if (
        req.method === "GET" &&
        rotaRoupasCategoria
    ) {

        const usuarioId = await exigirLogin(req, res);

        if (!usuarioId) {
            return;
        }

        const categoriaId = Number(rotaRoupasCategoria[1]);

        const [categorias] = await pool.query(
            `SELECT id, nome, icone
             FROM categorias
             WHERE id = ?`,
            [categoriaId]
        );

        if (categorias.length === 0) {
            return responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Categoria não encontrada."
            });
        }

        const [roupas] = await pool.query(
            `SELECT
                r.id,
                r.nome,
                r.tamanho,
                r.marca,
                r.descricao,
                r.imagem,
                r.favorito,
                r.veses_usadas AS vezes_usadas,
                c.id AS categoria_id,
                c.nome AS categoria_nome,
                c.icone AS categoria_icone
            FROM roupas r
            INNER JOIN categorias c
                ON c.id = r.categoria_id
            WHERE r.categoria_id = ?
            AND r.usuario_id = ?
            ORDER BY r.id DESC`,
            [categoriaId, usuarioId]
        );

        return responderJSON(res, 200, {
            sucesso: true,
            categoria: categorias[0],
            quantidade: roupas.length,
            roupas
        });
    }

    if (
        req.method === "GET" &&
        url.pathname === "/api/categorias/quantidade"
    ) {

        const usuarioId = await exigirLogin(req, res);

        if (!usuarioId) {
            return;
        }

        const [categorias] = await pool.query(`
            SELECT
                c.id,
                c.nome,
                c.icone,
                COUNT(r.id) AS quantidade
            FROM categorias c
            INNER JOIN roupas r
                ON r.categoria_id = c.id
            WHERE r.usuario_id = ?
            GROUP BY
                c.id,
                c.nome,
                c.icone
            ORDER BY c.nome ASC
        `, [usuarioId]);

        return responderJSON(res, 200, {
            sucesso: true,
            quantidadeCategorias: categorias.length,
            categorias
        });
    }


    return false;
}
