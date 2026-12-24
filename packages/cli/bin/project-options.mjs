export function collect(value, previous = []) {
  return [...previous, value];
}

export function addProjectOptions(command) {
  return command
    .option("--root <dir>", "Project root directory")
    .option("--module-source <module=file>", "Wildcard import source (repeatable)", collect);
}

export function parseModuleSources(mappings = [], message = "Invalid or repeated --module-source") {
  const sources = new Map();
  for (const mapping of mappings) {
    const separator = mapping.indexOf("=");
    const name = mapping.slice(0, separator);
    const file = mapping.slice(separator + 1);
    if (separator <= 0 || !file || sources.has(name)) throw new Error(`${message}: ${mapping}`);
    sources.set(name, file);
  }
  return sources;
}
