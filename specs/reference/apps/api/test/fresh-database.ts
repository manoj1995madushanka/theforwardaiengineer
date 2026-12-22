import pg from 'pg';

/** Drops and re-creates a test database. Refuses any name that doesn't end in _test or _e2e. */
export async function freshDatabase(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  if (!/^\w+_(test|e2e)$/.test(name))
    throw new Error(`Refusing to wipe "${name}": test database names end in _test or _e2e`);
  url.pathname = '/postgres';
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  await client.query(`drop database if exists ${name} with (force)`);
  await client.query(`create database ${name}`);
  await client.end();
}

if (import.meta.main) await freshDatabase(process.argv[2]); // node apps/api/test/fresh-database.ts <url>
