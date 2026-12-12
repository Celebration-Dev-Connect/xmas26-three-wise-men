// The three kinds of post, with the words and colours used for them everywhere.

import type { Kind } from "./api.ts";

export const KINDS: Record<Kind, { label: string; prompt: string; color: string; emoji: string }> = {
  praise: { label: "Praise", prompt: "What are you celebrating?", color: "#f6c945", emoji: "🙌" },
  thanks: { label: "Thanks", prompt: "What are you thankful for?", color: "#e2574c", emoji: "💛" },
  prayer: { label: "Prayer", prompt: "What are you praying for?", color: "#7fb6ff", emoji: "🙏" },
};

export const KIND_ORDER: Kind[] = ["thanks", "praise", "prayer"];
