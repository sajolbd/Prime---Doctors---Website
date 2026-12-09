import {
  Baby,
  Bone,
  Brain,
  Ear,
  Eye,
  Flower2,
  HeartPulse,
  Salad,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';

/** Data files reference icons by string key so they stay JSON-safe. */
export const SPECIALITY_ICONS: Record<string, LucideIcon> = {
  heartPulse: HeartPulse,
  sparkles: Sparkles,
  baby: Baby,
  flower: Flower2,
  bone: Bone,
  ear: Ear,
  salad: Salad,
  brain: Brain,
  stethoscope: Stethoscope,
  eye: Eye,
};

export function specialityIcon(key: string): LucideIcon {
  return SPECIALITY_ICONS[key] ?? Stethoscope;
}
