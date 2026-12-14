import aliases from "../constants/manual-aliases.json";
const reverseAliases = {};
try {
  const aliasesData = aliases && aliases.default ? aliases.default : aliases;
  if (aliasesData && typeof aliasesData === "object") {
    for (const [fullName, dbName] of Object.entries(aliasesData)) {
      reverseAliases[dbName] = fullName;
    }
  }
} catch (e) {
  console.error("Failed to build reverse aliases mapping:", e);
}

export function getPlayerDisplayName(player) {
  try {
    if (!player) return "";
    const name = typeof player === "string" ? player : player.name;
    if (!name) return "";
    if (reverseAliases && reverseAliases[name]) {
      return reverseAliases[name];
    }
    return name;
  } catch (err) {
    console.error("Error in getPlayerDisplayName:", err);
    return typeof player === "object"
      ? player?.name || ""
      : String(player || "");
  }
}

export function deduplicatePlayers(players) {
  if (!Array.isArray(players)) return [];
  const bestByDisplay = new Map();
  for (const player of players) {
    if (!player) continue;
    const displayName = getPlayerDisplayName(player);
    if (!displayName) continue;
    const existing = bestByDisplay.get(displayName);
    if (!existing) {
      bestByDisplay.set(displayName, player);
      continue;
    }
    const existingMatches = existing._count?.matchStats ?? 0;
    const currentMatches = player._count?.matchStats ?? 0;
    const existingAuctions = existing._count?.auctionEntries ?? 0;
    const currentAuctions = player._count?.auctionEntries ?? 0;
    if (
      currentMatches > existingMatches ||
      (currentMatches === existingMatches && currentAuctions > existingAuctions)
    ) {
      bestByDisplay.set(displayName, player);
    }
  }
  return Array.from(bestByDisplay.values());
}
