// PM2 process file for the SiteGuard backend.
// Usage: pm2 start deploy/ecosystem.config.js && pm2 save
module.exports = {
  apps: [
    {
      name: 'siteguard-api',
      cwd: '/opt/siteguard/backend',
      script: 'src/server.js',
      instances: 1, // SQLite requires a single writer — do not use cluster mode
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      max_memory_restart: '400M',
      out_file: '/var/log/siteguard/api.out.log',
      error_file: '/var/log/siteguard/api.err.log',
      merge_logs: true,
      time: true,
    },
  ],
};
