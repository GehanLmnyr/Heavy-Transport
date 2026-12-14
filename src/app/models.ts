export type EquipmentType = 'excavator' | 'truck' | 'other';
export type EntryKind = 'income' | 'expense';

export interface Equipment {
  id: string;
  name: string;
  type: EquipmentType;
  code: string | null;
  notes: string | null;
  created_at?: string;
}

/** عملية مالية: دخل (شغلانة) أو مصروف على معدة */
export interface Entry {
  id: string;
  equipment_id: string;
  kind: EntryKind;
  /** بند المصروف (للمصاريف بس) */
  category: string | null;
  /** للدخل: المبلغ المتفق عليه. للمصروف: المبلغ */
  amount: number;
  /** للدخل: اللي اتقبض فعلاً. للمصروف: نفس المبلغ */
  paid: number;
  date: string; // yyyy-mm-dd
  description: string | null;
  created_at?: string;
}

export interface Partner {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  created_at?: string;
}

/** نصيب شريك في معدة (0.25 = ربع) */
export interface Share {
  id: string;
  partner_id: string;
  equipment_id: string;
  share: number;
}

export interface Option<T extends string = string> {
  value: T;
  label: string;
  icon: string;
}

export const EQUIPMENT_TYPES: Option<EquipmentType>[] = [
  { value: 'excavator', label: 'حفار', icon: '🚜' },
  { value: 'truck', label: 'عربية نقل', icon: '🚛' },
  { value: 'other', label: 'معدة تانية', icon: '🏗️' },
];

export const EXPENSE_CATEGORIES: Option[] = [
  { value: 'fuel', label: 'وقود (بنزين / سولار)', icon: '⛽' },
  { value: 'repair', label: 'تصليح وصيانة', icon: '🔧' },
  { value: 'driver_wage', label: 'أجرة السواق', icon: '👷' },
  { value: 'driver_expenses', label: 'مصاريف السواق', icon: '🧾' },
  { value: 'other', label: 'مصاريف تانية', icon: '📦' },
];

export const SHARE_PRESETS = [
  { value: 0.25, label: 'ربع' },
  { value: 1 / 3, label: 'تلت' },
  { value: 0.5, label: 'نص' },
  { value: 2 / 3, label: 'تلتين' },
  { value: 0.75, label: 'تلت تربع' },
  { value: 1, label: 'كامل' },
];

export function equipmentIcon(type: EquipmentType | undefined): string {
  return EQUIPMENT_TYPES.find((t) => t.value === type)?.icon ?? '🏗️';
}

export function equipmentTypeLabel(type: EquipmentType | undefined): string {
  return EQUIPMENT_TYPES.find((t) => t.value === type)?.label ?? '';
}

export function categoryOf(value: string | null): Option {
  return EXPENSE_CATEGORIES.find((c) => c.value === value) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

/** "ربع" أو "نص" أو "37.5%" */
export function shareLabel(share: number): string {
  const preset = SHARE_PRESETS.find((p) => Math.abs(p.value - share) < 0.0001);
  if (preset) return preset.label;
  return `${Math.round(share * 10000) / 100}%`;
}

export function sharePercent(share: number): string {
  return `${Math.round(share * 10000) / 100}%`;
}
