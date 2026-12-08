
import Busboy from "busboy";

export async function readMultipart(req) {

    return new Promise((resolve, reject) => {

        const contentType = req.headers["content-type"];

        if (
            !contentType ||
            !contentType.includes("multipart/form-data") ||
            !contentType.includes("boundary=")
        ) {

            const error = new Error(
                "Send the data using multipart/form-data with a boundary."
            );

            error.status = 400;

            reject(error);
            return;
        }

        let busboy;

        try {

            busboy = Busboy({
                headers: req.headers,
                limits: {
                    fileSize: 5 * 1024 * 1024,
                    files: 1,
                    fields: 10
                }
            });

        } catch (error) {

            console.error("Busboy error:", error);

            const formatError = new Error(
                "Invalid multipart/form-data request."
            );

            formatError.status = 400;

            reject(formatError);
            return;
        }

        const fields = {};
        let file = null;
        let receivingError = null;

        busboy.on("field", (name, value) => {

            const fieldName = name.trim();

            fields[fieldName] = value;

        });

        busboy.on("file", (name, stream, information) => {

            const chunks = [];

            if (name !== "image") {

                receivingError = new Error(
                    "The file field must be named image."
                );

                receivingError.status = 400;

                stream.resume();
                return;
            }

            stream.on("data", (chunk) => {
                chunks.push(chunk);
            });

            stream.on("limit", () => {

                receivingError = new Error(
                    "The image cannot exceed 5 MB."
                );

                receivingError.status = 413;

            });

            stream.on("end", () => {

                if (stream.truncated) {
                    return;
                }

                file = {
                    buffer: Buffer.concat(chunks),
                    originalName: information.filename,
                    mimeType: information.mimeType
                };

            });

        });

        busboy.on("error", (error) => {
            reject(error);
        });

        busboy.on("close", () => {

            if (receivingError) {
                reject(receivingError);
                return;
            }

            resolve({
                fields,
                file
            });

        });

        req.pipe(busboy);

    });

}
