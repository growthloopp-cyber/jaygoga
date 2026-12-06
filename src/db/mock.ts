import { getTableColumns, getTableName, type SQL } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';

type Row = Record<string, unknown>;

interface TableStore {
  rows: Row[];
  nextId: number;
}

type Token =
  | { kind: 'col'; jsKey: string }
  | { kind: 'val'; value: unknown }
  | { kind: 'op'; op: string }
  | { kind: 'kw'; kw: string }
  | { kind: 'ident'; name: string }
  | { kind: 'punct'; ch: string };

function isSqlObj(v: unknown): v is SQL {
  return Boolean(v && typeof v === 'object' && 'queryChunks' in v && Array.isArray((v as SQL).queryChunks));
}

function isColumnObj(v: unknown): v is { name: string; table: PgTable } {
  return Boolean(v && typeof v === 'object' && 'name' in v && 'table' in v);
}

function isParamObj(v: unknown): v is { value: unknown } {
  return Boolean(v && typeof v === 'object' && v.constructor?.name === 'Param' && 'value' in v);
}

function isStringChunk(v: unknown): v is { value: string[] } {
  return Boolean(v && typeof v === 'object' && v.constructor?.name === 'StringChunk' && Array.isArray((v as { value: string[] }).value));
}

function buildSqlToJsMap(table: PgTable): Map<string, string> {
  const cols = getTableColumns(table);
  const map = new Map<string, string>();
  for (const [jsKey, col] of Object.entries(cols)) {
    map.set(col.name, jsKey);
  }
  return map;
}

function tokenizeSqlString(str: string, out: Token[]) {
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(' || ch === ')' || ch === ',') {
      out.push({ kind: 'punct', ch });
      i++;
      continue;
    }
    const two = str.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>' || two === '!=') {
      out.push({ kind: 'op', op: two });
      i += 2;
      continue;
    }
    if (ch === '=' || ch === '<' || ch === '>') {
      out.push({ kind: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let j = i + 1;
      let s = '';
      while (j < str.length && str[j] !== quote) {
        s += str[j++];
      }
      out.push({ kind: 'val', value: s });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < str.length && /[0-9.]/.test(str[j])) j++;
      out.push({ kind: 'val', value: Number(str.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < str.length && /[A-Za-z0-9_.]/.test(str[j])) j++;
      const word = str.slice(i, j);
      const upper = word.toUpperCase();
      if (upper === 'AND' || upper === 'OR' || upper === 'NOT' || upper === 'IN' || upper === 'IS' || upper === 'NULL') {
        out.push({ kind: 'kw', kw: upper });
      } else if (upper === 'TRUE') {
        out.push({ kind: 'val', value: true });
      } else if (upper === 'FALSE') {
        out.push({ kind: 'val', value: false });
      } else {
        out.push({ kind: 'ident', name: word });
      }
      i = j;
      continue;
    }
    i++;
  }
}

function flattenChunks(expr: unknown, sqlToJs: Map<string, string>, out: Token[] = []): Token[] {
  if (expr === undefined || expr === null) return out;
  if (Array.isArray(expr)) {
    const resolved = expr.map((item) => (isParamObj(item) ? item.value : item));
    out.push({ kind: 'val', value: resolved });
    return out;
  }
  if (isSqlObj(expr)) {
    for (const chunk of expr.queryChunks) {
      flattenChunks(chunk, sqlToJs, out);
    }
    return out;
  }
  if (isStringChunk(expr)) {
    for (const s of expr.value) {
      tokenizeSqlString(s, out);
    }
    return out;
  }
  if (isColumnObj(expr)) {
    const jsKey = sqlToJs.get(expr.name) ?? expr.name;
    out.push({ kind: 'col', jsKey });
    return out;
  }
  if (isParamObj(expr)) {
    out.push({ kind: 'val', value: expr.value });
    return out;
  }
  out.push({ kind: 'val', value: expr });
  return out;
}

function toComparable(v: unknown): number | string | boolean | null | undefined {
  if (v instanceof Date) return v.getTime();
  return v as number | string | boolean | null | undefined;
}

function evalTokens(tokens: Token[], row: Row): unknown {
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr(): unknown {
    let left = parseAnd();
    while (peek()?.kind === 'kw' && (peek() as { kind: 'kw'; kw: string }).kw === 'OR') {
      consume();
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  function parseAnd(): unknown {
    let left = parseComparison();
    while (peek()?.kind === 'kw' && (peek() as { kind: 'kw'; kw: string }).kw === 'AND') {
      consume();
      const right = parseComparison();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  function parseComparison(): unknown {
    const left = parsePrimary();
    const next = peek();
    if (!next) return left;

    if (next.kind === 'op') {
      const op = (consume() as { kind: 'op'; op: string }).op;
      const right = parsePrimary();
      const a = toComparable(left);
      const b = toComparable(right);
      if (op === '=') return a === b;
      if (op === '!=' || op === '<>') return a !== b;
      if (a == null || b == null) return false;
      if (op === '<') return a < b;
      if (op === '<=') return a <= b;
      if (op === '>') return a > b;
      if (op === '>=') return a >= b;
    }

    if (next.kind === 'kw' && next.kw === 'IN') {
      consume();
      const right = parsePrimary();
      if (Array.isArray(right)) {
        return right.includes(left);
      }
      return false;
    }

    if (next.kind === 'kw' && next.kw === 'IS') {
      consume();
      let negate = false;
      if (peek()?.kind === 'kw' && (peek() as { kind: 'kw'; kw: string }).kw === 'NOT') {
        consume();
        negate = true;
      }
      if (peek()?.kind === 'kw' && (peek() as { kind: 'kw'; kw: string }).kw === 'NULL') {
        consume();
        const isNull = left === null || left === undefined;
        return negate ? !isNull : isNull;
      }
    }

    return left;
  }

  function parsePrimary(): unknown {
    const tok = peek();
    if (!tok) return undefined;

    if (tok.kind === 'punct' && tok.ch === '(') {
      consume();
      const items: unknown[] = [];
      if (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ')') {
        consume();
        return items;
      }
      const first = parseOr();
      if (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ',') {
        items.push(first);
        while (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ',') {
          consume();
          items.push(parseOr());
        }
        if (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ')') {
          consume();
        }
        return items;
      }
      if (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ')') {
        consume();
      }
      return first;
    }

    if (tok.kind === 'col') {
      consume();
      return row[tok.jsKey];
    }

    if (tok.kind === 'val') {
      consume();
      return tok.value;
    }

    if (tok.kind === 'ident') {
      consume();
      const upper = tok.name.toUpperCase();
      if (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === '(') {
        consume();
        const args: unknown[] = [];
        if (!(peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ')')) {
          args.push(parseOr());
          while (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ',') {
            consume();
            args.push(parseOr());
          }
        }
        if (peek()?.kind === 'punct' && (peek() as { kind: 'punct'; ch: string }).ch === ')') {
          consume();
        }
        if (upper === 'NOW') return new Date();
        if (upper === 'LENGTH') return String(args[0] ?? '').length;
      }
      if (upper === 'NOW') return new Date();
      return tok.name;
    }

    if (tok.kind === 'kw' && tok.kw === 'NOT') {
      consume();
      return !parseComparison();
    }

    consume();
    return undefined;
  }

  if (tokens.length === 0) return true;
  return parseOr();
}

function matchesWhere(row: Row, whereExpr: unknown, sqlToJs: Map<string, string>): boolean {
  if (!whereExpr) return true;
  const tokens = flattenChunks(whereExpr, sqlToJs);
  if (tokens.length === 0) return true;
  return Boolean(evalTokens(tokens, row));
}

function applyDefaults(table: PgTable, raw: Row, store: TableStore): Row {
  const cols = getTableColumns(table);
  const result: Row = {};
  for (const [jsKey, col] of Object.entries(cols)) {
    const colInfo = col as unknown as {
      columnType?: string;
      dataType?: string;
      hasDefault?: boolean;
      default?: unknown;
      notNull?: boolean;
    };
    const provided = raw[jsKey];
    if (provided !== undefined) {
      result[jsKey] = provided;
    } else if (colInfo.columnType === 'PgSerial') {
      result[jsKey] = store.nextId++;
    } else if (colInfo.hasDefault) {
      if (colInfo.dataType === 'date') {
        result[jsKey] = new Date();
      } else if (colInfo.default !== undefined) {
        result[jsKey] =
          typeof colInfo.default === 'object' && colInfo.default !== null
            ? JSON.parse(JSON.stringify(colInfo.default))
            : colInfo.default;
      } else {
        result[jsKey] = null;
      }
    } else if (!colInfo.notNull) {
      result[jsKey] = null;
    }
  }
  return result;
}

function cloneStoreMap(tables: Map<string, TableStore>): Map<string, TableStore> {
  const copy = new Map<string, TableStore>();
  for (const [name, store] of tables.entries()) {
    copy.set(name, {
      nextId: store.nextId,
      rows: store.rows.map((r) => {
        const cloned: Row = {};
        for (const [k, v] of Object.entries(r)) {
          if (v instanceof Date) {
            cloned[k] = new Date(v.getTime());
          } else if (Array.isArray(v) || (v && typeof v === 'object')) {
            cloned[k] = JSON.parse(JSON.stringify(v));
          } else {
            cloned[k] = v;
          }
        }
        return cloned;
      }),
    });
  }
  return copy;
}

function parseOrderBy(orderExprs: unknown[], sqlToJs: Map<string, string>) {
  return orderExprs.map((expr) => {
    if (isColumnObj(expr)) {
      const jsKey = sqlToJs.get(expr.name) ?? expr.name;
      return { jsKey, desc: false };
    }
    const tokens = flattenChunks(expr, sqlToJs);
    const colTok = tokens.find((t): t is { kind: 'col'; jsKey: string } => t.kind === 'col');
    const isDesc = tokens.some(
      (t) => t.kind === 'ident' && t.name.toUpperCase() === 'DESC'
    );
    return { jsKey: colTok?.jsKey ?? 'id', desc: isDesc };
  });
}

function projectRows(rows: Row[], projection: Record<string, unknown> | undefined, sqlToJs: Map<string, string>): Row[] {
  if (!projection) {
    return rows.map((r) => ({ ...r }));
  }
  return rows.map((row) => {
    const out: Row = {};
    for (const [outKey, spec] of Object.entries(projection)) {
      if (isColumnObj(spec)) {
        const jsKey = sqlToJs.get(spec.name) ?? spec.name;
        out[outKey] = row[jsKey];
      } else if (isSqlObj(spec)) {
        const tokens = flattenChunks(spec, sqlToJs);
        out[outKey] = evalTokens(tokens, row);
      } else {
        out[outKey] = spec;
      }
    }
    return out;
  });
}

export function createInMemoryDrizzleDb() {
  let tables = new Map<string, TableStore>();

  const getStore = (table: PgTable): TableStore => {
    const name = getTableName(table);
    let store = tables.get(name);
    if (!store) {
      store = { rows: [], nextId: 1 };
      tables.set(name, store);
    }
    return store;
  };

  function makeBaseExecutor() {
    return {
      select(projection?: Record<string, unknown>) {
        return {
          from(table: PgTable) {
            let whereExpr: unknown = null;
            let orderExprs: unknown[] = [];
            let limitCount: number | null = null;

            const execute = async () => {
              const store = getStore(table);
              const sqlToJs = buildSqlToJsMap(table);
              let matched = store.rows.filter((r) => matchesWhere(r, whereExpr, sqlToJs));

              if (orderExprs.length > 0) {
                const orders = parseOrderBy(orderExprs, sqlToJs);
                matched = [...matched].sort((a, b) => {
                  for (const ord of orders) {
                    const av = toComparable(a[ord.jsKey]);
                    const bv = toComparable(b[ord.jsKey]);
                    if (av === bv) continue;
                    if (av == null) return ord.desc ? 1 : -1;
                    if (bv == null) return ord.desc ? -1 : 1;
                    const cmp = av < bv ? -1 : 1;
                    return ord.desc ? -cmp : cmp;
                  }
                  return 0;
                });
              }

              if (limitCount !== null) {
                matched = matched.slice(0, limitCount);
              }

              return projectRows(matched, projection, sqlToJs);
            };

            const builder = {
              where(expr: unknown) {
                whereExpr = expr;
                return builder;
              },
              orderBy(...exprs: unknown[]) {
                orderExprs = exprs;
                return builder;
              },
              limit(n: number) {
                limitCount = n;
                return builder;
              },
              for(_mode: string) {
                return builder;
              },
              then<TResult1 = Row[], TResult2 = never>(
                onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
              ) {
                return execute().then(onfulfilled, onrejected);
              },
            };
            return builder;
          },
        };
      },

      insert(table: PgTable) {
        return {
          values(input: Row | Row[]) {
            const list = Array.isArray(input) ? input : [input];
            let conflictConfig: { target: unknown; set: Row } | null = null;

            const execute = async () => {
              const store = getStore(table);
              const sqlToJs = buildSqlToJsMap(table);
              const insertedOrUpdated: Row[] = [];

              for (const raw of list) {
                if (conflictConfig && isColumnObj(conflictConfig.target)) {
                  const targetJsKey =
                    sqlToJs.get(conflictConfig.target.name) ?? conflictConfig.target.name;
                  const targetVal = raw[targetJsKey];
                  const existing = store.rows.find((r) => r[targetJsKey] === targetVal);
                  if (existing) {
                    for (const [k, v] of Object.entries(conflictConfig.set)) {
                      if (v !== undefined) existing[k] = v;
                    }
                    insertedOrUpdated.push({ ...existing });
                    continue;
                  }
                }
                const row = applyDefaults(table, raw, store);
                store.rows.push(row);
                insertedOrUpdated.push({ ...row });
              }

              return insertedOrUpdated;
            };

            const builder = {
              onConflictDoUpdate(cfg: { target: unknown; set: Row }) {
                conflictConfig = cfg;
                return builder;
              },
              returning() {
                return execute();
              },
              then<TResult1 = Row[], TResult2 = never>(
                onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
              ) {
                return execute().then(onfulfilled, onrejected);
              },
            };
            return builder;
          },
        };
      },

      update(table: PgTable) {
        return {
          set(values: Row) {
            let whereExpr: unknown = null;

            const execute = async () => {
              const store = getStore(table);
              const sqlToJs = buildSqlToJsMap(table);
              const updated: Row[] = [];
              for (const row of store.rows) {
                if (matchesWhere(row, whereExpr, sqlToJs)) {
                  for (const [k, v] of Object.entries(values)) {
                    if (v !== undefined) {
                      row[k] = v;
                    }
                  }
                  updated.push({ ...row });
                }
              }
              return updated;
            };

            const builder = {
              where(expr: unknown) {
                whereExpr = expr;
                return builder;
              },
              returning() {
                return execute();
              },
              then<TResult1 = Row[], TResult2 = never>(
                onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
              ) {
                return execute().then(onfulfilled, onrejected);
              },
            };
            return builder;
          },
        };
      },

      delete(table: PgTable) {
        let whereExpr: unknown = null;

        const execute = async () => {
          const store = getStore(table);
          const sqlToJs = buildSqlToJsMap(table);
          const deleted: Row[] = [];
          const kept: Row[] = [];
          for (const row of store.rows) {
            if (matchesWhere(row, whereExpr, sqlToJs)) {
              deleted.push({ ...row });
            } else {
              kept.push(row);
            }
          }
          store.rows = kept;
          return deleted;
        };

        const builder = {
          where(expr: unknown) {
            whereExpr = expr;
            return builder;
          },
          then<TResult1 = Row[], TResult2 = never>(
            onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
          ) {
            return execute().then(onfulfilled, onrejected);
          },
        };
        return builder;
      },
    };
  }

  const base = makeBaseExecutor();
  type BaseExecutor = typeof base;
  type TxExecutor = BaseExecutor & {
    transaction: <T>(fn: (tx: TxExecutor) => Promise<T>) => Promise<T>;
  };

  const executor: TxExecutor = {
    ...base,
    async transaction<T>(fn: (tx: TxExecutor) => Promise<T>): Promise<T> {
      const snapshot = cloneStoreMap(tables);
      try {
        return await fn(executor);
      } catch (err) {
        tables = snapshot;
        throw err;
      }
    },
  };

  return executor;
}
