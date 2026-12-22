"use client";

import { Dices, RefreshCw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  generateNpcProfile,
  NPC_BACKGROUNDS_TABLE_4_29,
  NPC_DISPOSITIONS_TABLE_4_30,
  NPC_PERSONALITIES_TABLE_4_31,
  NPC_RACES,
  type NpcLifeProfile,
  rollNpcBackground,
  rollNpcDisposition,
  rollNpcName,
  rollNpcPersonality,
  rollNpcRace,
} from "../domain/hireling-rules";

interface NpcLifeCardProps {
  profile: NpcLifeProfile;
  onChange: (next: NpcLifeProfile) => void;
  title?: string;
  subtitle?: string;
}

export function NpcLifeCard({
  profile,
  onChange,
  title = "Identidade & Vida do PNJ",
  subtitle = "Tabelas 4.29–4.31 do GGC (sem traços contraditórios)",
}: NpcLifeCardProps) {
  const handleTraitChange = (index: 0 | 1 | 2, value: string) => {
    const next: [string, string, string] = [...profile.personality];
    next[index] = value;
    onChange({ ...profile, personality: next });
  };

  return (
    <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">{title}</span>
          </h3>
          <p className="text-[11px] text-muted-foreground">{subtitle}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange(generateNpcProfile())}
          className="h-8 gap-1.5 text-xs shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Gerar Novo
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Nome */}
        <div className="space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">Nome</Label>
          <div className="flex items-center gap-1 min-w-0">
            <Input
              value={profile.name}
              onChange={(e) => onChange({ ...profile, name: e.target.value })}
              className="h-8 text-xs w-full min-w-0"
              placeholder="Nome do PNJ"
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0 cursor-pointer"
              title="Rolar outro nome"
              onClick={() => onChange({ ...profile, name: rollNpcName() })}
            >
              <Dices className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Raça */}
        <div className="space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">Raça</Label>
          <div className="flex items-center gap-1 min-w-0">
            <Select
              value={profile.race}
              onValueChange={(value) => onChange({ ...profile, race: value })}
            >
              <SelectTrigger className="h-8 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NPC_RACES.map((race) => (
                  <SelectItem key={race} value={race}>
                    {race}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0 cursor-pointer"
              title="Rolar raça"
              onClick={() => onChange({ ...profile, race: rollNpcRace() })}
            >
              <Dices className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Disposição (Tab. 4.30) */}
        <div className="space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">
            Disposição (Tab. 4.30)
          </Label>
          <div className="flex items-center gap-1 min-w-0">
            <Select
              value={profile.disposition}
              onValueChange={(value) =>
                onChange({ ...profile, disposition: value })
              }
            >
              <SelectTrigger className="h-8 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NPC_DISPOSITIONS_TABLE_4_30.map((entry) => (
                  <SelectItem key={entry.value} value={entry.value}>
                    {entry.value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0 cursor-pointer"
              title="Rolar disposição (d20)"
              onClick={() =>
                onChange({ ...profile, disposition: rollNpcDisposition() })
              }
            >
              <Dices className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Antecedente (Tab. 4.29) */}
        <div className="space-y-1 min-w-0">
          <Label className="text-xs text-muted-foreground">
            Antecedente (Tab. 4.29)
          </Label>
          <div className="flex items-center gap-1 min-w-0">
            <Select
              value={profile.background}
              onValueChange={(value) =>
                onChange({ ...profile, background: value })
              }
            >
              <SelectTrigger className="h-8 text-xs w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NPC_BACKGROUNDS_TABLE_4_29.map((entry) => (
                  <SelectItem key={entry.value} value={entry.value}>
                    {entry.value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0 cursor-pointer"
              title="Rolar antecedente (d20)"
              onClick={() =>
                onChange({ ...profile, background: rollNpcBackground() })
              }
            >
              <Dices className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Personalidade — 3 Traços (Tab. 4.31) */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">
            Personalidade — 3 traços (Tab. 4.31)
          </Label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px] gap-1 cursor-pointer"
            onClick={() =>
              onChange({ ...profile, personality: rollNpcPersonality() })
            }
          >
            <Dices className="h-3 w-3" />
            Rolar 3
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {([0, 1, 2] as const).map((idx) => (
            <div key={`trait-slot-${idx}`} className="min-w-0">
              <Select
                value={profile.personality[idx]}
                onValueChange={(value) => handleTraitChange(idx, value)}
              >
                <SelectTrigger className="h-8 text-xs w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NPC_PERSONALITIES_TABLE_4_31.map((trait) => (
                    <SelectItem key={trait} value={trait}>
                      {trait}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          <Badge variant="secondary" className="text-[11px]">
            {profile.race}
          </Badge>
          <Badge variant="outline" className="text-[11px]">
            {profile.disposition}
          </Badge>
          <Badge variant="outline" className="text-[11px]">
            {profile.background}
          </Badge>
          {profile.personality.map((trait, idx) => (
            <Badge
              key={`badge-${idx}-${trait}`}
              variant="secondary"
              className="text-[11px] bg-primary/10 text-primary border-primary/20"
            >
              {trait}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
