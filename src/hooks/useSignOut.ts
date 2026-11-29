import { useAuth0 } from '@auth0/auth0-react';

/** Signs out and returns to the app's start page. */
export function useSignOut() {
  const { logout } = useAuth0();
  return () => logout({ logoutParams: { returnTo: window.location.origin } });
}
