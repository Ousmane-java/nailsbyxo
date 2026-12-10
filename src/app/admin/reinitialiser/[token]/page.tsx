import ResetForm from "./ResetForm";

export default async function AdminReset({ params }: PageProps<"/admin/reinitialiser/[token]">) {
  const { token } = await params;
  return (
    <div className="flex min-h-screen items-center justify-center bg-bordeaux px-4">
      <div className="w-full max-w-sm rounded-[2rem] bg-ivory p-8 shadow-2xl">
        <div className="text-center">
          <div className="font-signature text-5xl text-bordeaux">Élite Beauté</div>
          <div className="eyebrow mt-1 text-soft">Nouveau mot de passe</div>
        </div>
        <ResetForm token={token} />
      </div>
    </div>
  );
}
