
export function sendJSON(res, status, data) {

    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8"
    });

    return res.end(JSON.stringify(data));
}
