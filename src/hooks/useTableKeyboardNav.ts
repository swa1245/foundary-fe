import { useEffect } from "react";
import { handleTableKeyboardNavigation } from "../utils/tableKeyboardNav";

/** Enables arrow-key cell navigation in all tables app-wide (same as ERP). */
export function useTableKeyboardNav(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const handler = (event: KeyboardEvent) => handleTableKeyboardNavigation(event);
    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [enabled]);
}
