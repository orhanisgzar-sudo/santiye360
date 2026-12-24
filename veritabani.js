
import Database from "better-sqlite3";

const db = new Database("santiye360.db");

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS kullanicilar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    sifre TEXT NOT NULL,
    olusturma_tarihi DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

export default db;

console.log("Şantiye360 veritabanı hazır!");
