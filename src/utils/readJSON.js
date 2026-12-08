
export async function readJSON(req) {

    let body = "";

    for await (const chunk of req) {

        body += chunk;

        if (Buffer.byteLength(body, "utf8") > 1_000_000) {

            const error = new Error(
                "Request body is too large."
            );

            error.status = 413;

            throw error;
        }
    }

    try {

        const data = JSON.parse(body);

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {

            const error = new Error("Invalid JSON format.");

            error.status = 400;

            throw error;
        }

        return data;

    } catch (error) {

        if (error.status) {
            throw error;
        }

        const jsonError = new Error("Invalid JSON.");

        jsonError.status = 400;

        throw jsonError;
    }
}
