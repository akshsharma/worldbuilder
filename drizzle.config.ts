import { defineConfig } from 'drizzle-kit';

// `drizzle-kit generate` needs no credentials; push/migrate/studio do.
export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://localhost:5432/worldbuilder' },
	verbose: true,
	strict: true
});
