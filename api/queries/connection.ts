import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2";
import { env } from "../lib/env";
import * as schema from "@db/schema";
import * as relations from "@db/relations";

const fullSchema = { ...schema, ...relations };

let instance: ReturnType<typeof drizzle<typeof fullSchema>>;

export function getDb() {
  if (!instance) {
    const pool = mysql.createPool(env.databaseUrl);
    pool.on("connection", (connection) => {
      // Drizzle parses MySQL TIMESTAMP strings as UTC. Keep every pooled session
      // in UTC as well; otherwise DB defaults such as now() and application
      // Dates disagree by the server's local offset.
      connection.query("SET time_zone = '+00:00'", () => undefined);
    });
    instance = drizzle(pool, {
      mode: "planetscale",
      schema: fullSchema,
    });
  }
  return instance;
}

