// lovable-skill: lovable-auth-expo@10. A newer skill release replaces this file; extend behavior in app code.
//
// On Android the router also opens the sign-in return link (<scheme>://oauth-callback) as this route. signIn()
// reads the result from the browser session, so this screen only steps back out.
import { router } from "expo-router";
import { useEffect } from "react";

export default function OAuthCallback() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, []);
  return null;
}
