/**
 * Tipos oficiais da API de Symbiotes do TaleSpire (v0.1)
 * Documentação: https://symbiote-docs.talespire.com/
 */

export const TALESPIRE_SUPPORTED_DICE_SIDES = [
  4, 6, 8, 10, 12, 20, 100,
] as const;

export type TaleSpireSupportedDieSides =
  (typeof TALESPIRE_SUPPORTED_DICE_SIDES)[number];

export const TALESPIRE_MAX_DICE_PER_ROLL = 40;

export interface TaleSpireRollDescriptor {
  name: string;
  roll: string;
}

export interface TaleSpireRollValue {
  value: number;
}

export interface TaleSpireRollResultLeaf {
  kind: string; // ex.: "d20", "d6"
  results: number[];
}

export interface TaleSpireRollResultsOperation {
  operator: "+" | "-" | string;
  operands: TaleSpireRollResultNode[];
}

export type TaleSpireRollResultNode =
  | TaleSpireRollResultsOperation
  | TaleSpireRollResultLeaf
  | TaleSpireRollValue;

export interface TaleSpireRollResultsGroup {
  name?: string;
  result: TaleSpireRollResultNode;
}

export interface TaleSpireRollResultsPayload {
  rollId: string;
  clientId?: string;
  resultsGroups: TaleSpireRollResultsGroup[];
  gmOnly?: boolean;
  quiet?: boolean;
}

export interface TaleSpireRollRemovedPayload {
  rollId: string;
}

export interface TaleSpireRollEvent {
  kind: "rollResults" | "rollRemoved" | string;
  payload: TaleSpireRollResultsPayload | TaleSpireRollRemovedPayload;
}

export interface TaleSpireStateChangeEvent {
  kind:
    | "hasInitialized"
    | "willEnterBackground"
    | "willEnterForeground"
    | "willShutdown"
    | string;
  payload?: unknown;
}

export interface TaleSpireApiError {
  cause: string;
  endPoint?: string;
}

export interface TaleSpireDiceApi {
  putDiceInTray: (
    rollDescriptors: TaleSpireRollDescriptor[],
    quiet?: boolean,
  ) => Promise<string | TaleSpireApiError>;
  makeRollDescriptors?: (
    rollString: string,
  ) => Promise<TaleSpireRollDescriptor[] | TaleSpireApiError>;
  isValidRollString?: (rollStr: string) => Promise<boolean | TaleSpireApiError>;
  evaluateDiceResultsGroup?: (
    resultsGroup: TaleSpireRollResultsGroup,
  ) => Promise<number | TaleSpireApiError>;
}

export interface TaleSpireUrlsApi {
  submit: (urlStr: string) => Promise<undefined | TaleSpireApiError>;
}

export interface TaleSpireChatApi {
  send?: (
    message: string,
    target?: string,
  ) => Promise<undefined | TaleSpireApiError>;
}

export interface TaleSpireCreatureFragment {
  id: string;
}

export interface TaleSpireCreatureStat {
  name?: string;
  value: number;
  max: number;
}

export interface TaleSpireCreatureMorph {
  boardAssetId: string;
  scale: number;
}

export interface TaleSpireVector3 {
  x: number;
  y: number;
  z: number;
}

export interface TaleSpireCreatureInfo {
  id?: string;
  isUnique: boolean;
  name: string;
  nameSet?: boolean;
  link?: string;
  position?: TaleSpireVector3;
  rotation?: TaleSpireVector3;
  boardId?: string;
  morphs: TaleSpireCreatureMorph[];
  activeMorphIndex: number;
  hp: TaleSpireCreatureStat;
  stats?: TaleSpireCreatureStat[];
  torchIsOn?: boolean;
  isExplicitlyHidden?: boolean;
  isFlying?: boolean;
  idsOfActivePersistentEmotes?: string[];
  ownerIds?: string[];
}

export interface TaleSpireCreaturesApi {
  getSelectedCreatures: () => Promise<
    TaleSpireCreatureFragment[] | TaleSpireApiError
  >;
  getMoreInfo: (
    creatureFragmentsOrIds: Array<TaleSpireCreatureFragment | string>,
  ) => Promise<TaleSpireCreatureInfo[] | TaleSpireApiError>;
  createBlueprint: (
    creatureInfo: TaleSpireCreatureInfo,
  ) => Promise<string | TaleSpireApiError>;
  getUniqueCreaturesInThisCampaign?: () => Promise<
    TaleSpireCreatureFragment[] | TaleSpireApiError
  >;
}

export interface TaleSpireMiniData {
  /** URL talespire:// gerada por TS.creatures.createBlueprint ou colada manualmente */
  blueprintUrl: string;
  /** Dados completos da criatura capturados via TS.creatures.getMoreInfo (permite gerar blueprint atualizada com Nome/PV) */
  creatureInfo?: TaleSpireCreatureInfo;
  /** Nome original da miniatura no momento em que foi capturada */
  originalName?: string;
  /** Define se a miniatura é invocada como criatura única ou clonável */
  isUnique: boolean;
  /** Timestamp ISO de quando a miniatura foi vinculada */
  linkedAt: string;
}

export interface TaleSpireContentPackFragment {
  id: string;
}

export interface TaleSpireContentPackInfo {
  id: string;
  [key: string]: unknown;
}

export interface TaleSpireContentPacksApi {
  getContentPacks: () => Promise<
    TaleSpireContentPackFragment[] | TaleSpireApiError
  >;
  getMoreInfo: (
    contentPackFragmentsOrIds: Array<TaleSpireContentPackFragment | string>,
  ) => Promise<TaleSpireContentPackInfo[] | TaleSpireApiError>;
  findBoardObjectInPacks: (
    boardObjectFragmentOrId: string | { id: string },
    contentPacksInfos: TaleSpireContentPackInfo[],
  ) => unknown;
  createThumbnailElementForBoardObject: (
    boardObjectInfo: unknown,
    size?: number,
  ) => HTMLElement | null;
}

export interface TaleSpireGlobalApi {
  dice?: TaleSpireDiceApi;
  urls?: TaleSpireUrlsApi;
  chat?: TaleSpireChatApi;
  creatures?: TaleSpireCreaturesApi;
  contentPacks?: TaleSpireContentPacksApi;
  symbiote?: Record<string, unknown>;
}

export interface TaleSpireManifest {
  manifestVersion: 1;
  name: string;
  summary: string;
  entryPoint: string;
  kind: "webView";
  api: {
    version: "0.1";
    initializeEarly: boolean;
    subscriptions: {
      dice: {
        onRollResults: string;
      };
      symbiote: {
        onStateChangeEvent: string;
      };
    };
  };
  controls: {
    reload: boolean;
    navigation: boolean;
  };
  environment: {
    webViewBackgroundColor: string;
    loadTargetBehavior: "currentTab" | "newTab";
  };
}

export type TaleSpireDeeplinkKind =
  | "dice"
  | "slab"
  | "board"
  | "goto"
  | "asset"
  | "symbiote"
  | "custom";

export interface TaleSpireDispatchResult {
  dispatched: boolean;
  via?: "ts-api" | "ts-urls" | "deeplink";
  rollId?: string;
  deeplink?: string;
  error?: string;
}

declare global {
  interface Window {
    TS?: TaleSpireGlobalApi;
    com?: {
      bouncyrock?: {
        talespire?: TaleSpireGlobalApi;
      };
    };
    handleTaleSpireRollResult?: (event: TaleSpireRollEvent) => void;
    handleTaleSpireStateChange?: (event: TaleSpireStateChangeEvent) => void;
    __castlesTaleSpireEventBuffer?: {
      rolls: TaleSpireRollEvent[];
      states: TaleSpireStateChangeEvent[];
    };
  }
}
