// TEMPORARY dev server so Member 5 can test /api/sync before the real backend exists. Do not submit.
const express = require('express');
const path = require('node:path');
const { createSyncRouter } = require('./src/modules/sync/sync');

const store = new Map(); // in-memory "database"
const repo = { exists: (id) => store.has(id), save: (r) => store.set(r.id, r) };

const app = express();
app.use(express.json());
app.use('/api/sync', createSyncRouter(repo));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/dev/results', (req, res) => res.json([...store.values()]));
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.listen(3000, () => console.log('Dev sync server running at http://localhost:3000'));