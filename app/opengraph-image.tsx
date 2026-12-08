import { shareImage, shareSize, shareType } from "@/lib/server/share-image";

// Shown when any Squircle link is shared, unless the page has a picture of its own.
export const alt = "Squircle: a workspace where people and AI agents work together";
export const size = shareSize;
export const contentType = shareType;

export default function OpengraphImage() {
  return shareImage({ title: "Agents do the work. You make the calls.", note: "A workspace for people and AI agents", cover: "squircle" });
}
