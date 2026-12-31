import { IContextType, Passer } from "@/types";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, clearToken, getToken, getAuthProvider, clearAuthProvider } from "@/lib/api/client";
import { AuthContext, INITIAL_USER } from "@/context/userContext";

const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<Passer>(INITIAL_USER);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const navigate = useNavigate();

  const checkAuthUser = useCallback(async () => {
    try {
      setIsLoading(true);
      if (!getToken()) {
        setIsAuthenticated(false);
        return false;
      }
      const me = await api.get<Passer>('/api/auth/me');
      if (me?.id) {
        setUser({
          id: me.id,
          name: me.name || '',
          username: me.username || '',
          email: me.email || '',
          imageUrl: me.imageUrl || '',
          bio: me.bio || '',
          roles: Array.isArray(me.roles) ? me.roles : [],
        });
        setIsAuthenticated(true);
        return true;
      }
      setIsAuthenticated(false);
      return false;
    } catch (error) {
      console.log(error);
      setIsAuthenticated(false);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuthUser();
  }, [checkAuthUser]);

  // VITE_AD_TENANT_ID must be set in .env.local — 'common' is the generic fallback endpoint
  const TENANT = import.meta.env.VITE_AD_TENANT_ID || 'common';
  const MS_LOGOUT = `https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/logout`
    + `?post_logout_redirect_uri=${encodeURIComponent(`${import.meta.env.VITE_APP_URL || window.location.origin}/sign-in`)}`;

  const signOut = async () => {
    const provider = getAuthProvider();
    clearToken();
    clearAuthProvider();
    setUser(INITIAL_USER);
    setIsAuthenticated(false);
    if (provider === 'microsoft') {
      // Clear Microsoft SSO session so next login shows the Microsoft page
      window.location.href = MS_LOGOUT;
    } else {
      navigate('/sign-in');
    }
  };

  const value: IContextType = {
    user,
    setUser,
    isLoading,
    isAuthenticated,
    setIsAuthenticated,
    checkAuthUser,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
