/**
 * Ce que voit un compte qui n'a plus de diagnostic, à l'entrée de la création.
 *
 * Plutôt que de laisser remplir trois étapes pour refuser à la fin, on le dit
 * tout de suite, avec ce qu'il y a à faire : commander, ou écrire au support.
 * Une commande déjà passée et pas encore confirmée est rappelée : c'est le cas
 * le plus fréquent de quelqu'un qui vient de commander.
 *
 * Dans l'app iPhone et iPad, rien ne mène à une commande : l'App Store
 * l'interdit hors de ses achats intégrés (règle 3.1.1). On y renvoie au support.
 */
import { Link } from 'react-router-dom'
import { ClipboardCheck, LifeBuoy } from 'lucide-react'
import { Button, Card, CardContent } from '@/components/ui'
import { estAppNative } from '@/lib/plateforme'
import { dateLongue } from '@/lib/licence'
import { BOUTON_PLEIN } from '@/components/licence/styles'
import type { EtatLicence } from '@/lib/api-types'

export function PlusDeDiagnostic({ licence, besoin = 1 }: {
  licence: Pick<EtatLicence, 'solde' | 'partage' | 'commandesEnAttente'>
  /** Le nombre de diagnostics que la création demandait. */
  besoin?: number
}) {
  const attente = licence.commandesEnAttente
  return (
    <Card data-visite="licence-epuisee">
      <CardContent className="mx-auto max-w-xl space-y-4 py-12 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <ClipboardCheck className="h-6 w-6" strokeWidth={1.7} />
        </span>
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">
            {licence.solde > 0 ? 'Pas assez de diagnostics disponibles' : 'Plus de diagnostic disponible'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {licence.solde > 0
              ? `Cette création demande ${besoin} diagnostics, un par bâtiment, et ${licence.partage ? 'votre organisation' : 'votre compte'} en a ${licence.solde}.`
              : `Créer un diagnostic en utilise un, et ${licence.partage ? 'votre organisation' : 'votre compte'} n’en a plus.`}
            {' '}Vos diagnostics existants restent ouverts : vous pouvez continuer à y travailler.
          </p>
        </div>

        {attente.length > 0 && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-left text-sm text-blue-900">
            {attente.map((c) => (
              <p key={c.reference}>
                Votre commande {c.reference} du {dateLongue(c.createdAt)} attend sa confirmation par Diagly.
              </p>
            ))}
            <p className="mt-1 text-blue-900/80">
              Vos diagnostics seront disponibles dès qu’elle est confirmée.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {!estAppNative && (
            <Link to="/commander?offre=unite">
              <Button className={BOUTON_PLEIN}>
                Commander des diagnostics
              </Button>
            </Link>
          )}
          <Link to="/app/support/new" state={{ sujet: 'Diagnostics disponibles sur mon compte' }}>
            <Button variant="outline"><LifeBuoy className="mr-2 h-4 w-4" />Contacter le support</Button>
          </Link>
          <Link to="/app/projects"><Button variant="ghost">Mes diagnostics</Button></Link>
        </div>
      </CardContent>
    </Card>
  )
}
