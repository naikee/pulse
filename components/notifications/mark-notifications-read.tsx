"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { markNotificationsReadAction } from "@/actions/notifications";

export function MarkNotificationsRead() {
  const attempted = useRef(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;
    markNotificationsReadAction()
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      })
      .catch(() => {});
  }, [queryClient]);

  return null;
}
