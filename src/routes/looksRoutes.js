
import { pool } from "../database/db.js";
import { responderJSON } from "../utils/responder.js";
import { receberJSON } from "../utils/receberJSON.js";
import { exigirLogin } from "../middlewares/autenticacao.js";

async function buscarLook(lookId, usuarioId) {

    const [looks] = await pool.execute(
        `SELECT
            id,
            usuario_id,
            nome,
            descricao,
            criado_em
        FROM looks
        WHERE id = ?
        AND usuario_id = ?`,
        [lookId, usuarioId]
    );

    return looks[0] || null;
}

function validarId(id) {

    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        const erro = new Error("Informe um ID válido.");
        erro.status = 400;
        throw erro;
    }

    return numero;
}

function validarLook(dados) {

    const nome = dados.nome?.trim();

    if (!nome) {
        const erro = new Error("O nome do look é obrigatório.");
        erro.status = 400;
        throw erro;
    }

    if (nome.length > 100) {
        const erro = new Error(
            "O nome do look deve ter no máximo 100 caracteres."
        );

        erro.status = 400;
        throw erro;
    }

    let descricao = null;

    if (dados.descricao !== undefined && dados.descricao !== null) {

        if (typeof dados.descricao !== "string") {
            const erro = new Error(
                "A descrição deve ser um texto."
            );

            erro.status = 400;
            throw erro;
        }

        descricao = dados.descricao.trim() || null;
    }

    return {
        nome,
        descricao
    };
}


export async function looksRoutes(req, res, url) {

    if (!url.pathname.startsWith("/api/looks")) {
        return false;
    }

    const usuarioId = exigirLogin(req, res);

    if (!usuarioId) {
        return true;
    }

    if (
        req.method === "GET" &&
        url.pathname === "/api/looks"
    ) {

        const [looks] = await pool.execute(
            `SELECT
                l.id,
                l.usuario_id,
                l.nome,
                l.descricao,
                l.criado_em,
                COUNT(lr.roupa_id) AS quantidade_roupas
            FROM looks l
            LEFT JOIN looks_roupas lr
                ON lr.look_id = l.id
            WHERE l.usuario_id = ?
            GROUP BY
                l.id,
                l.usuario_id,
                l.nome,
                l.descricao,
                l.criado_em
            ORDER BY l.id DESC`,
            [usuarioId]
        );

        responderJSON(res, 200, {
            sucesso: true,
            looks
        });

        return true;
    }



    if (
        req.method === "POST" &&
        url.pathname === "/api/looks"
    ) {

        const dadosRecebidos = await receberJSON(req);

        const dados = validarLook(dadosRecebidos);

        const [resultado] = await pool.execute(
            `INSERT INTO looks (
                usuario_id,
                nome,
                descricao
            ) VALUES (?, ?, ?)`,
            [
                usuarioId,
                dados.nome,
                dados.descricao
            ]
        );

        const look = await buscarLook(
            resultado.insertId,
            usuarioId
        );

        responderJSON(res, 201, {
            sucesso: true,
            mensagem: "Look cadastrado com sucesso.",
            look
        });

        return true;
    }


    const rotaRoupasLook = url.pathname.match(
        /^\/api\/looks\/(\d+)\/roupas$/
    );

    if (
        req.method === "GET" &&
        rotaRoupasLook
    ) {

        const lookId = validarId(rotaRoupasLook[1]);

        const look = await buscarLook(
            lookId,
            usuarioId
        );

        if (!look) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Look não encontrado."
            });

            return true;
        }

        const [roupas] = await pool.execute(
            `SELECT
                r.id,
                r.usuario_id,
                r.categoria_id,
                c.nome AS categoria,
                r.nome,
                r.tamanho,
                r.marca,
                r.descricao,
                r.imagem,
                r.favorito,
                r.veses_usadas AS vezes_usadas
            FROM looks_roupas lr
            INNER JOIN roupas r
                ON r.id = lr.roupa_id
            INNER JOIN categorias c
                ON c.id = r.categoria_id
            WHERE lr.look_id = ?
            AND r.usuario_id = ?
            ORDER BY r.id DESC`,
            [
                lookId,
                usuarioId
            ]
        );

        responderJSON(res, 200, {
            sucesso: true,
            look,
            roupas
        });

        return true;
    }



    if (
        req.method === "POST" &&
        rotaRoupasLook
    ) {

        const lookId = validarId(rotaRoupasLook[1]);

        const dados = await receberJSON(req);

        const roupaId = validarId(dados.roupa_id);

        const look = await buscarLook(
            lookId,
            usuarioId
        );

        if (!look) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Look não encontrado."
            });

            return true;
        }

        const [roupas] = await pool.execute(
            `SELECT id
             FROM roupas
             WHERE id = ?
             AND usuario_id = ?`,
            [
                roupaId,
                usuarioId
            ]
        );

        if (roupas.length === 0) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Roupa não encontrada."
            });

            return true;
        }

        await pool.execute(
            `INSERT INTO looks_roupas (
                look_id,
                roupa_id
            ) VALUES (?, ?)`,
            [
                lookId,
                roupaId
            ]
        );

        responderJSON(res, 201, {
            sucesso: true,
            mensagem: "Roupa adicionada ao look com sucesso."
        });

        return true;
    }


    const rotaRoupaLook = url.pathname.match(
        /^\/api\/looks\/(\d+)\/roupas\/(\d+)$/
    );

    if (
        req.method === "DELETE" &&
        rotaRoupaLook
    ) {

        const lookId = validarId(rotaRoupaLook[1]);
        const roupaId = validarId(rotaRoupaLook[2]);

        const look = await buscarLook(
            lookId,
            usuarioId
        );

        if (!look) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Look não encontrado."
            });

            return true;
        }

        const [resultado] = await pool.execute(
            `DELETE FROM looks_roupas
             WHERE look_id = ?
             AND roupa_id = ?`,
            [
                lookId,
                roupaId
            ]
        );

        if (resultado.affectedRows === 0) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Essa roupa não está associada ao look."
            });

            return true;
        }

        responderJSON(res, 200, {
            sucesso: true,
            mensagem: "Roupa removida do look com sucesso."
        });

        return true;
    }


    const rotaLook = url.pathname.match(
        /^\/api\/looks\/(\d+)$/
    );

    if (
        req.method === "GET" &&
        rotaLook
    ) {

        const lookId = validarId(rotaLook[1]);

        const look = await buscarLook(
            lookId,
            usuarioId
        );

        if (!look) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Look não encontrado."
            });

            return true;
        }

        responderJSON(res, 200, {
            sucesso: true,
            look
        });

        return true;
    }


    if (
        req.method === "PUT" &&
        rotaLook
    ) {

        const lookId = validarId(rotaLook[1]);

        const lookExistente = await buscarLook(
            lookId,
            usuarioId
        );

        if (!lookExistente) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Look não encontrado."
            });

            return true;
        }

        const dadosRecebidos = await receberJSON(req);

        const dados = validarLook(dadosRecebidos);

        await pool.execute(
            `UPDATE looks
             SET nome = ?,
                 descricao = ?
             WHERE id = ?
             AND usuario_id = ?`,
            [
                dados.nome,
                dados.descricao,
                lookId,
                usuarioId
            ]
        );

        const lookAtualizado = await buscarLook(
            lookId,
            usuarioId
        );

        responderJSON(res, 200, {
            sucesso: true,
            mensagem: "Look atualizado com sucesso.",
            look: lookAtualizado
        });

        return true;
    }

    if (
        req.method === "DELETE" &&
        rotaLook
    ) {

        const lookId = validarId(rotaLook[1]);

        const look = await buscarLook(
            lookId,
            usuarioId
        );

        if (!look) {
            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Look não encontrado."
            });

            return true;
        }

        await pool.execute(
            `DELETE FROM looks_roupas
             WHERE look_id = ?`,
            [lookId]
        );

        await pool.execute(
            `DELETE FROM looks
             WHERE id = ?
             AND usuario_id = ?`,
            [
                lookId,
                usuarioId
            ]
        );

        responderJSON(res, 200, {
            sucesso: true,
            mensagem: "Look excluído com sucesso."
        });

        return true;
    }


    return false;
}
