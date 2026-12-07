
import { pool } from "../database/db.js";
import bcrypt from "bcrypt";

import { responderJSON } from "../utils/responder.js";
import { receberJSON } from "../utils/receberJSON.js";

import {
    criarSessao,
    exigirLogin,
    encerrarSessao
} from "../middlewares/autenticacao.js";


export async function usuarioRoutes(req, res, url) {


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
            responderJSON(res, 400, {
                erro: "Preencha todos os campos corretamente."
            });

            return true;
        }

        const nomeFormatado = nome.trim();
        const emailFormatado = email.trim().toLowerCase();


        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailValido.test(emailFormatado)) {
            responderJSON(res, 400, {
                erro: "Informe um email válido."
            });

            return true;
        }


        if (nomeFormatado.length > 100) {
            responderJSON(res, 400, {
                erro: "O nome deve ter no máximo 100 caracteres."
            });

            return true;
        }


        if (senha.length < 6) {
            responderJSON(res, 400, {
                erro: "A senha deve possuir pelo menos 6 caracteres."
            });

            return true;
        }

        if (Buffer.byteLength(senha, "utf8") > 72) {
            responderJSON(res, 400, {
                erro: "A senha deve possuir no máximo 72 bytes."
            });

            return true;
        }


        const [usuariosExistentes] = await pool.execute(
            "SELECT id FROM usuario WHERE email = ?",
            [emailFormatado]
        );

        if (usuariosExistentes.length > 0) {
            responderJSON(res, 409, {
                erro: "Este email já está cadastrado."
            });

            return true;
        }


        const senhaHash = await bcrypt.hash(senha, 10);

        const [resultado] = await pool.execute(
            `INSERT INTO usuario (nome, email, senha)
             VALUES (?, ?, ?)`,
            [
                nomeFormatado,
                emailFormatado,
                senhaHash
            ]
        );

        responderJSON(res, 201, {
            mensagem: "Usuário cadastrado com sucesso!",
            usuario: {
                id: resultado.insertId,
                nome: nomeFormatado,
                email: emailFormatado
            }
        });

        return true;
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
            responderJSON(res, 400, {
                erro: "Informe o email e a senha."
            });

            return true;
        }

        const emailFormatado = email.trim().toLowerCase();

        const [usuarios] = await pool.execute(
            `SELECT id, nome, email, senha
             FROM usuario
             WHERE email = ?`,
            [emailFormatado]
        );

        if (usuarios.length === 0) {
            responderJSON(res, 401, {
                erro: "Email ou senha incorretos."
            });

            return true;
        }

        const usuario = usuarios[0];

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha
        );

        if (!senhaCorreta) {
            responderJSON(res, 401, {
                erro: "Email ou senha incorretos."
            });

            return true;
        }

        criarSessao(res, usuario.id);

        responderJSON(res, 200, {
            mensagem: "Login realizado com sucesso!",
            usuario: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email
            }
        });

        return true;
    }



    if (
        req.method === "POST" &&
        url.pathname === "/api/logout"
    ) {

        // Encerrar sessão e limpar cookie
        encerrarSessao(req, res);

        responderJSON(res, 200, {
            mensagem: "Logout realizado com sucesso!"
        });

        return true;
    }


    if (
        req.method === "GET" &&
        url.pathname === "/api/perfil"
    ) {

        const usuarioId = exigirLogin(req, res);

        if (!usuarioId) {
            return true;
        }

        // Buscar informações do usuário
        const [usuarios] = await pool.execute(
            `SELECT id, nome, email, foto_perfil, criado_em
             FROM usuario
             WHERE id = ?`,
            [usuarioId]
        );

        if (usuarios.length === 0) {
            responderJSON(res, 404, {
                erro: "Usuário não encontrado."
            });

            return true;
        }

        responderJSON(res, 200, {
            usuario: usuarios[0]
        });

        return true;
    }



    if (
        req.method === "PUT" &&
        url.pathname === "/api/perfil"
    ) {


        const usuarioId = exigirLogin(req, res);

        if (!usuarioId) {
            return true;
        }

        const { nome, email } = await receberJSON(req);
        if (
            typeof nome !== "string" ||
            typeof email !== "string" ||
            !nome.trim() ||
            !email.trim()
        ) {
            responderJSON(res, 400, {
                erro: "Informe o nome e o email."
            });

            return true;
        }

        const nomeFormatado = nome.trim();
        const emailFormatado = email.trim().toLowerCase();

        if (nomeFormatado.length > 100) {
            responderJSON(res, 400, {
                erro: "O nome deve ter no máximo 100 caracteres."
            });

            return true;
        }

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailValido.test(emailFormatado)) {
            responderJSON(res, 400, {
                erro: "Informe um email válido."
            });

            return true;
        }
        const [usuariosExistentes] = await pool.execute(
            `SELECT id
             FROM usuario
             WHERE email = ?
             AND id <> ?`,
            [
                emailFormatado,
                usuarioId
            ]
        );

        if (usuariosExistentes.length > 0) {
            responderJSON(res, 409, {
                erro: "Este email já está sendo utilizado por outro usuário."
            });

            return true;
        }
        await pool.execute(
            `UPDATE usuario
             SET nome = ?, email = ?
             WHERE id = ?`,
            [
                nomeFormatado,
                emailFormatado,
                usuarioId
            ]
        );

        responderJSON(res, 200, {
            mensagem: "Perfil atualizado com sucesso!",
            usuario: {
                id: usuarioId,
                nome: nomeFormatado,
                email: emailFormatado
            }
        });

        return true;
    }

    return false;
}
