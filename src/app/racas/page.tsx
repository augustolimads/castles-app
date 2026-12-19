"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCompendiumRacesAndClasses } from "@/modules/compendium-v2/data/use-compendium-catalog";

function RacesContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { races, loading } = useCompendiumRacesAndClasses();

  const currentRace = searchParams.get("raca") || races[0]?.slug || "anao";

  const handleRaceChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("raca", value);
    router.push(`?${params.toString()}`);
  };

  const selectedRace =
    races.find(
      (race) => race.slug === currentRace || race.id === currentRace,
    ) ?? races[0];

  if (loading) {
    return (
      <div className="mt-4 text-sm text-muted-foreground">
        Carregando raças...
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-6">
      <header className="sticky top-2 z-10 page-header-bar px-3 py-2 flex gap-3 items-center">
        <SidebarTrigger variant="outline" size="lg" className="p-4 shrink-0" />
        <Select
          value={selectedRace?.slug ?? ""}
          onValueChange={handleRaceChange}
        >
          <SelectTrigger className="w-full lg:hidden">
            <SelectValue placeholder="Selecione uma raça" />
          </SelectTrigger>
          <SelectContent>
            {races.map((race) => (
              <SelectItem key={race.id} value={race.slug}>
                {race.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Tabs
          value={selectedRace?.slug ?? ""}
          className="hidden lg:block"
          onValueChange={handleRaceChange}
        >
          <TabsList variant="default">
            {races.map((race) => (
              <TabsTrigger key={race.id} value={race.slug}>
                {race.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </header>

      {selectedRace && (
        <div className="space-y-6 flex flex-col lg:flex-row gap-6">
          <Card className="lg:w-1/3">
            <CardHeader>
              <CardTitle className="text-2xl">{selectedRace.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-semibold w-1/3">
                      Idiomas
                    </TableCell>
                    <TableCell>{selectedRace.languages}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold">Tamanho</TableCell>
                    <TableCell>{selectedRace.size}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold">Movimento</TableCell>
                    <TableCell>{selectedRace.movement}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold">
                      Classes Típicas
                    </TableCell>
                    <TableCell>{selectedRace.typicalClasses}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold">
                      Modificador de Atributo
                    </TableCell>
                    <TableCell>{selectedRace.attributeMod}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold">
                      Modificador de Classe
                    </TableCell>
                    <TableCell>{selectedRace.classMod}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold">Visão</TableCell>
                    <TableCell>{selectedRace.vision}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {selectedRace.traits && selectedRace.traits.length > 0 && (
            <Card className="flex-1">
              <CardHeader>
                <CardTitle>Características Especiais</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {selectedRace.traits.map((trait, index) => (
                    <div key={trait.id}>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{index + 1}</Badge>
                          <h3 className="font-semibold">{trait.title}</h3>
                        </div>
                        <p className="text-muted-foreground pl-8">
                          {trait.description}
                        </p>
                      </div>
                      {index < selectedRace.traits.length - 1 && (
                        <Separator className="mt-4" />
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export default function RacesPage() {
  return (
    <Suspense fallback={<div className="mt-4">Carregando...</div>}>
      <RacesContent />
    </Suspense>
  );
}
