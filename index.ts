import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const TITLE_TIMEOUT_MS = 25_000;
const MAX_PROMPT_CHARS = 8_000;
const MAX_TITLE_CHARS = 60;
const FALLBACK_WORD_COUNT = 5;

type PromptPart = { type: string; text?: string };

function getPiInvocation(args: string[]): { command: string; args: string[] } {
	const currentScript = process.argv[1];
	const isBunVirtualScript = currentScript?.startsWith("/$bunfs/root/");
	if (currentScript && !isBunVirtualScript && fs.existsSync(currentScript)) {
		return { command: process.execPath, args: [currentScript, ...args] };
	}

	const execName = path.basename(process.execPath).toLowerCase();
	const isGenericRuntime = /^(node|bun)(\.exe)?$/.test(execName);
	if (!isGenericRuntime) return { command: process.execPath, args };

	return { command: "pi", args };
}

class SessionNameCandidate {
	constructor(private readonly text: string) {}

	validated(): string | null {
		const cleaned = this.text
			.trim()
			.split(/\r?\n/)
			.map((line) => line.trim())
			.filter(Boolean)[0]
			?.replace(/^#+\s*/, "")
			.replace(/^[-*]\s+/, "")
			.replace(/^`+|`+$/g, "")
			.replace(/^['\"]+|['\"]+$/g, "")
			.trim();

		if (!cleaned) return null;
		if (cleaned.length > MAX_TITLE_CHARS) return null;
		if (/[*_`#\[\]]/.test(cleaned)) return null;
		if (/[\r\n]/.test(cleaned)) return null;
		if (/(^|\s)(~?\/|[A-Za-z]:\\)\S+/.test(cleaned)) return null;
		if (/\b(?:token|secret|password|api[-_ ]?key)\b\s*[:=]/i.test(cleaned)) return null;
		if (/\b[A-Za-z0-9_-]{24,}\b/.test(cleaned)) return null;
		return cleaned;
	}
}

class FirstPrompt {
	constructor(
		private readonly prompt: unknown,
		private readonly imageCount: number,
	) {}

	cleanedForNaming(): string {
		const text = this.textContent()
			.replace(/<skill\b[^>]*>[\s\S]*?<\/skill>/gi, " ")
			.replace(/<available_skills>[\s\S]*?<\/available_skills>/gi, " ")
			.replace(/```[\s\S]*?```/g, " ")
			.replace(/`[^`]*`/g, " ")
			.replace(/\s+/g, " ")
			.trim();

		const suffix = this.imageCount > 0 ? " [image attached]" : "";
		return `${text.slice(0, MAX_PROMPT_CHARS)}${suffix}`.trim();
	}

	fallbackTitle(): string {
		const words = this.cleanedForNaming()
			.replace(/\[[^\]]+\]/g, " ")
			.replace(/[^\p{L}\p{N}\s-]/gu, " ")
			.split(/\s+/)
			.filter((word) => word.length > 2 && !/^\d+$/.test(word))
			.slice(0, FALLBACK_WORD_COUNT);

		if (words.length === 0) return this.imageCount > 0 ? "Image Prompt" : "New Session";
		const title = words.map((word) => word[0]?.toUpperCase() + word.slice(1)).join(" ");
		return new SessionNameCandidate(title).validated() ?? "New Session";
	}

	private textContent(): string {
		if (typeof this.prompt === "string") return this.prompt;
		if (!Array.isArray(this.prompt)) return String(this.prompt ?? "");
		return (this.prompt as PromptPart[])
			.filter((part) => part?.type === "text" && typeof part.text === "string")
			.map((part) => part.text)
			.join("\n");
	}
}

class SessionHistory {
	constructor(private readonly sessionManager: unknown) {}

	hasPriorUserPrompt(): boolean {
		const manager = this.sessionManager as {
			getBranch?: () => Array<{ type?: string; message?: { role?: string } }>;
		};
		try {
			return manager.getBranch?.().some((entry) => entry.type === "message" && entry.message?.role === "user") ?? false;
		} catch {
			return false;
		}
	}
}

class BackgroundSessionNamer {
	private attempted = false;

	constructor(private readonly pi: ExtensionAPI) {}

	reset(): void {
		this.attempted = false;
	}

	start(prompt: FirstPrompt): void {
		if (this.attempted || this.currentName()) return;
		this.attempted = true;

		void this.nameSession(prompt).catch(() => {
			this.setNameIfStillEmpty(prompt.fallbackTitle());
		});
	}

	private async nameSession(prompt: FirstPrompt): Promise<void> {
		const cleanedPrompt = prompt.cleanedForNaming();
		if (!cleanedPrompt) {
			this.setNameIfStillEmpty(prompt.fallbackTitle());
			return;
		}

		const modelTitle = await this.modelTitle(cleanedPrompt);
		this.setNameIfStillEmpty(modelTitle ?? prompt.fallbackTitle());
	}

	private setNameIfStillEmpty(name: string): void {
		const validated = new SessionNameCandidate(name).validated();
		if (!validated || this.currentName()) return;
		try {
			this.pi.setSessionName(validated);
		} catch {
			// The session may have ended before the background name finished.
		}
	}

	private currentName(): string {
		try {
			return this.pi.getSessionName();
		} catch {
			return "stale-session";
		}
	}

	private async modelTitle(cleanedPrompt: string): Promise<string | null> {
		const request = [
			"Create a short one-line title for this Pi coding session.",
			"Use 3-6 words. Return only the title: no markdown, no quotes, no explanation.",
			"Do not include secrets, exact private names, tokens, or long filesystem paths.",
			"Base the title on this first user prompt after stripped extension skill blocks:",
			cleanedPrompt,
		].join("\n\n");

		const args = [
			"--mode",
			"text",
			"-p",
			"--no-session",
			"--no-context-files",
			"--no-skills",
			"--no-extensions",
			"--no-tools",
			"--model",
			"openai-codex/gpt-5.4-mini",
			"--thinking",
			"low",
			request,
		];

		return await new Promise<string | null>((resolve) => {
			const invocation = getPiInvocation(args);
			const child = spawn(invocation.command, invocation.args, {
				stdio: ["ignore", "pipe", "ignore"],
				shell: false,
			});
			let stdout = "";
			const timeout = setTimeout(() => {
				child.kill("SIGTERM");
				resolve(null);
			}, TITLE_TIMEOUT_MS);

			child.stdout.on("data", (data) => {
				stdout += data.toString();
			});
			child.on("close", (code) => {
				clearTimeout(timeout);
				if (code !== 0) {
					resolve(null);
					return;
				}
				resolve(new SessionNameCandidate(stdout).validated());
			});
			child.on("error", () => {
				clearTimeout(timeout);
				resolve(null);
			});
		});
	}
}

export default function (pi: ExtensionAPI) {
	const namer = new BackgroundSessionNamer(pi);

	pi.on("session_start", () => {
		namer.reset();
	});

	pi.on("before_agent_start", (event, ctx) => {
		if (pi.getSessionName()) return;
		if (new SessionHistory(ctx.sessionManager).hasPriorUserPrompt()) return;

		const imageCount = Array.isArray(event.images) ? event.images.length : 0;
		namer.start(new FirstPrompt(event.prompt, imageCount));
	});
}
