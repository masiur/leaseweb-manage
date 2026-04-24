require('dotenv').config();

const path = require('path');
const express = require('express');
const leaseweb = require('./leaseweb');

const app = express();
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function actionPayload(result, message) {
  return {
    ok: true,
    status: result.status,
    message,
    data: result.data || null
  };
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    apiBaseUrl: leaseweb.getBaseUrl(),
    hasApiKey: Boolean(process.env.LEASEWEB_API_KEY)
  });
});

app.get('/api/vps', asyncRoute(async (req, res) => {
  const result = await leaseweb.listVps(req.query);
  res.status(result.status).json(result.data);
}));

app.get('/api/vps/:id', asyncRoute(async (req, res) => {
  const result = await leaseweb.getVps(req.params.id);
  res.status(result.status).json(result.data);
}));

app.post('/api/vps/:id/start', asyncRoute(async (req, res) => {
  const result = await leaseweb.startVps(req.params.id);
  res.status(result.status).json(actionPayload(result, 'Start request accepted.'));
}));

app.post('/api/vps/:id/stop', asyncRoute(async (req, res) => {
  const result = await leaseweb.stopVps(req.params.id);
  res.status(result.status).json(actionPayload(result, 'Stop request accepted.'));
}));

app.post('/api/vps/:id/reboot', asyncRoute(async (req, res) => {
  const result = await leaseweb.rebootVps(req.params.id);
  res.status(result.status).json(actionPayload(result, 'Reboot request accepted.'));
}));

app.get('/api/vps/:id/images', asyncRoute(async (req, res) => {
  const result = await leaseweb.listReinstallImages(req.params.id, req.query);
  res.status(result.status).json(result.data);
}));

app.post('/api/vps/:id/reinstall', asyncRoute(async (req, res) => {
  const { imageId } = req.body || {};

  if (!imageId || typeof imageId !== 'string') {
    res.status(400).json({
      error: 'imageId is required.'
    });
    return;
  }

  const result = await leaseweb.reinstallVps(req.params.id, imageId);
  res.status(result.status).json(actionPayload(result, 'Reinstall request accepted.'));
}));

app.use((req, res) => {
  res.status(404).json({
    error: 'Not found'
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof leaseweb.LeasewebApiError) {
    res.status(error.status || 500).json({
      error: error.message,
      details: error.details || null
    });
    return;
  }

  console.error(error);

  res.status(500).json({
    error: 'Unexpected server error.'
  });
});

app.listen(port, host, () => {
  console.log(`Leaseweb manager listening at http://${host}:${port}`);
});
