import { shareImage, shareSize, shareType } from "@/lib/server/share-image";

export const alt = "Pricing";
export const size = shareSize;
export const contentType = shareType;

export default function OpengraphImage() {
  return shareImage({ title: "Start free. Pay when agents are part of every day.", note: "Plans and what each includes", cover: "pricing" });
}
