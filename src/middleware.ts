/**
 * Runs once per process (the bootstrap is idempotent and flag-gated) to
 * make sure the `pages` collection + `docs-sidebar` menu exist before
 * any route handler needs them. Registered after emdash's middleware, so
 * getDb() returns the request's own database.
 */
import { defineMiddleware } from "astro:middleware";
import { getDb, ensurePagesCollection } from "virtual:star-lite-docs/data";

export const onRequest = defineMiddleware(async (_ctx, next) => {
	try {
		const db = await getDb();
		await ensurePagesCollection(db);
	} catch {
		// Bootstrap failures are logged inside ensurePagesCollection — don't
		// block the request chain if the DB isn't ready yet.
	}
	return next();
});
