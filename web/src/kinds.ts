// The three kinds of post, with the words and colours used for them everywhere.

import type { Kind } from "./api.ts";

type KindLook = {
  label: string;
  prompt: string;
  /** The main colour, used for badges and borders. */
  color: string;
  /** Lighter and darker shades, used to make the ornament look like glass. */
  light: string;
  dark: string;
  /** The colour of the decoration painted on the ornament. */
  trim: string;
};

export const KINDS: Record<Kind, KindLook> = {
  thanks: { label: "Thanks", prompt: "What are you thankful for?", color: "#e0484a", light: "#ffb3a6", dark: "#6f0f1f", trim: "#f6d98a" },
  praise: { label: "Praise", prompt: "What are you celebrating?", color: "#f2b632", light: "#fff3bf", dark: "#8f5f06", trim: "#fffaf0" },
  prayer: { label: "Prayer", prompt: "What are you praying for?", color: "#4a96ee", light: "#cfe6ff", dark: "#123a78", trim: "#f1f6ff" },
};

export const KIND_ORDER: Kind[] = ["thanks", "praise", "prayer"];
