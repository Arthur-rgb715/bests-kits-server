
import Busboy from "busboy";

export async function receberMultipart(req) {

    return new Promise((resolve, reject) => {

        let busboy;

        try {

            busboy = Busboy({
                headers: req.headers,
                limits: {
                    fileSize: 5 * 1024 * 1024, // 5 MB
                    files: 1,
                    fields: 10
                }
            });

        } catch (erro) {

            const erroFormato = new Error(
                "Requisição multipart/form-data inválida."
            );

            erroFormato.status = 400;

            reject(erroFormato);
            return;
        }

        const campos = {};
        let arquivo = null;
        let erroRecebimento = null;

        busboy.on("field", (nome, valor) => {

            campos[nome] = valor;

        });

        busboy.on("file", (nome, stream, informacoes) => {

            const partes = [];

            if (nome !== "imagem") {

                erroRecebimento = new Error(
                    "O campo do arquivo deve se chamar imagem."
                );

                erroRecebimento.status = 400;

                stream.resume();
                return;
            }

            stream.on("data", (parte) => {
                partes.push(parte);
            });

            stream.on("limit", () => {

                erroRecebimento = new Error(
                    "A imagem não pode ultrapassar 5 MB."
                );

                erroRecebimento.status = 413;

            });

            stream.on("end", () => {

                if (stream.truncated) {
                    return;
                }

                arquivo = {
                    buffer: Buffer.concat(partes),
                    nomeOriginal: informacoes.filename,
                    tipo: informacoes.mimeType
                };

            });

        });

        busboy.on("error", reject);

        busboy.on("close", () => {

            if (erroRecebimento) {
                reject(erroRecebimento);
                return;
            }

            resolve({
                campos,
                arquivo
            });

        });

        req.pipe(busboy);

    });
}
