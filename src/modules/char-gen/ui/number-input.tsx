import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface NumberInputProps {
  label: string;
  id: string;
  value?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange?: (value: number) => void;
}

export default function NumberInput({
  label,
  id,
  value = 0,
  min,
  max,
  disabled = false,
  onChange,
}: NumberInputProps) {
  const clamp = (num: number) => {
    const withMin = min !== undefined ? Math.max(min, num) : num;
    return max !== undefined ? Math.min(max, withMin) : withMin;
  };

  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          onChange?.(Number.isNaN(parsed) ? 0 : parsed);
        }}
        onBlur={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          const safeValue = clamp(Number.isNaN(parsed) ? (min ?? 0) : parsed);
          if (safeValue !== value) {
            onChange?.(safeValue);
          }
        }}
        placeholder={disabled ? "" : "0"}
      />
    </Field>
  );
}
