"use client";
/* eslint-disable react-hooks/set-state-in-effect -- dialogs reset their form when opened; auth/viewport sync on mount */

import * as React from "react";
import { api, ApiError, onAuthEvent, tokens } from "@/lib/api";
import { STAFF_ROLES, type User } from "@/lib/types";

type AuthState = {
  user: User | null;
  loading: boolean;
  locked: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
  reload: () => Promise<User | null>;
  /** Hide UI from permissions, never from the role name. */
  can: (module: string, action?: string) => boolean;
};

const Ctx = React.createContext<AuthState | null>(null);

export const WRONG_APP =
  "This app is for managers and receptionists. Use the app made for your account type.";
const TRAINER_APP = "Employee trainers sign in to the AuraFit Trainer app, with this same username and password.";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [lockedFlag, setLockedFlag] = React.useState(false);

  const logout = React.useCallback(() => {
    tokens.clear();
    setUser(null);
    setLockedFlag(false);
  }, []);

  const reload = React.useCallback(async () => {
    if (!tokens.access && !tokens.refresh) {
      setUser(null);
      return null;
    }
    try {
      const me = await api<User>("/auth/me/");
      if (!STAFF_ROLES.includes(me.role)) {
        tokens.clear();
        setUser(null);
        return null;
      }
      setUser(me);
      setLockedFlag(false);
      return me;
    } catch (e) {
      if (e instanceof ApiError && e.code === "tenant_locked") {
        setLockedFlag(true);
      } else if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        tokens.clear();
        setUser(null);
      }
      return null;
    }
  }, []);

  React.useEffect(() => {
    reload().finally(() => setLoading(false));
  }, [reload]);

  React.useEffect(
    () =>
      onAuthEvent((e) => {
        if (e === "tenant_locked") setLockedFlag(true);
        if (e === "signed_out") setUser(null);
      }),
    [],
  );

  const login = React.useCallback(async (username: string, password: string) => {
    const data = await api<{ access: string; refresh: string; user: User }>("/auth/login/", {
      method: "POST",
      body: { username, password },
      auth: false,
    });
    if (!STAFF_ROLES.includes(data.user.role)) {
      throw new ApiError(403, data.user.role === "employee_trainer" ? TRAINER_APP : WRONG_APP, "wrong_app");
    }
    tokens.set(data.access, data.refresh);
    setUser(data.user);
    setLockedFlag(false);
    return data.user;
  }, []);

  const can = React.useCallback(
    (module: string, action = "view") => Boolean(user?.permissions?.[module]?.includes(action)),
    [user],
  );

  const value = React.useMemo(
    () => ({ user, loading, locked: lockedFlag, login, logout, reload, can }),
    [user, loading, lockedFlag, login, logout, reload, can],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
