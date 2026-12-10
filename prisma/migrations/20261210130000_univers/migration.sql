-- Univers d'une catégorie (Ongles, Mains & pieds, Cils, Épilation…) pour regrouper une grande carte
ALTER TABLE "Category" ADD COLUMN "universe" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Category" ADD COLUMN "universeEn" TEXT NOT NULL DEFAULT '';
