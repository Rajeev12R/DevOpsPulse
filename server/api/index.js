import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { validateEnv } from '../src/config/env.js';

const app = createApp();
let readyPromise = null;

async function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      validateEnv();
      await connectDatabase();
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export default async function handler(req, res) {
  await ensureReady();
  return app(req, res);
}
