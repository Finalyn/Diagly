/**
 * Page publique « bientôt disponible » affichée sur la racine.
 * L'accès à l'application se fait directement via /login (puis /app/dashboard).
 */
export function Soon() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-gray-50 to-white px-6 text-center">
      <div className="flex items-center gap-2.5 mb-8">
        <img src="/diagly-logo.svg" alt="Diagly" width={126} height={40} className="h-10 w-auto" />
      </div>

      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Bientôt disponible</h1>
      <p className="mt-4 text-muted-foreground max-w-md leading-relaxed">
        La plateforme de diagnostic de bâtiments pour les professionnels arrive très prochainement.
      </p>

      <div className="mt-10 text-xs text-muted-foreground">
        Une question ? <a href="mailto:contact@diagly.ch" className="text-primary hover:underline">contact@diagly.ch</a>
      </div>
    </div>
  )
}
