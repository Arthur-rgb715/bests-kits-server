
import { usuarioRoutes } from "./usuarioRoutes.js";
import { roupasRoutes } from "./roupasRoutes.js";

import { responderJSON } from "../utils/responder.js";


export async function routes(req, res) {

    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    try {


        const usuarioAtendido = await usuarioRoutes(req, res, url);

        if (usuarioAtendido) {
            return;
        }



        const roupasAtendidas = await roupasRoutes(req, res, url);

        if (roupasAtendidas) {
            return;
        }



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



        if (
            req.method === "GET" &&
            url.pathname === "/api/categorias"
        ) {

            return responderJSON(res, 501, {
                sucesso: false,
                mensagem: "Listagem de categorias ainda não implementada."
            });
        }


        return responderJSON(res, 404, {
            sucesso: false,
            mensagem: "Rota não encontrada."
        });

    } catch (erro) {

        console.error("Erro nas rotas:", erro);

        if (res.writableEnded) {
            return;
        }

        if (erro.status === 400 || erro.status === 413) {

            return responderJSON(res, erro.status, {
                sucesso: false,
                mensagem: erro.message
            });
        }

        if (erro.code === "ER_DUP_ENTRY") {

            return responderJSON(res, 409, {
                sucesso: false,
                mensagem: "Já existe um registro com esses dados."
            });
        }

        return responderJSON(res, 500, {
            sucesso: false,
            mensagem: "Erro interno no servidor."
        });
    }
}

