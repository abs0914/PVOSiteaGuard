// Seeds the initial admin account (idempotent).
// Credentials come from SEED_ADMIN_* env vars — change the password after
// first login.
const bcrypt = require('bcryptjs');
const db = require('./index');
const config = require('../config');

const existing = db
  .prepare('SELECT id FROM users WHERE email = ?')
  .get(config.seed.adminEmail);

if (existing) {
  console.log(`Admin ${config.seed.adminEmail} already exists (id=${existing.id}).`);
} else {
  const hash = bcrypt.hashSync(config.seed.adminPassword, 12);
  const info = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, 'admin', 'active')"
    )
    .run(config.seed.adminName, config.seed.adminEmail, hash);
  console.log(`Created admin ${config.seed.adminEmail} (id=${info.lastInsertRowid}).`);
  console.log('IMPORTANT: change this password immediately after first login.');
}
