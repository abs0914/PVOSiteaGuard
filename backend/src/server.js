const app = require('./app');
const config = require('./config');
const healthMonitor = require('./services/healthMonitor');

const server = app.listen(config.port, () => {
  console.log(`PVO SiteGuard backend listening on :${config.port} (${config.env})`);
});

healthMonitor.start();

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`${sig} received, shutting down`);
    healthMonitor.stop();
    server.close(() => process.exit(0));
  });
}
