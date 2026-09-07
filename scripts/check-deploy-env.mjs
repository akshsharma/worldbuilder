// Preflight for deploy builds: fail fast with a readable message instead of a driver stack trace.
const missing = ['DATABASE_URL'].filter((k) => !process.env[k]);
if (missing.length) {
	console.error(
		`Deploy build aborted: missing environment variable(s): ${missing.join(', ')}.\nThe serverless runtime cannot use the embedded PGlite database; point DATABASE_URL at a Postgres (Neon, Vercel Postgres, ...).`
	);
	process.exit(1);
}
if (process.env.AUTH_DEV_LOGIN === 'true') {
	console.error(
		'Deploy build aborted: AUTH_DEV_LOGIN must not be set in a deployment environment.'
	);
	process.exit(1);
}
