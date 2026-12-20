const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'iswachh.db');
const SCHEMA_PATH = path.join(__dirname, '..', '..', 'data', 'schema.sql');
const SEED_PATH = path.join(__dirname, '..', '..', 'data', 'seed.sql');

let dbInstance = null;

function getDb() {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return dbInstance;
}

function initDatabase({ forceSeed = false } = {}) {
  const db = getDb();
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  const zoneCountRow = db.prepare('SELECT COUNT(*) AS count FROM zones').get();
  if (forceSeed || zoneCountRow.count === 0) {
    if (forceSeed) {
      db.exec(`
        DELETE FROM complaints;
        DELETE FROM cleaning_logs;
        DELETE FROM zones;
        DELETE FROM users;
        DELETE FROM contractors;
        DELETE FROM sqlite_sequence;
      `);
    }
    const seedSql = fs.readFileSync(SEED_PATH, 'utf8');
    db.exec(seedSql);
  }
  return db;
}

module.exports = {
  getDb,
  initDatabase,
  DB_PATH,
};
