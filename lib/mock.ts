import type { Project } from "@/lib/types";

// Temporary seed data until Convex is wired in.
export const PROJECTS: Project[] = [
  { id: "website-relaunch", name: "Website relaunch", summary: "Get the new marketing site live before the December campaign.", color: "#E8692A", due: "Dec 18", status: "on-track" },
  { id: "q1-hiring", name: "Q1 hiring", summary: "Hire a product designer and two engineers.", color: "#2F6FD6", due: "Jan 31", status: "on-track" },
  { id: "mobile-app-v2", name: "Mobile app v2", summary: "Ship the redesigned mobile app.", color: "#1F8A4C", due: "Feb 14", status: "on-track" },
  { id: "team-offsite", name: "Team offsite", summary: "Plan a weekend offsite for 12 people.", color: "#7A4FD0", due: "Jan 16", status: "paused" },
];
