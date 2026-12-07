import { Router } from "express";
import { accesAdministration } from "../lib/admin-finalyn.js";
import { etatDeLaLicence } from "../lib/licence.js";
import { requireAuth } from "../middlewares/auth.js";

/**
 * La licence du compte connecté : combien de diagnostics il peut encore créer,
 * d'où ils viennent, et ce qui a été créé (lib/licence.ts).
 *
 * `admin` dit à l'application de montrer l'administration de Finalyn ;
 * `adminDoubleAuth`, que la double authentification du compte est en place,
 * sans quoi l'administration reste fermée (routes/admin.ts).
 */
const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const [etat, acces] = await Promise.all([etatDeLaLicence(req.auth!.sub), accesAdministration(req.auth!.sub)]);
  res.json({ ...etat, admin: acces.admin, adminDoubleAuth: acces.doubleAuth });
});

export default router;
