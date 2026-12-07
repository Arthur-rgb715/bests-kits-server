

import { usuarioRoutes } from "./usuarioRoutes.js";

function responderJSON(res, status, dados) {

    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8"
    });

    return res.end(JSON.stringify(dados));
}


export async function routes(req, res) {

    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    try {

        // =====================================
        // ROTAS DE USUÁRIO
        // =====================================

        const usuarioAtendido = await usuarioRoutes(req, res, url);

        if (usuarioAtendido) {
            return;
        }


        // =====================================
        // ROTAS DE ROUPAS
        // =====================================

        if (
            req.method === "GET" &&
            url.pathname === "/api/roupas"
        ) {

            return responderJSON(res, 501, {
                sucesso: false,
                mensagem: "Listagem de roupas ainda não implementada."
            });
        }

        if (
            req.method === "POST" &&
            url.pathname === "/api/roupas"
        ) {

            return responderJSON(res, 501, {
                sucesso: false,
                mensagem: "Cadastro de roupas ainda não implementado."
            });
        }


        // =====================================
        // ROTAS DE LOOKS
        // =====================================

        if (
            req.method === "GET" &&
            url.pathname === "/api/looks"
        ) {

            return responderJSON(res, 501, {
                sucesso: false,
                mensagem: "Listagem de looks ainda não implementada."
            });
        }

        if (
            req.method === "POST" &&
            url.pathname === "/api/looks"
        ) {

            return responderJSON(res, 501, {
                sucesso: false,
                mensagem: "Cadastro de looks ainda não implementado."
            });
        }


        // =====================================
        // ROTAS DE CATEGORIAS
        // =====================================

        if (
            req.method === "GET" &&
            url.pathname === "/api/categorias"
        ) {

            return responderJSON(res, 501, {
                sucesso: false,
                mensagem: "Listagem de categorias ainda não implementada."
            });
        }


        // =====================================
        // ROTA NÃO ENCONTRADA
        // =====================================

        return responderJSON(res, 404, {
            sucesso: false,
            mensagem: "Rota não encontrada."
        });

    } catch (erro) {

        console.error("Erro nas rotas:", erro);

        if (res.writableEnded) {
            return;
        }

        // Erros de validação e tamanho do corpo
        if (erro.status === 400 || erro.status === 413) {

            return responderJSON(res, erro.status, {
                sucesso: false,
                mensagem: erro.message
            });
        }

        // Registro duplicado no banco de dados
        if (erro.code === "ER_DUP_ENTRY") {

            return responderJSON(res, 409, {
                sucesso: false,
                mensagem: "Já existe um registro com esses dados."
            });
        }

        // Erro interno
        return responderJSON(res, 500, {
            sucesso: false,
            mensagem: "Erro interno no servidor."
        });
    }
}
