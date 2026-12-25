const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const configuredPath = process.env.DATABASE_PATH || './data/moody.sqlite';
const databasePath = path.resolve(configuredPath);

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_warnings_guild_user
  ON warnings (guild_id, user_id, id DESC);
`);

const insertWarning = db.prepare(`
  INSERT INTO warnings (guild_id, user_id, moderator_id, reason)
  VALUES (@guildId, @userId, @moderatorId, @reason)
`);

const selectWarnings = db.prepare(`
  SELECT id, guild_id, user_id, moderator_id, reason, created_at
  FROM warnings
  WHERE guild_id = ? AND user_id = ?
  ORDER BY id DESC
  LIMIT 10
`);

function addWarning({ guildId, userId, moderatorId, reason }) {
  const result = insertWarning.run({ guildId, userId, moderatorId, reason });
  return Number(result.lastInsertRowid);
}

function getWarnings(guildId, userId) {
  return selectWarnings.all(guildId, userId);
}

function closeDatabase() {
  if (db.open) db.close();
}

module.exports = { addWarning, getWarnings, closeDatabase };
