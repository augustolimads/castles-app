import { create } from 'zustand';
import { dispatchAppRoll } from '@/modules/talespire';

interface RollDiceState {
    formula: string;
    setFormula: (formula: string, label?: string) => void;
}

export const useRollDiceStore = create<RollDiceState>((set) => ({
    formula: '',
    setFormula: (formula, label) => {
        set({ formula });
        if (formula.trim()) {
            void dispatchAppRoll({
                formula,
                label: label?.trim() || 'Ficha',
                showToast: true,
            });
        }
    },
}));

export function setRollDice(formula: string, label?: string) {
    useRollDiceStore.getState().setFormula(formula, label);
}

export function buildD20Formula(rawModifier: string | number | undefined): string {
    const trimmed = String(rawModifier ?? '').trim();
    if (!trimmed) return '1d20';
    const numeric = Number(trimmed);
    if (!Number.isNaN(numeric)) {
        if (numeric === 0) return '1d20';
        return numeric > 0 ? `1d20+${numeric}` : `1d20${numeric}`;
    }
    if (trimmed.startsWith('+') || trimmed.startsWith('-')) {
        return `1d20${trimmed}`;
    }
    return `1d20+${trimmed}`;
}