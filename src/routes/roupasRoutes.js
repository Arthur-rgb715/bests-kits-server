
import { pool } from "../database/db.js";
import { responderJSON } from "../utils/responder.js";
import { receberMultipart } from "../utils/receberMultipart.js";
import { receberJSON } from "../utils/receberJSON.js";
import { exigirLogin } from "../middlewares/autenticacao.js";

import { randomUUID } from "node:crypto";
import path from "node:path";
import { mkdir, writeFile, unlink } from "node:fs/promises";

// Pasta onde as imagens serão armazenadas
const PASTA_UPLOAD = path.resolve("uploads/roupas");


// =====================================
// VALIDAR CAMPOS DA ROUPA
// =====================================

function validarRoupa(campos) {

    const nome = campos.nome?.trim();
    const categoriaId = Number(campos.categoria_id);

    if (!nome) {
        const erro = new Error("O nome da roupa é obrigatório.");
        erro.status = 400;
        throw erro;
    }

    if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
        const erro = new Error("Informe uma categoria válida.");
        erro.status = 400;
        throw erro;
    }

    return {
        nome,
        categoriaId,
        tamanho: campos.tamanho?.trim() || null,
        marca: campos.marca?.trim() || null,
        descricao: campos.descricao?.trim() || null
    };
}


// =====================================
// VALIDAR E SALVAR IMAGEM
// =====================================

async function salvarImagem(arquivo) {

    if (!arquivo || !arquivo.buffer?.length) {
        return null;
    }

    const buffer = arquivo.buffer;

    // Verifica a assinatura real do arquivo
    let extensao;

    if (
        buffer.length >= 3 &&
        buffer[0] === 0xFF &&
        buffer[1] === 0xD8 &&
        buffer[2] === 0xFF
    ) {
        extensao = ".jpg";

    } else if (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(
            Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
        )
    ) {
        extensao = ".png";

    } else if (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
        extensao = ".webp";

    } else {
        const erro = new Error(
            "Formato de imagem inválido. Envie JPG, PNG ou WEBP."
        );

        erro.status = 400;
        throw erro;
    }

    await mkdir(PASTA_UPLOAD, { recursive: true });

    const nomeArquivo = `${randomUUID()}${extensao}`;

    const caminhoArquivo = path.join(
        PASTA_UPLOAD,
        nomeArquivo
    );

    await writeFile(caminhoArquivo, buffer);

    return `/uploads/roupas/${nomeArquivo}`;
}


// =====================================
// EXCLUIR IMAGEM DO SERVIDOR
// =====================================

async function excluirImagem(caminhoBanco) {

    if (!caminhoBanco) {
        return;
    }

    // Utiliza somente o nome do arquivo para evitar caminhos externos
    const nomeArquivo = path.basename(caminhoBanco);

    const caminhoArquivo = path.join(
        PASTA_UPLOAD,
        nomeArquivo
    );

    try {

        await unlink(caminhoArquivo);

    } catch (erro) {

        if (erro.code !== "ENOENT") {
            console.error("Erro ao excluir imagem:", erro);
        }
    }
}


// =====================================
// VERIFICAR SE A CATEGORIA EXISTE
// =====================================

async function verificarCategoria(categoriaId) {

    const [categorias] = await pool.execute(
        "SELECT id FROM categorias WHERE id = ?",
        [categoriaId]
    );

    if (categorias.length === 0) {

        const erro = new Error("Categoria não encontrada.");
        erro.status = 400;

        throw erro;
    }
}


// =====================================
// ROTAS DE ROUPAS
// =====================================

export async function roupasRoutes(req, res, url) {

    // Todas as rotas de roupas exigem login
    if (!url.pathname.startsWith("/api/roupas")) {
        return false;
    }

    const usuarioId = exigirLogin(req, res);

    if (!usuarioId) {
        return true;
    }


    // =====================================
    // GET /api/roupas
    // LISTAR ROUPAS
    // =====================================

    if (
        req.method === "GET" &&
        url.pathname === "/api/roupas"
    ) {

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
            FROM roupas r
            INNER JOIN categorias c
                ON c.id = r.categoria_id
            WHERE r.usuario_id = ?
            ORDER BY r.id DESC`,
            [usuarioId]
        );

        responderJSON(res, 200, {
            sucesso: true,
            roupas
        });

        return true;
    }


    // =====================================
    // POST /api/roupas
    // CADASTRAR ROUPA
    // =====================================

    if (
        req.method === "POST" &&
        url.pathname === "/api/roupas"
    ) {

        const { campos, arquivo } = await receberMultipart(req);

        const dados = validarRoupa(campos);

        await verificarCategoria(dados.categoriaId);

        let caminhoImagem = null;

        try {

            if (arquivo) {
                caminhoImagem = await salvarImagem(arquivo);
            }

            const [resultado] = await pool.execute(
                `INSERT INTO roupas (
                    usuario_id,
                    categoria_id,
                    nome,
                    tamanho,
                    marca,
                    descricao,
                    imagem,
                    favorito,
                    veses_usadas
                ) VALUES (?, ?, ?, ?, ?, ?, ?, FALSE, 0)`,
                [
                    usuarioId,
                    dados.categoriaId,
                    dados.nome,
                    dados.tamanho,
                    dados.marca,
                    dados.descricao,
                    caminhoImagem
                ]
            );

            responderJSON(res, 201, {
                sucesso: true,
                mensagem: "Roupa cadastrada com sucesso.",
                roupaId: resultado.insertId,
                imagem: caminhoImagem
            });

        } catch (erro) {

            // Se o cadastro falhar, remove a imagem salva
            if (caminhoImagem) {
                await excluirImagem(caminhoImagem);
            }

            throw erro;
        }

        return true;
    }


    // =====================================
    // GET /api/roupas/:id
    // BUSCAR UMA ROUPA
    // =====================================

    const rotaRoupa = url.pathname.match(
        /^\/api\/roupas\/(\d+)$/
    );

    if (
        req.method === "GET" &&
        rotaRoupa
    ) {

        const roupaId = Number(rotaRoupa[1]);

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
            FROM roupas r
            INNER JOIN categorias c
                ON c.id = r.categoria_id
            WHERE r.id = ?
            AND r.usuario_id = ?`,
            [roupaId, usuarioId]
        );

        if (roupas.length === 0) {

            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Roupa não encontrada."
            });

            return true;
        }

        responderJSON(res, 200, {
            sucesso: true,
            roupa: roupas[0]
        });

        return true;
    }


    // =====================================
    // PUT /api/roupas/:id
    // ATUALIZAR ROUPA
    // =====================================

    if (
        req.method === "PUT" &&
        rotaRoupa
    ) {

        const roupaId = Number(rotaRoupa[1]);

        const { campos, arquivo } = await receberMultipart(req);

        const dados = validarRoupa(campos);

        await verificarCategoria(dados.categoriaId);

        const [roupas] = await pool.execute(
            `SELECT imagem
            FROM roupas
            WHERE id = ?
            AND usuario_id = ?`,
            [roupaId, usuarioId]
        );

        if (roupas.length === 0) {

            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Roupa não encontrada."
            });

            return true;
        }

        const imagemAntiga = roupas[0].imagem;

        let novaImagem = null;

        try {

            if (arquivo) {
                novaImagem = await salvarImagem(arquivo);
            }

            const imagemFinal = novaImagem || imagemAntiga;

            await pool.execute(
                `UPDATE roupas
                SET
                    categoria_id = ?,
                    nome = ?,
                    tamanho = ?,
                    marca = ?,
                    descricao = ?,
                    imagem = ?
                WHERE id = ?
                AND usuario_id = ?`,
                [
                    dados.categoriaId,
                    dados.nome,
                    dados.tamanho,
                    dados.marca,
                    dados.descricao,
                    imagemFinal,
                    roupaId,
                    usuarioId
                ]
            );

            // Só exclui a imagem antiga depois de atualizar o banco
            if (novaImagem && imagemAntiga) {
                await excluirImagem(imagemAntiga);
            }

            responderJSON(res, 200, {
                sucesso: true,
                mensagem: "Roupa atualizada com sucesso.",
                imagem: imagemFinal
            });

        } catch (erro) {

            // Se a atualização falhar, remove a imagem nova
            if (novaImagem) {
                await excluirImagem(novaImagem);
            }

            throw erro;
        }

        return true;
    }


    // =====================================
    // DELETE /api/roupas/:id
    // EXCLUIR ROUPA
    // =====================================

    if (
        req.method === "DELETE" &&
        rotaRoupa
    ) {

        const roupaId = Number(rotaRoupa[1]);

        const [roupas] = await pool.execute(
            `SELECT imagem
            FROM roupas
            WHERE id = ?
            AND usuario_id = ?`,
            [roupaId, usuarioId]
        );

        if (roupas.length === 0) {

            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Roupa não encontrada."
            });

            return true;
        }

        await pool.execute(
            `DELETE FROM roupas
            WHERE id = ?
            AND usuario_id = ?`,
            [roupaId, usuarioId]
        );

        if (roupas[0].imagem) {
            await excluirImagem(roupas[0].imagem);
        }

        responderJSON(res, 200, {
            sucesso: true,
            mensagem: "Roupa excluída com sucesso."
        });

        return true;
    }


    // =====================================
    // PATCH /api/roupas/:id/favorito
    // MARCAR OU DESMARCAR FAVORITO
    // =====================================

    const rotaFavorito = url.pathname.match(
        /^\/api\/roupas\/(\d+)\/favorito$/
    );

    if (
        req.method === "PATCH" &&
        rotaFavorito
    ) {

        const roupaId = Number(rotaFavorito[1]);

        const dados = await receberJSON(req);

        if (typeof dados.favorito !== "boolean") {

            responderJSON(res, 400, {
                sucesso: false,
                mensagem: "Informe favorito como true ou false."
            });

            return true;
        }

        const [resultado] = await pool.execute(
            `UPDATE roupas
            SET favorito = ?
            WHERE id = ?
            AND usuario_id = ?`,
            [
                dados.favorito,
                roupaId,
                usuarioId
            ]
        );

        if (resultado.affectedRows === 0) {

            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Roupa não encontrada."
            });

            return true;
        }

        responderJSON(res, 200, {
            sucesso: true,
            mensagem: dados.favorito
                ? "Roupa adicionada aos favoritos."
                : "Roupa removida dos favoritos.",
            favorito: dados.favorito
        });

        return true;
    }


    // Nenhuma rota correspondente foi encontrada
    return false;
}
