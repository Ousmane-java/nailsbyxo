// Données de départ : tarifs actuels (story du 23/10/2025), planning, compte admin.
// Tout est modifiable ensuite dans l'admin.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    await db.admin.upsert({
      where: { email },
      create: { email, name: "Élite Beauté Paris", passwordHash: await bcrypt.hash(password, 10) },
      update: {},
    });
  }

  if ((await db.service.count()) === 0) {
    const cats = [
      ["Poses", [
        ["Capsule + gel naturel", 3500, 90, "Pose capsules avec gel teinte naturelle, finition naturelle et lumineuse."],
        ["Capsule + vernis semi-permanent", 4000, 90, "Pose capsules et la couleur de ton choix en semi-permanent."],
        ["French simple", 4000, 105, "L'indémodable french, nette et élégante."],
        ["Baby Boomer", 4000, 105, "Dégradé tout en douceur du rose au blanc."],
      ]],
      ["Nail Art", [
        ["Pose Nail Art Niveau 1", 4500, 120, "Détails délicats sur quelques ongles."],
        ["Pose Nail Art Niveau 2", 5000, 135, "Motifs plus présents, plusieurs techniques."],
        ["Pose Nail Art Niveau 3", 5500, 150, "Nail art travaillé sur l'ensemble des ongles."],
        ["Pose Nail Art Niveau 4", 6000, 165, "Créations complexes, 3D, charms : ton inspi sans limite."],
      ]],
      ["Remplissage", [
        ["Remplissage simple", 4000, 90, "On comble la repousse pour une pose comme neuve."],
        ["Remplissage + déco", 4500, 105, "Remplissage avec une nouvelle déco."],
      ]],
      ["Dépose", [
        ["Dépose", 1000, 30, "Retrait en douceur d'une pose réalisée chez moi."],
        ["Dépose extérieure", 1500, 45, "Retrait d'une pose réalisée ailleurs."],
      ]],
    ];
    let cp = 0;
    for (const [catName, services] of cats) {
      const cat = await db.category.create({ data: { name: catName, position: cp++ } });
      let sp = 0;
      for (const [name, priceCents, durationMin, description] of services) {
        const withOptions = catName !== "Dépose";
        await db.service.create({
          data: {
            name, priceCents, durationMin, description, position: sp++, categoryId: cat.id,
            rebookDays: catName === "Dépose" ? 0 : 21,
            options: withOptions
              ? { create: [
                  { name: "Strass", priceCents: 500, extraMinutes: 0 },
                  { name: "Pose XL / XXL", priceCents: 500, extraMinutes: 15 },
                ] }
              : undefined,
          },
        });
      }
    }
  }

  if ((await db.workDay.count()) === 0) {
    for (let d = 0; d < 7; d++) {
      await db.workDay.create({
        data: {
          weekday: d,
          isOpen: d !== 0,
          // Exemple : le jeudi, ouvert de 12h à 2h du matin, majoration de 10 € dès 19h
          openTime: d === 4 ? "12:00" : "10:00",
          closeTime: d === 4 ? "02:00" : "19:00",
          surchargeFrom: d === 4 ? "19:00" : null,
          surchargeCents: d === 4 ? 1000 : 0,
        },
      });
    }
  }
  // Styles de départ pour filtrer la galerie (modifiables dans l'admin « Réalisations »)
  if ((await db.tag.count()) === 0) {
    const tags = [
      ["French", "French manicure"], ["Baby boomer", "Baby boomer"], ["Teintes naturelles", "Natural shades"],
      ["Nail art", "Nail art"], ["Chrome", "Chrome"], ["Strass", "Rhinestones"],
      ["Couleurs vives", "Bold colours"], ["Ongles courts", "Short nails"], ["Ongles longs", "Long nails"],
    ];
    for (const [i, [name, nameEn]] of tags.entries()) await db.tag.create({ data: { name, nameEn, position: i } });
  }
  console.log("Seed OK");
}

main().finally(() => db.$disconnect());
