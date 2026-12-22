"use client";

import * as React from "react";
import { syncDeviceWithUser } from "@/lib/pushClient";

// Silencioso: nunca pide permiso. Solo asocia el dispositivo al usuario actual
// si ya había activado las notificaciones.
export function PushSync() {
  React.useEffect(() => {
    void syncDeviceWithUser();
  }, []);
  return null;
}
