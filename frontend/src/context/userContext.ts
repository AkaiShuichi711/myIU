import { createContext, useContext } from "react";
import type { IContextType, Passer } from "@/types";

export const INITIAL_USER: Passer = {
  id: "",
  name: "",
  username: "",
  email: "",
  imageUrl: "",
  bio: "",
  roles: [],
};

export const AuthContext = createContext<IContextType>({
  user: INITIAL_USER,
  isLoading: false,
  isAuthenticated: false,
  setUser: () => {},
  setIsAuthenticated: () => {},
  checkAuthUser: async () => false,
  signOut: async () => {},
});

export const useUserContext = () => useContext(AuthContext);
