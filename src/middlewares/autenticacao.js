
import { randomUUID } from "node:crypto";
import { responderJSON } from "../utils/responder.js";

const sessoes = new Map();
const TEMPO_SESSAO = 24 * 60 * 60 * 1000;

// Nome do cookie
const COOKIE_SESSAO = "melhoreskits_session";


function lerCookie(req, nome) {

    const cookies = req.headers.cookie || "";

    const lista = cookies.split(";");

    for (const item of lista) {

        const [chave, ...valor] = item.trim().split("=");

        if (chave === nome) {
            return valor.join("=");
        }
    }

    return null;
}


export function criarSessao(res, usuarioId) {

    const token = randomUUID();

    sessoes.set(token, {
        usuarioId,
        expiracao: Date.now() + TEMPO_SESSAO
    });

    res.setHeader(
        "Set-Cookie",
        `${COOKIE_SESSAO}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`
    );
}


function obterUsuarioId(req) {

    const token = lerCookie(req, COOKIE_SESSAO);

    if (!token) {
        return null;
    }

    const sessao = sessoes.get(token);

    if (!sessao) {
        return null;
    }

    if (Date.now() > sessao.expiracao) {

        sessoes.delete(token);

        return null;
    }

    return sessao.usuarioId;
}


export function exigirLogin(req, res) {

    const usuarioId = obterUsuarioId(req);

    if (!usuarioId) {

        responderJSON(res, 401, {
            sucesso: false,
            mensagem: "Você precisa estar autenticado."
        });

        return null;
    }

    return usuarioId;
}


export function encerrarSessao(req, res) {

    const token = lerCookie(req, COOKIE_SESSAO);

    if (token) {
        sessoes.delete(token);
    }

    res.setHeader(
        "Set-Cookie",
        `${COOKIE_SESSAO}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
    );

    responderJSON(res, 200, {
        sucesso: true,
        mensagem: "Logout realizado com sucesso."
    });
}
