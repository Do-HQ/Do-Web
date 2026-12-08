import { shareImage, shareSize, shareType } from "@/lib/server/share-image";

export const alt = "The team behind Squircle";
export const size = shareSize;
export const contentType = shareType;

export default function OpengraphImage() {
  return shareImage({ title: "The team behind Squircle", note: "Who makes it, why, and how we work", cover: "team" });
}
