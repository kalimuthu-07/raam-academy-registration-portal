-- Keep Prisma's migration history out of the Supabase Data API.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
