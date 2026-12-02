"use client";

import { useActionState, useState } from "react";
import { createManualBooking } from "../../../actions";

export default function ManualForm({ services, today }: { services: { id: string; name: string; price: number; duration: number }[]; today: string }) {
  const [state, action, pending] = useActionState(createManualBooking, {});
  const [sid, setSid] = useState(services[0]?.id ?? "");
  const svc = services.find((s) => s.id === sid);
  return (
    <form action={action} className="card grid gap-4 p-6 sm:grid-cols-2">
      <label className="block"><span className="label">Prénom *</span><input name="firstName" required className="field" /></label>
      <label className="block"><span className="label">Nom</span><input name="lastName" className="field" /></label>
      <label className="block"><span className="label">E-mail *</span><input name="email" type="email" required className="field" /></label>
      <label className="block"><span className="label">Téléphone</span><input name="phone" className="field" /></label>
      <label className="block sm:col-span-2">
        <span className="label">Prestation</span>
        <select name="serviceId" value={sid} onChange={(e) => setSid(e.target.value)} className="field">
          {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.price} €</option>)}
        </select>
      </label>
      <label className="block"><span className="label">Date</span><input type="date" name="date" defaultValue={today} required className="field" /></label>
      <label className="block"><span className="label">Heure</span><input type="time" name="time" step={300} required className="field" /></label>
      <label className="block"><span className="label">Durée (min)</span><input name="duration" key={`d${sid}`} defaultValue={svc?.duration} className="field" /></label>
      <label className="block"><span className="label">Total (€)</span><input name="total" key={`t${sid}`} defaultValue={svc?.price} className="field" /></label>
      <label className="block"><span className="label">Déjà payé (€)</span><input name="paid" defaultValue="0" className="field" /></label>
      <label className="block sm:col-span-2"><span className="label">Note privée</span><textarea name="adminNote" className="field" /></label>
      {state.error && <p className="sm:col-span-2 rounded-xl bg-blush px-4 py-2 text-sm text-bordeaux">{state.error}</p>}
      <div className="sm:col-span-2"><button disabled={pending} className="btn btn-primary">{pending ? "…" : "Créer le rendez-vous"}</button></div>
    </form>
  );
}
