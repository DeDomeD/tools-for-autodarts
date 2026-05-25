export type ConnectionState = "unknown" | "connecting" | "connected" | "disconnected";

export type ConnectionStatus = {
  state: ConnectionState;
  url: string;
  lastError: string;
  attempts: number;
  exhausted: boolean;
};

export type AdmConnectionSettings = {
  obsEnabled: boolean;
  obsUrl: string;
  obsPassword: string;
  sbEnabled: boolean;
  sbUrl: string;
  sbPassword: string;
};

export const DEFAULT_CONNECTION_SETTINGS: AdmConnectionSettings = {
  obsEnabled: true,
  obsUrl: "ws://127.0.0.1:4455/",
  obsPassword: "",
  sbEnabled: true,
  sbUrl: "ws://127.0.0.1:8080/",
  sbPassword: ""
};
