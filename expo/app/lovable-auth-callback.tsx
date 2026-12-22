// lovable-skill: lovable-auth-expo@3. A newer skill release replaces this file; extend behavior in app code.
//
// Where Quick view's sign-in popup lands; importing lovable-auth-phone hands the result back to the preview.
import { router } from "expo-router";
import { useEffect } from "react";

import { completeSignInPopup } from "../lib/lovable-auth-phone";

export default function LovableAuthCallback() {
  useEffect(() => {
    // The preview closes its popup once it has the result; a page opened any other way goes home.
    if (!completeSignInPopup()) router.replace("/");
  }, []);
  return null;
}
