
import { pool } from "../database/db.js";
import { responderJSON } from "../utils/responder.js";
import { receberMultipart } from "../utils/receberMultipart.js";
import { receberJSON } from "../utils/receberJSON.js";
import { exigirLogin } from "../middlewares/autenticacao.js";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { mkdir, writeFile, unlink } from "node:fs/promises";

const PASTA_UPLOAD = path.resolve("uploads/roupas");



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

    const marcaRecebida = campos.marca;

        console.log(
            "MARCA ANTES DA VALIDAÇÃO:",
            JSON.stringify(marcaRecebida)
        );

        const marca = marcaRecebida?.trim() || null;

        console.log(
            "MARCA DEPOIS DA VALIDAÇÃO:",
            JSON.stringify(marca)
        );

    let favorito = null;

    if (campos.favorito !== undefined) {

        if (
            campos.favorito === "1" ||
            campos.favorito === "true"
        ) {
            favorito = 1;

        } else if (
            campos.favorito === "0" ||
            campos.favorito === "false"
        ) {
            favorito = 0;

        } else {
            const erro = new Error(
                "O campo favorito deve ser 1, 0, true ou false."
            );

            erro.status = 400;
            throw erro;
        }
    }

    return {
        nome,
        categoriaId,
        tamanho: campos.tamanho?.trim() || null,
        marca,
        descricao: campos.descricao?.trim() || null,
        favorito
    };
}


async function salvarImagem(arquivo) {

    if (!arquivo || !arquivo.buffer?.length) {
        return null;
    }

    const buffer = arquivo.buffer;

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
            Buffer.from([
                0x89, 0x50, 0x4E, 0x47,
                0x0D, 0x0A, 0x1A, 0x0A
            ])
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


async function excluirImagem(caminhoBanco) {

    if (!caminhoBanco) {
        return;
    }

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



async function buscarRoupaAtualizada(roupaId, usuarioId) {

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

    return roupas[0] || null;
}



export async function roupasRoutes(req, res, url) {

    // Todas as rotas de roupas exigem login
    if (!url.pathname.startsWith("/api/roupas")) {
        return false;
    }

    const usuarioId = exigirLogin(req, res);

    if (!usuarioId) {
        return true;
    }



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


    if (
        req.method === "POST" &&
        url.pathname === "/api/roupas"
    ) {

        const { campos, arquivo } = await receberMultipart(req);
        console.log("TODOS OS CAMPOS RECEBIDOS:", campos);
        console.log("VALOR DE MARCA:", campos.marca);
        console.log("CHAVES RECEBIDAS:", Object.keys(campos));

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
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                [
                    usuarioId,
                    dados.categoriaId,
                    dados.nome,
                    dados.tamanho,
                    dados.marca,
                    dados.descricao,
                    caminhoImagem,
                    dados.favorito ?? 0
                ]
            );

            const roupa = await buscarRoupaAtualizada(
                resultado.insertId,
                usuarioId
            );

            responderJSON(res, 201, {
                sucesso: true,
                mensagem: "Roupa cadastrada com sucesso.",
                roupa
            });

        } catch (erro) {

            if (caminhoImagem) {
                await excluirImagem(caminhoImagem);
            }

            throw erro;
        }

        return true;
    }


    const rotaRoupa = url.pathname.match(
        /^\/api\/roupas\/(\d+)$/
    );



    if (
        req.method === "GET" &&
        rotaRoupa
    ) {

        const roupaId = Number(rotaRoupa[1]);

        const roupa = await buscarRoupaAtualizada(
            roupaId,
            usuarioId
        );

        if (!roupa) {

            responderJSON(res, 404, {
                sucesso: false,
                mensagem: "Roupa não encontrada."
            });

            return true;
        }

        responderJSON(res, 200, {
            sucesso: true,
            roupa
        });

        return true;
    }


    if (
        req.method === "PUT" &&
        rotaRoupa
    ) {

        const roupaId = Number(rotaRoupa[1]);

        const { campos, arquivo } = await receberMultipart(req);

        console.log("CAMPOS RECEBIDOS NO PUT:", campos);


        const dados = validarRoupa(campos);

        console.log("DADOS VALIDADOS:", dados);
        console.log("MARCA VALIDADA:", dados.marca);

        await verificarCategoria(dados.categoriaId);

        const [roupas] = await pool.execute(
            `SELECT imagem, favorito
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
        let atualizacaoConcluida = false;

        try {

            if (arquivo) {
                novaImagem = await salvarImagem(arquivo);
            }

            const imagemFinal = novaImagem || imagemAntiga;

            const favoritoFinal = dados.favorito;


            const valoresSQL = [
                dados.categoriaId,
                dados.nome,
                dados.tamanho,
                dados.marca,
                dados.descricao,
                imagemFinal,
                favoritoFinal,
                roupaId,
                usuarioId
            ];

            console.log("VALORES ENVIADOS AO MYSQL:", valoresSQL);


            await pool.execute(
                `UPDATE roupas
                SET
                    categoria_id = ?,
                    nome = ?,
                    tamanho = ?,
                    marca = ?,
                    descricao = ?,
                    imagem = ?,
                    favorito = COALESCE(?, favorito)
                WHERE id = ?
                AND usuario_id = ?`,
                valoresSQL
            );

            atualizacaoConcluida = true;

            if (novaImagem && imagemAntiga) {
                await excluirImagem(imagemAntiga);
            }

            const roupaAtualizada = await buscarRoupaAtualizada(
                roupaId,
                usuarioId
            );

            console.log("ROUPA APÓS UPDATE:", roupaAtualizada);

            responderJSON(res, 200, {
                sucesso: true,
                mensagem: "Roupa atualizada com sucesso.",
                roupa: roupaAtualizada
            });

        } catch (erro) {

            if (novaImagem && !atualizacaoConcluida) {
                await excluirImagem(novaImagem);
            }

            throw erro;
        }

        return true;
    }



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


    return false;
}
