/**
 * @gbook-launcher/api
 *
 * Official TypeScript Plugin SDK for Palette (Googlebook OS Command Palette).
 * Plugins are bundled into single-file ES2020 ESM modules and executed inside
 * an isolated QuickJS runtime on Android.
 */

export type PluginPermission = "network" | "clipboard" | "storage" | "system";

export interface PreferenceSchema {
  key: string;
  title: string;
  type: "text" | "password";
  required?: boolean;
}

export interface ManifestSchema {
  id: string;
  name: string;
  keyword: string;
  description: string;
  icon?: string;
  permissions?: PluginPermission[];
  allowedDomains?: string[];
  preferences?: PreferenceSchema[];
}

export type IntentExtraValue = string | number | boolean;

export type ActionHandler =
  | { type: "openUrl"; url: string }
  | { type: "copy"; text: string }
  | {
      type: "intent";
      action: string;
      data?: string;
      mimeType?: string;
      extras?: Record<string, IntentExtraValue>;
    }
  | { type: "callback"; handlerId: string };

export interface Action {
  title: string;
  shortcut?: string;
  onAction: ActionHandler;
}

export interface ListItem {
  id: string;
  title: string;
  subtitle?: string;
  accessories?: string[];
  detailMarkdown?: string;
  actions: Action[];
}

export type ViewResult =
  | { type: "list"; items: ListItem[]; placeholder?: string }
  | { type: "detail"; markdown: string; actions: Action[] }
  | { type: "toast"; style: "success" | "failure"; title: string };

export interface PluginContext {
  query: string;
  preferences: Record<string, string>;
}

export interface HostFetchInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface HostFetchResponse {
  status: number;
  text(): Promise<string>;
  json(): Promise<any>;
}

export interface HostDeviceInfo {
  batteryPct: number;
  isCharging: boolean;
  freeStorageBytes: number;
  totalStorageBytes: number;
  freeRamBytes: number;
  totalRamBytes: number;
  screenWidth: number;
  screenHeight: number;
  densityDpi: number;
  androidVersion: string;
  deviceModel: string;
  networkType: string;
}

export interface HostRecentFile {
  name: string;
  path: string;
  relativePath: string;
  sizeBytes: number;
  lastModifiedMs: number;
  mimeType: string;
}

export type MediaCommand =
  | "play_pause"
  | "next"
  | "previous"
  | "vol_up"
  | "vol_down"
  | "mute";

export interface HostBridge {
  fetch(url: string, init?: HostFetchInit): Promise<HostFetchResponse>;
  clipboard: {
    readText(): Promise<string>;
    writeText(text: string): Promise<void>;
  };
  storage: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
  };
  system: {
    mediaControl(command: MediaCommand): Promise<void>;
    getDeviceInfo(): Promise<HostDeviceInfo>;
    getRecentFiles(limit?: number): Promise<HostRecentFile[]>;
    openLocalFile(path: string, mimeType?: string): Promise<void>;
    openUrls(urls: string[]): Promise<void>;
  };
  toast(title: string, style?: "success" | "failure"): void;
}

/**
 * Contract exported by a Palette plugin.
 */
export interface PluginModule {
  search(context: PluginContext): Promise<ViewResult> | ViewResult;
  onAction?(
    handlerId: string,
    context: PluginContext
  ): Promise<ViewResult | void> | ViewResult | void;
}

declare global {
  const host: HostBridge;
}
