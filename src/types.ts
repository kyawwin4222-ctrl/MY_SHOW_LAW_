/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LawSection {
  id: string;
  sectionNo: string;      // Myanmar representation (e.g. "၃၇၉")
  sectionNoEn: string;    // English representation (e.g. "379")
  titleMy: string;        // Title in Myanmar
  titleEn: string;        // Title in English
  category: "penal" | "const" | "labor" | "other";
  description: string;    // Full explanation in Myanmar
  penalties?: string;     // Penalty specifications, if applicable
  reference: string;      // Name of the law (e.g. "ရာဇသတ်ကြီး ဥပဒေ")
  keyKeywords: string[];  // For search enhancement
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export type LawCategory = "all" | "penal" | "const" | "labor" | "other" | "bookmarks";
