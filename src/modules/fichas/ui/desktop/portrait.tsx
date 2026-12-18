'use client';

import { useEffect, useState } from 'react';
import { IconPickerButton } from '@/components/icon-picker';
import { useConfig } from '@/hooks/use-config';
import { cn } from '@/lib/utils';
import { getActiveMiniBoardAssetId } from '@/modules/talespire';
import { saveCharacter, useCharacterStore } from '../../stores/character';
import { TaleSpireMiniControl } from '../shared/talespire-mini-control';
import { TaleSpireMiniThumbnail } from '../shared/talespire-mini-thumbnail';
import ChangeImage from './change-image';

function Portrait() {
    const character = useCharacterStore();
    const updateCharacter = useCharacterStore((state) => state.updateCharacter);
    const enableTaleSpireSymbiote = useConfig(
        (state) => state.enableTaleSpireSymbiote,
    );
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const showTaleSpireMini = mounted && enableTaleSpireSymbiote;
    const miniAssetId = getActiveMiniBoardAssetId(character.taleSpireMini);
    const portraitHeightClass = showTaleSpireMini
        ? 'h-80 md:h-56'
        : 'h-98.5 md:h-75';

    function setPortrait(newPortrait: string) {
        updateCharacter({
            ...character,
            portrait: newPortrait,
        });
        saveCharacter();
    }

    return (
        <div id="portrait" className="h-full md:h-auto flex flex-col">
            <div className="border rounded-2xl overflow-hidden relative h-full">
                <TaleSpireMiniThumbnail
                    portrait={character.portrait}
                    boardAssetId={miniAssetId}
                    size={224}
                    className={cn('w-full', portraitHeightClass)}
                    fallback={
                        <img
                            src={character.portrait}
                            alt="Personagem do jogador"
                            className={cn('object-cover w-full', portraitHeightClass)}
                        />
                    }
                />
                <div
                    className="absolute left-0 right-0 top-0 bottom-0 bg-popover/95 opacity-0 hover:opacity-100 focus-within:opacity-100 text-popover-foreground transition-opacity duration-300 flex flex-col items-center justify-center px-2 gap-2"
                >
                    <div className="w-full space-y-1.5">
                        <label htmlFor="portrait-url" className="text-xs font-medium">
                            Retrato
                        </label>
                        <div className="flex items-center gap-1.5">
                            <ChangeImage
                                id="portrait-url"
                                image={character.portrait}
                                onChange={setPortrait}
                            />
                            <IconPickerButton
                                value={character.portrait}
                                onSelect={setPortrait}
                                modalTitle="Escolher retrato"
                                size="sm"
                                className="h-7 w-7"
                            />
                        </div>
                    </div>
                </div>
            </div>
            <TaleSpireMiniControl variant="portrait" />
        </div>
    );
}

export default Portrait;