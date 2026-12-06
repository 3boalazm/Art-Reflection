import type { Bilingual } from "@/lib/types";

/**
 * Egypt's 27 governorates (ISO 3166-2:EG) with the delivery zone each one
 * belongs to (06 §15). The zone assignment is the blueprint's placeholder
 * and changes with the courier contract (Q7); the governorate list does not.
 */
export interface Governorate {
  code: string;
  name: Bilingual;
  zoneCode: string;
}

const g = (code: string, en: string, ar: string, zoneCode: string): Governorate => ({
  code,
  name: { en, ar },
  zoneCode,
});

export const GOVERNORATES: Governorate[] = [
  g("EG-C", "Cairo", "القاهرة", "greater-cairo"),
  g("EG-GZ", "Giza", "الجيزة", "greater-cairo"),
  g("EG-KB", "Qalyubia", "القليوبية", "greater-cairo"),

  g("EG-ALX", "Alexandria", "الإسكندرية", "alex-delta"),
  g("EG-BH", "Beheira", "البحيرة", "alex-delta"),
  g("EG-DK", "Dakahlia", "الدقهلية", "alex-delta"),
  g("EG-DT", "Damietta", "دمياط", "alex-delta"),
  g("EG-GH", "Gharbia", "الغربية", "alex-delta"),
  g("EG-KFS", "Kafr El Sheikh", "كفر الشيخ", "alex-delta"),
  g("EG-MNF", "Monufia", "المنوفية", "alex-delta"),
  g("EG-SHR", "Sharqia", "الشرقية", "alex-delta"),

  g("EG-IS", "Ismailia", "الإسماعيلية", "canal-sinai"),
  g("EG-PTS", "Port Said", "بورسعيد", "canal-sinai"),
  g("EG-SUZ", "Suez", "السويس", "canal-sinai"),
  g("EG-JS", "South Sinai", "جنوب سيناء", "canal-sinai"),

  g("EG-FYM", "Faiyum", "الفيوم", "upper-egypt"),
  g("EG-BNS", "Beni Suef", "بني سويف", "upper-egypt"),
  g("EG-MN", "Minya", "المنيا", "upper-egypt"),
  g("EG-AST", "Asyut", "أسيوط", "upper-egypt"),
  g("EG-SHG", "Sohag", "سوهاج", "upper-egypt"),
  g("EG-KN", "Qena", "قنا", "upper-egypt"),
  g("EG-LX", "Luxor", "الأقصر", "upper-egypt"),
  g("EG-ASN", "Aswan", "أسوان", "upper-egypt"),

  g("EG-BA", "Red Sea", "البحر الأحمر", "remote"),
  g("EG-MT", "Matrouh", "مطروح", "remote"),
  g("EG-WAD", "New Valley", "الوادي الجديد", "remote"),
  g("EG-SIN", "North Sinai", "شمال سيناء", "remote"),
];

export function findGovernorate(code: string): Governorate | undefined {
  return GOVERNORATES.find((governorate) => governorate.code === code);
}
