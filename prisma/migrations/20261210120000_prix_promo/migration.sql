-- Prix « à partir de » et prix barré (promo)
ALTER TABLE "Service" ADD COLUMN "priceFrom" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Service" ADD COLUMN "compareAtCents" INTEGER;
