export const observationApiVersion = 3;
export const modelCheckApiVersion = 1;

export function validateObservationBatch(value) {
  if ((value?.status === "incomplete" || value?.status === "invalid" || value?.status === "input-drift") && typeof value.reason === "string" && value.reason.trim()) {
    return { status: value.status, reason: value.reason };
  }
  if (value?.status !== "complete" || !Array.isArray(value.rows)) {
    throw new TypeError("Invalid observation batch status or rows");
  }
  const rows = Array.from(value.rows, (row) => {
    if (typeof row?.value !== "string") throw new TypeError("Expected an encoded Unvibe observation value");
    const location = row.location;
    if (location === undefined) return { value: row.value };
    const { file, line, column } = location ?? {};
    if (typeof file !== "string" || /[\\:\x00-\x1f]/u.test(file) ||
        file.split("/").some((part) => !part || part === "." || part === "..") ||
        !Number.isSafeInteger(line) || line < 1 || !Number.isSafeInteger(column) || column < 1) {
      throw new TypeError("Expected a project-relative source location");
    }
    return { value: row.value, location: { file, line, column } };
  });
  return { status: "complete", rows };
}

export async function collectObservation(plugin, request, host) {
  if (plugin.observe) return validateObservationBatch(await plugin.observe(request, host));
  const session = await plugin.open(request, host);
  try { return validateObservationBatch(await session.observe(request)); }
  finally { await session.close(); }
}

export async function observeValue(source, request) {
  return source.observe(request);
}
