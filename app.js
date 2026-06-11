// Import Express.js
const express = require('express');

// Create an Express app
const app = express();

// Trust proxy headers such as X-Forwarded-For when running behind a tunnel/load balancer.
app.set('trust proxy', true);

// Middleware to parse JSON bodies
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf.toString('utf8');
  }
}));

// Set port and verify_token
const port = process.env.PORT || 3000;
const verifyToken = process.env.VERIFY_TOKEN;

// Route for GET requests
app.get('/', (req, res) => {
  const { 'hub.mode': mode, 'hub.challenge': challenge, 'hub.verify_token': token } = req.query;

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('WEBHOOK VERIFIED');
    res.status(200).send(challenge);
  } else {
    res.status(403).end();
  }
});

// Route for POST requests
app.post('/', (req, res) => {
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const startedAt = process.hrtime.bigint();
  const forwardedFor = req.headers['x-forwarded-for'];
  const sender = (typeof forwardedFor === 'string' && forwardedFor.split(',')[0].trim())
    || req.headers['x-real-ip']
    || req.socket.remoteAddress
    || req.ip;

  console.log(`\n\nWebhook received ${timestamp}\n`);
  console.log(`Request ID: ${requestId}`);
  console.log(`Sender IP/host: ${sender}`);
  console.log(JSON.stringify({
    requestId,
    receivedAt: timestamp,
    sender,
    request: {
      method: req.method,
      originalUrl: req.originalUrl,
      url: req.url,
      path: req.path,
      protocol: req.protocol,
      secure: req.secure,
      httpVersion: req.httpVersion,
      hostname: req.hostname,
      host: req.get('host'),
      ip: req.ip,
      ips: req.ips,
      query: req.query,
      params: req.params
    },
    senderDetails: {
      xForwardedFor: req.headers['x-forwarded-for'],
      xRealIp: req.headers['x-real-ip'],
      forwarded: req.headers.forwarded,
      remoteAddress: req.socket.remoteAddress,
      remotePort: req.socket.remotePort,
      localAddress: req.socket.localAddress,
      localPort: req.socket.localPort
    },
    headers: req.headers,
    rawHeaders: req.rawHeaders,
    bodyLength: req.rawBody ? Buffer.byteLength(req.rawBody) : 0,
    rawBody: req.rawBody,
    body: req.body
  }, null, 2));

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1000000;
    console.log(JSON.stringify({
      requestId,
      response: {
        statusCode: res.statusCode,
        statusMessage: res.statusMessage,
        durationMs: Number(durationMs.toFixed(2)),
        headers: res.getHeaders()
      }
    }, null, 2));
  });

  res.status(200).end();
});

// Start the server
app.listen(port, () => {
  console.log(`\nListening on port ${port}\n`);
});
