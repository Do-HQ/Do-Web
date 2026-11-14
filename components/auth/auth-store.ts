"use client";

import { create } from "zustand";

/**
 * In-memory hand-off between auth screens (e.g. the email shown on /verify).
 * Nothing is persisted or sent anywhere. Replace with real auth later.
 */
type AuthDraft = {
  name: string;
  email: string;
  workspace: string;
  set: (patch: Partial<Omit<AuthDraft, "set">>) => void;
};

export const useAuthDraft = create<AuthDraft>((set) => ({
  name: "",
  email: "",
  workspace: "",
  set: (patch) => set(patch),
}));
