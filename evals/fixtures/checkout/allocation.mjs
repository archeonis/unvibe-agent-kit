export function allocate(entries, order) {
  const available = entries.filter((entry) => entry.available);
  return (order === "last" ? available.at(-1) : available[0])?.id;
}

export const allocateWithoutAvailability = (entries) => entries[0]?.id;
