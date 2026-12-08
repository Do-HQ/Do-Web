import { shareImage, shareSize, shareType } from "@/lib/server/share-image";

export const alt = "The Squircle blog";
export const size = shareSize;
export const contentType = shareType;

export default function OpengraphImage() {
  return shareImage({ title: "What we shipped, and how we work with agents", note: "Squircle blog", cover: "blog-home" });
}
