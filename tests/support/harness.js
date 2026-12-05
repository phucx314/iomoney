// Runs the compiled data layer against a real SQLite (node:sqlite) with expo modules faked.
const Module = require("module");
const path = require("path");
const fs = require("fs");
const { DatabaseSync } = require("node:sqlite");

const OUT = path.join(require("./paths").OUT, "harness");
fs.mkdirSync(OUT, { recursive: true });

let raw = null;
function freshDb() {
  raw = new DatabaseSync(":memory:");
  return raw;
}

function adapter() {
  return {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async getFirstAsync(sql, params = []) {
      return raw.prepare(sql).get(...params) ?? null;
    },
    async getAllAsync(sql, params = []) {
      return raw.prepare(sql).all(...params);
    },
    async runAsync(sql, params = []) {
      const result = raw.prepare(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    async withTransactionAsync(fn) {
      raw.exec("BEGIN");
      try {
        await fn();
        raw.exec("COMMIT");
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    }
  };
}

const fakeSqlite = { openDatabaseAsync: async () => adapter() };
class FakeDirectory {
  constructor(...parts) {
    this.path = path.join(OUT, ...parts.map((p) => (typeof p === "string" ? p : p.path ?? "")));
  }
  get exists() {
    return fs.existsSync(this.path);
  }
  create() {
    fs.mkdirSync(this.path, { recursive: true });
  }
}
class FakeFile {
  constructor(dir, name) {
    this.path = name ? path.join(dir.path ?? OUT, name) : dir;
    this.name = path.basename(this.path);
    this.uri = "file://" + this.path;
  }
  write(text) {
    fs.writeFileSync(this.path, text);
  }
  get exists() {
    return fs.existsSync(this.path);
  }
  get size() {
    return fs.statSync(this.path).size;
  }
}
const fakeFs = { Directory: FakeDirectory, File: FakeFile, Paths: { document: { path: "" } } };

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "expo-sqlite") return fakeSqlite;
  if (request === "expo-file-system") return fakeFs;
  return origLoad.apply(this, arguments);
};

module.exports = { freshDb, raw: () => raw, OUT };
