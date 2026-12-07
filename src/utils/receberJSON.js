
export async function receberJSON(req) {

    let corpo = "";

    for await (const parte of req) {

        corpo += parte;

        if (Buffer.byteLength(corpo, "utf8") > 1_000_000) {

            const erro = new Error(
                "Corpo da requisição muito grande."
            );

            erro.status = 413;

            throw erro;
        }
    }

    try {

        const dados = JSON.parse(corpo);

        if (
            !dados ||
            typeof dados !== "object" ||
            Array.isArray(dados)
        ) {

            const erro = new Error("Formato JSON inválido.");

            erro.status = 400;

            throw erro;
        }

        return dados;

    } catch (erro) {


        if (erro.status) {
            throw erro;
        }


        const erroJSON = new Error("JSON inválido.");

        erroJSON.status = 400;

        throw erroJSON;
    }
}
