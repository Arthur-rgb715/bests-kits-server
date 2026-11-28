
import http from 'http';
import dotenv from 'dotenv';
import { routes } from './src/routes/routes.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
    routes(req, res);
});

server.listen(PORT, () => {
    console.log(`Server running  http://localhost:${PORT}`);
});

server.on('error', (erro) => {
    console.error('Erro ao iniciar o servidor:', erro.message);
});
