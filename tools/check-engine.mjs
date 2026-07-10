// Vérifie que sql.js tourne en Node et liste les capacités SQLite embarquées.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const initSqlJs = require('../public/vendor/sql-wasm.js');

const SQL = await initSqlJs({ locateFile: (f) => new URL('../public/vendor/' + f, import.meta.url).pathname.slice(1) });
const db = new SQL.Database();
const one = (sql) => db.exec(sql)[0].values[0][0];

console.log('sqlite_version =', one('SELECT sqlite_version()'));

const tryCap = (name, sql) => {
  try { db.exec(sql); console.log(name + ' : OK'); return true; }
  catch (e) { console.log(name + ' : NON (' + e.message.slice(0, 60) + ')'); return false; }
};

db.exec('CREATE TABLE a(x INT); CREATE TABLE b(y INT);');
tryCap('RIGHT JOIN     ', 'SELECT * FROM a RIGHT JOIN b ON x=y');
tryCap('FULL JOIN      ', 'SELECT * FROM a FULL JOIN b ON x=y');
tryCap('Fenêtres       ', 'SELECT row_number() OVER (ORDER BY 1)');
tryCap('Frames RANGE   ', 'SELECT sum(x) OVER (ORDER BY x RANGE BETWEEN 1 PRECEDING AND CURRENT ROW) FROM a');
tryCap('CTE récursive  ', 'WITH RECURSIVE c(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM c WHERE n<3) SELECT max(n) FROM c');
tryCap('JSON           ', `SELECT json_extract('{"k":5}', '$.k')`);
tryCap('UPSERT         ', 'CREATE TABLE u(id INT PRIMARY KEY, n INT); INSERT INTO u VALUES(1,1) ON CONFLICT(id) DO UPDATE SET n=n+1');
tryCap('EXPLAIN Q PLAN ', 'EXPLAIN QUERY PLAN SELECT * FROM a WHERE x=1');
tryCap('Strict tables  ', 'CREATE TABLE s(x INT) STRICT');
tryCap('GROUP_CONCAT   ', 'SELECT group_concat(x) FROM a');
tryCap('FILTER (WHERE) ', 'SELECT count(*) FILTER (WHERE x>0) FROM a');
tryCap('VALUES row ctor', 'SELECT * FROM (VALUES (1,2),(3,4))');
