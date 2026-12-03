/**
 * Le rang d'un niveau d'après son nom, sans autre dépendance : la
 * présentation, la maquette 3D et les métrés s'en servent tous.
 */

const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Le rang d'un niveau, pour ranger les tableaux du bas vers le haut :
 * « 2e sous-sol » avant « Sous-sol », puis « Rez », « 1er », « 1er au 3e »,
 * les combles et la toiture. null quand le nom ne dit pas de niveau (une
 * façade, une coupe) : ces feuilles suivent, dans l'ordre du jeu.
 */
export function rangDuNiveau(nom: string): number | null {
  const t = sansAccents(nom)
  const sousSol = t.match(/(\d+)\s*(?:er|re|e|eme)?\s*sous[- ]?sols?/)
  if (sousSol) return -Number(sousSol[1])
  if (/sous[- ]?sols?|\bss\b|\bcaves?\b|souterrain/.test(t)) return -1
  const negatif = t.match(/(?:^|\s)-\s?(\d+)\b/)
  if (negatif) return -Number(negatif[1])
  if (/rez[- ]?inferieur/.test(t)) return -0.5
  if (/rez[- ]?superieur/.test(t)) return 0.5
  if (/\brez\b|\brdc\b/.test(t)) return 0
  const etage = t.match(/\b(\d+)\s*(?:er|re|e|eme)\b/) ?? t.match(/\b(?:etages?|niveau)\s+(\d+)\b/)
  if (etage) return Number(etage[1])
  if (/combles?|attique|galetas|sous[- ]toit/.test(t)) return 50
  if (/toiture|\btoit\b/.test(t)) return 60
  return null
}
