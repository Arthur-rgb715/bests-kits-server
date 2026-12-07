
import { pool } from "../database/db.js";
import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";

const sessoes = new Map();

const TEMPO_SESSAO = 24 * 60 * 60 * 1000;
const COOKIE_SESSAO = "melhoreskits_session";


function responderJSON(res, status, dados) {

    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8"
    });

    return res.end(JSON.stringify(dados));
}


async function receberJSON(req) {

    let corpo = "";

    for await (const parte of req) {

        corpo += parte;

        if (Buffer.byteLength(corpo, "utf8") > 1_000_000) {
            const erro = new Error("Corpo da requisição muito grande.");
            erro.status = 413;
            throw erro;
        }
    }

    try {

        const dados = JSON.parse(corpo);

        if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
            const erro = new Error("Formato JSON inválido.");
            erro.status = 400;
            throw erro;
        }

        return dados;

    } catch (erro) {

        if (erro.status) throw erro;

        const erroJSON = new Error("JSON inválido.");
        erroJSON.status = 400;
        throw erroJSON;
    }
}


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


function criarSessao(res, usuarioId) {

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


function exigirLogin(req, res) {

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

export async function routes(req, res) {

    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    try {


        if (
            req.method === "POST" &&
            url.pathname === "/api/usuarios"
        ) {

            const { nome, email, senha } = await receberJSON(req);

            if (
                typeof nome !== "string" ||
                typeof email !== "string" ||
                typeof senha !== "string" ||
                !nome.trim() ||
                !email.trim() ||
                !senha
            ) {

                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "Preencha todos os campos corretamente."
                });
            }

            const nomeFinal = nome.trim();
            const emailFinal = email.trim().toLowerCase();

            if (nomeFinal.length > 100) {
                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "O nome deve ter no máximo 100 caracteres."
                });
            }

            if (
                emailFinal.length > 150 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFinal)
            ) {

                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "Informe um email válido."
                });
            }

            if (senha.length < 6 || senha.length > 72) {

                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "A senha deve ter entre 6 e 72 caracteres."
                });
            }


            const [usuariosExistentes] = await pool.execute(
                `SELECT id FROM usuario WHERE email = ?`,
                [emailFinal]
            );

            if (usuariosExistentes.length > 0) {

                return responderJSON(res, 409, {
                    sucesso: false,
                    mensagem: "Este email já está cadastrado."
                });
            }


            const senhaHash = await bcrypt.hash(senha, 10);


            const [resultado] = await pool.execute(
                `INSERT INTO usuario (nome, email, senha)
                 VALUES (?, ?, ?)`,
                [nomeFinal, emailFinal, senhaHash]
            );

            return responderJSON(res, 201, {
                sucesso: true,
                mensagem: "Usuário cadastrado com sucesso!",

                usuario: {
                    id: resultado.insertId,
                    nome: nomeFinal,
                    email: emailFinal
                }
            });
        }

        if (
            req.method === "POST" &&
            url.pathname === "/api/login"
        ) {

            const { email, senha } = await receberJSON(req);

            if (
                typeof email !== "string" ||
                typeof senha !== "string" ||
                !email.trim() ||
                !senha
            ) {

                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "Informe email e senha."
                });
            }

            const emailFinal = email.trim().toLowerCase();


            const [usuarios] = await pool.execute(
                `SELECT id, nome, email, senha
                 FROM usuario
                 WHERE email = ?`,
                [emailFinal]
            );

            if (usuarios.length === 0) {

                return responderJSON(res, 401, {
                    sucesso: false,
                    mensagem: "Email ou senha incorretos."
                });
            }

            const usuario = usuarios[0];



            const senhaValida = await bcrypt.compare(
                senha,
                usuario.senha
            );

            if (!senhaValida) {

                return responderJSON(res, 401, {
                    sucesso: false,
                    mensagem: "Email ou senha incorretos."
                });
            }



            criarSessao(res, usuario.id);

            return responderJSON(res, 200, {
                sucesso: true,
                mensagem: "Login realizado com sucesso!",

                usuario: {
                    id: usuario.id,
                    nome: usuario.nome,
                    email: usuario.email
                }
            });
        }


        if (
            req.method === "POST" &&
            url.pathname === "/api/logout"
        ) {

            const token = lerCookie(req, COOKIE_SESSAO);

            if (token) {
                sessoes.delete(token);
            }

            res.setHeader(
                "Set-Cookie",
                `${COOKIE_SESSAO}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
            );

            return responderJSON(res, 200, {
                sucesso: true,
                mensagem: "Logout realizado com sucesso!"
            });
        }


        if (
            req.method === "GET" &&
            url.pathname === "/api/perfil"
        ) {

            const usuarioId = exigirLogin(req, res);

            if (!usuarioId) return;

            const [usuarios] = await pool.execute(
                `SELECT id, nome, email, foto_perfil, criado_em
                 FROM usuario
                 WHERE id = ?`,
                [usuarioId]
            );

            if (usuarios.length === 0) {

                return responderJSON(res, 404, {
                    sucesso: false,
                    mensagem: "Usuário não encontrado."
                });
            }

            return responderJSON(res, 200, {
                sucesso: true,
                usuario: usuarios[0]
            });
        }

        if (
            req.method === "PUT" &&
            url.pathname === "/api/perfil"
        ) {

            const usuarioId = exigirLogin(req, res);

            if (!usuarioId) return;

            const { nome, email } = await receberJSON(req);

            if (
                typeof nome !== "string" ||
                typeof email !== "string" ||
                !nome.trim() ||
                !email.trim()
            ) {

                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "Informe nome e email."
                });
            }

            const nomeFinal = nome.trim();
            const emailFinal = email.trim().toLowerCase();

            if (
                nomeFinal.length > 100 ||
                emailFinal.length > 150 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFinal)
            ) {

                return responderJSON(res, 400, {
                    sucesso: false,
                    mensagem: "Nome ou email inválido."
                });
            }

            await pool.execute(
                `UPDATE usuario
                 SET nome = ?, email = ?
                 WHERE id = ?`,
                [nomeFinal, emailFinal, usuarioId]
            );

            return responderJSON(res, 200, {
                sucesso: true,
                mensagem: "Perfil atualizado com sucesso!",

                usuario: {
                    id: usuarioId,
                    nome: nomeFinal,
                    email: emailFinal
                }
            });
        }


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

        console.error(erro);

        if (res.writableEnded) return;

        if (erro.status === 400 || erro.status === 413) {

            return responderJSON(res, erro.status, {
                sucesso: false,
                mensagem: erro.message
            });
        }

        if (erro.code === "ER_DUP_ENTRY") {

            return responderJSON(res, 409, {
                sucesso: false,
                mensagem: "Este email já está cadastrado."
            });
        }

        return responderJSON(res, 500, {
            sucesso: false,
            mensagem: "Erro interno no servidor."
        });
    }
}
