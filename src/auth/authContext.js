import { createContext, useContext } from "react";

export const AuthContext = createContext({
  user: null, profile: null, isAdmin: false, loading: true,
  refreshProfile: () => {}, signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}
