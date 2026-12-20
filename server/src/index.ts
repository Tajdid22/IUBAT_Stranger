import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env, origins } from './config/env';
import routes from './routes';
import { initSockets } from './sockets';
import { errorHandler, globalLimiter, originCheck } from './middleware/security';
import { store } from './services/store';

const app = express();
app.set('trust proxy', env.TRUST_PROXY ? 1 : false);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());
app.use(globalLimiter);
app.use(originCheck);

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api', routes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
app.use(errorHandler);

const server = http.createServer(app);
initSockets(server);

server.listen(env.PORT, () => {
  console.log(`IUBAT STRANGER server running on http://localhost:${env.PORT}`);
  store.prune();
  setInterval(() => store.prune(), 6 * 3600_000).unref();
});

const shutdown = () => {
  store.flush();
  server.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
