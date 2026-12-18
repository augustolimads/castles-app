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

export interface TaleSpireGlobalApi {
  dice?: TaleSpireDiceApi;
  urls?: TaleSpireUrlsApi;
  chat?: TaleSpireChatApi;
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
