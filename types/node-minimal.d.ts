declare const process: {
  argv: string[];
  execPath: string;
};

declare function setTimeout(handler: () => void, timeout: number): unknown;
declare function clearTimeout(timeout: unknown): void;

declare module "node:child_process" {
  export function spawn(
    command: string,
    args: string[],
    options: { stdio: ["ignore", "pipe", "ignore"]; shell: false }
  ): {
    stdout: { on(event: "data", handler: (data: { toString(): string }) => void): void };
    on(event: "close", handler: (code: number | null) => void): void;
    on(event: "error", handler: () => void): void;
    kill(signal: "SIGTERM"): void;
  };
}

declare module "node:fs" {
  export function existsSync(path: string): boolean;
}

declare module "node:path" {
  export function basename(path: string): string;
}
