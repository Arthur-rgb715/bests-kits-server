
export function responderJSON(res, status, dados) {

    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8"
    });

    return res.end(JSON.stringify(dados));
}
