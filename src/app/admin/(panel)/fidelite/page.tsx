import { PageHead } from "@/components/admin/AdminShell";
import { Save, Toggle } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { giftText, type Gift } from "@/lib/booking-rules";
import { euros } from "@/lib/money";
import { saveLoyalty } from "../../actions";

/** Choix € ou %, valeur, plafond (pour le %) et durée de validité. */
function GiftFields({ prefix, g, days }: { prefix: string; g: Gift; days?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="block">
        <span className="label">Type</span>
        <select name={`${prefix}Type`} defaultValue={g.type} className="field">
          <option value="amount">Montant (€)</option>
          <option value="percent">Pourcentage (%)</option>
        </select>
      </label>
      <label className="block"><span className="label">Montant (€)</span><input name={`${prefix}Cents`} defaultValue={g.cents / 100} className="field" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="label">ou %</span><input name={`${prefix}Percent`} type="number" min={0} max={100} defaultValue={g.percent} className="field" /></label>
        <label className="block"><span className="label">Max (€)</span><input name={`${prefix}Cap`} defaultValue={g.capCents ? g.capCents / 100 : ""} placeholder="—" className="field" /></label>
      </div>
      {days !== undefined && (
        <label className="block"><span className="label">Valable (jours)</span><input name={`${prefix}Days`} type="number" min={1} defaultValue={days} className="field" /></label>
      )}
    </div>
  );
}

export default async function FideliteAdmin() {
  const [l, active, used] = await Promise.all([
    getSetting("loyalty"),
    db.reward.count({ where: { usedAt: null, validUntil: { gte: new Date() } } }),
    db.reward.count({ where: { usedAt: { not: null } } }),
  ]);
  return (
    <div className="max-w-4xl space-y-8">
      <PageHead
        title="Fidélité & cadeaux"
        sub={`${active} cadeau(x) en cours · ${used} déjà utilisé(s). Réservés aux clientes avec un espace, appliqués automatiquement. Un seul cadeau par rendez-vous : le plus avantageux.`}
      />
      <form action={saveLoyalty} className="space-y-6">
        <div className="card grid gap-4 p-6 sm:grid-cols-3">
          <h2 className="font-display text-2xl sm:col-span-3">Carte fidélité</h2>
          <div className="sm:col-span-3"><Toggle name="enabled" label="Carte fidélité active" defaultChecked={l.enabled} /></div>
          <label className="block"><span className="label">Visites terminées</span><input name="visitsForReward" type="number" min={1} defaultValue={l.visitsForReward} className="field" /></label>
          <label className="block"><span className="label">Réduction ensuite (%)</span><input name="rewardPercent" type="number" min={0} max={100} defaultValue={l.rewardPercent} className="field" /></label>
          <label className="block"><span className="label">Réduction max (€, vide = sans)</span><input name="rewardCap" defaultValue={l.rewardCapCents ? l.rewardCapCents / 100 : ""} className="field" /></label>
          <p className="text-xs text-soft sm:col-span-3">
            Ex. : {l.visitsForReward} rendez-vous terminés → la suivante à -{l.rewardPercent} %{l.rewardCapCents ? `, ${euros(l.rewardCapCents)} maximum` : ""}. Seules les visites faites avec un espace comptent.
          </p>
        </div>

        <div className="card space-y-4 p-6">
          <h2 className="font-display text-2xl">Cadeau de bienvenue <span className="text-base text-soft">· actuellement {giftText(l.welcome)}</span></h2>
          <p className="text-sm text-soft">Offert à la création de l&apos;espace, pour la prochaine pose. Mets 0 pour le désactiver.</p>
          <GiftFields prefix="welcome" g={l.welcome} days={l.welcome.days} />
        </div>

        <div className="card space-y-4 p-6">
          <h2 className="font-display text-2xl">Parrainage <span className="text-base text-soft">· actuellement {giftText(l.referral)}</span></h2>
          <p className="text-sm text-soft">
            Après le 1er rendez-vous terminé de la filleule : la filleule le reçoit une fois, la marraine à chaque nouvelle filleule (sans limite). Refusé si le téléphone de la filleule est déjà connu.
          </p>
          <GiftFields prefix="referral" g={l.referral} days={l.referral.days} />
        </div>

        <div className="card space-y-4 p-6">
          <h2 className="font-display text-2xl">Anniversaire <span className="text-base text-soft">· actuellement {giftText(l.birthday)}</span></h2>
          <Toggle name="birthdayEnabled" label="Cadeau d'anniversaire actif" defaultChecked={l.birthdayEnabled} />
          <label className="block"><span className="label">Texte du cadeau</span><input name="birthdayLabel" defaultValue={l.birthdayLabel} className="field" /></label>
          <GiftFields prefix="birthday" g={l.birthday} />
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <label className="block"><span className="label">Valable dès J-</span><input name="birthdayDaysBefore" type="number" defaultValue={l.birthdayDaysBefore} className="field" /></label>
            <label className="block"><span className="label">jusqu&apos;à J+</span><input name="birthdayDaysAfter" type="number" defaultValue={l.birthdayDaysAfter} className="field" /></label>
          </div>
        </div>
        <Save />
      </form>
    </div>
  );
}
