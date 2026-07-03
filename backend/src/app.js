const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();

app.set('trust proxy', 1); // behind Nginx
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow non-browser clients (mobile app, curl) with no Origin header.
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json({ limit: '256kb' }));
app.use('/api', apiLimiter);

// Internal callbacks must only ever be reachable from localhost. Nginx also
// blocks /api/internal externally; this is defence in depth.
app.use('/api/internal', (req, res, next) => {
  const ip = req.socket.remoteAddress;
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return next();
  return res.status(403).json({ error: 'Forbidden' });
});

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'pvo-siteguard' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/sites', require('./routes/sites'));
app.use('/api/cameras', require('./routes/cameras'));
app.use('/api/pairing', require('./routes/pairing'));
app.use('/api/events', require('./routes/events'));
app.use('/api/internal', require('./routes/internal'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'CORS origin not allowed' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
