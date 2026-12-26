import { readFileSync } from "node:fs";
import { join } from "node:path";
import Outil from "@/components/Outil";

// Le fichier d'exemple est lu une seule fois, au moment du build.
export const dynamic = "force-static";

export default function Page() {
  return <Outil csvExemple={readFileSync(join(process.cwd(), "data", "dossiers_mpr.csv"), "utf8")} />;
}
