import { cp } from "node:fs/promises";
await cp(new URL("../../../plugins/builtin/", import.meta.url), new URL("../plugins/", import.meta.url), { recursive: true });
