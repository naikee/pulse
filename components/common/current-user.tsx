"use client";

import { createContext, useContext } from "react";

const CurrentUserContext = createContext<{ username: string | null }>({
  username: null,
});

export function CurrentUserProvider({
  username,
  children,
}: {
  username: string;
  children: React.ReactNode;
}) {
  return (
    <CurrentUserContext.Provider value={{ username }}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser(): { username: string | null } {
  return useContext(CurrentUserContext);
}
