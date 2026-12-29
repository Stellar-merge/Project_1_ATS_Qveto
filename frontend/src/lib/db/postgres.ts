import { Pool } from "pg";

const POSTGRES_URL = process.env.POSTGRES_URL;

declare global {
    // eslint-disable-next-line no-var
    var postgresPool: Pool | undefined;
}

function getPostgresPool(): Pool {
    if (!POSTGRES_URL) {
        throw new Error("Please define POSTGRES_URL in .env.local");
    }

    if (!global.postgresPool) {
        global.postgresPool = new Pool({
            connectionString: POSTGRES_URL,
            max: 10,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 5000,
        });
    }

    return global.postgresPool;
}

export default getPostgresPool;