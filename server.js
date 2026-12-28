'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = path.join(__dirname, 'dist');
const PUBLIC_DIR = path.join(__dirname, 'public');

const app = express();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'quiet-tree' });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '1d' }));
}
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR, { maxAge: '1d' }));
}

app.get('*', (_req, res) => {
  const distIndex = path.join(DIST_DIR, 'index.html');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(fs.existsSync(distIndex) ? distIndex : path.join(__dirname, 'index.html'));
});

let server;
if (require.main === module) {
  server = app.listen(PORT, HOST, () => {
    console.log(`QuietTree listening on http://${HOST}:${PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    if (server) {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 8000).unref();
    } else {
      process.exit(0);
    }
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { app };
