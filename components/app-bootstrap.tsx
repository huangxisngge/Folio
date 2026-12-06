"use client";

import { useEffect } from "react";
import { ensureSeedData } from "@/lib/db";

export function AppBootstrap() {
  useEffect(() => {
    void ensureSeedData();
  }, []);

  return null;
}
