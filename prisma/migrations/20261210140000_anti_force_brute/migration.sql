-- Anti force brute : essais de connexion ratés par e-mail (admin et clientes)
CREATE TABLE "LoginAttempt" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("key")
);
-- Même protection que les autres tables : invisible depuis l'API publique de Supabase
ALTER TABLE "LoginAttempt" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "LoginAttempt" FROM anon, authenticated;
  END IF;
END $$;
