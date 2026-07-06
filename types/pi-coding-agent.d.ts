declare module "@earendil-works/pi-coding-agent" {
  export interface ExtensionAPI {
    getSessionName(): string;
    setSessionName(name: string): void;
    on(event: "session_start", handler: () => void): void;
    on(
      event: "before_agent_start",
      handler: (
        event: { prompt: unknown; images?: unknown[] },
        context: { sessionManager: unknown }
      ) => void
    ): void;
  }
}
