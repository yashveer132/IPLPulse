import { getPrisma } from "../config/index.js";
import {
  buildSearchCondition,
  getAliasNamesForPlayer,
} from "../utils/searchHelpers.js";

export async function getPlayers({
  search,
  role,
  nationality,
  page = 1,
  limit = 20,
}) {
  const prisma = await getPrisma();
  const skip = (page - 1) * limit;

  const where = {};
  if (search) {
    Object.assign(where, buildSearchCondition(search));
  }
  if (role) {
    where.role = role;
  }
  if (nationality) {
    where.nationality = nationality;
  }

  const [players, total] = await Promise.all([
    prisma.player.findMany({
      where,
      skip,
      take: limit,
      orderBy: { name: "asc" },
      include: {
        aliases: {
          select: { alias: true },
        },
        _count: {
          select: { auctionEntries: true, matchStats: true },
        },
      },
    }),
    prisma.player.count({ where }),
  ]);

  return {
    players,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getPlayerById(id) {
  const prisma = await getPrisma();

  const player = await prisma.player.findUnique({
    where: { id },
    include: {
      seasonStats: {
        orderBy: { season: "asc" },
      },
      auctionEntries: {
        orderBy: { season: "asc" },
        include: {
          franchise: {
            select: { name: true, shortName: true, color: true },
          },
        },
      },
    },
  });

  if (!player) return null;

  const aliasNames = getAliasNamesForPlayer(player.name);
  let mergedAuctionEntries = player.auctionEntries;
  let mergedSeasonStats = player.seasonStats;

  if (aliasNames.length > 1) {
    const siblingPlayers = await prisma.player.findMany({
      where: {
        id: { not: id },
        name: { in: aliasNames },
      },
      include: {
        seasonStats: { orderBy: { season: "asc" } },
        auctionEntries: {
          orderBy: { season: "asc" },
          include: {
            franchise: {
              select: { name: true, shortName: true, color: true },
            },
          },
        },
      },
    });

    if (siblingPlayers.length > 0) {
      const seenAuctionIds = new Set(mergedAuctionEntries.map((a) => a.id));
      for (const sib of siblingPlayers) {
        for (const entry of sib.auctionEntries) {
          if (!seenAuctionIds.has(entry.id)) {
            seenAuctionIds.add(entry.id);
            mergedAuctionEntries.push(entry);
          }
        }
        if (mergedSeasonStats.length === 0 && sib.seasonStats.length > 0) {
          mergedSeasonStats = sib.seasonStats;
        }
      }
      mergedAuctionEntries.sort((a, b) => a.season - b.season);
    }
  }

  const career = {
    totalMatches: mergedSeasonStats.reduce((s, st) => s + st.matches, 0),
    totalRuns: mergedSeasonStats.reduce((s, st) => s + st.totalRuns, 0),
    totalWickets: mergedSeasonStats.reduce((s, st) => s + st.totalWickets, 0),
    totalCatches: mergedSeasonStats.reduce((s, st) => s + st.catches, 0),
    totalStumpings: mergedSeasonStats.reduce((s, st) => s + st.stumpings, 0),
    totalPom: mergedSeasonStats.reduce((s, st) => s + st.playerOfMatch, 0),
    totalFifties: mergedSeasonStats.reduce((s, st) => s + st.fifties, 0),
    totalHundreds: mergedSeasonStats.reduce((s, st) => s + st.hundreds, 0),
    totalFours: mergedSeasonStats.reduce((s, st) => s + st.fours, 0),
    totalSixes: mergedSeasonStats.reduce((s, st) => s + st.sixes, 0),
    seasonsPlayed: mergedSeasonStats.length,
    teamsPlayedFor: [...new Set(mergedSeasonStats.map((s) => s.team))],
    highestScore: Math.max(
      ...mergedSeasonStats.map((s) => s.highestScore),
      0,
    ),
    bestBowling:
      mergedSeasonStats
        .map((s) => s.bestBowling)
        .filter(Boolean)
        .sort((a, b) => {
          const [wA] = a.split("/").map(Number);
          const [wB] = b.split("/").map(Number);
          return wB - wA;
        })[0] || null,
  };

  return {
    ...player,
    seasonStats: mergedSeasonStats,
    auctionEntries: mergedAuctionEntries,
    career,
  };
}

export async function getPlayerStats(playerId) {
  const prisma = await getPrisma();
  return prisma.playerSeasonStats.findMany({
    where: { playerId },
    orderBy: { season: "desc" },
  });
}

export async function getPlayerAuctionHistory(playerId) {
  const prisma = await getPrisma();
  return prisma.auctionEntry.findMany({
    where: { playerId },
    orderBy: { season: "asc" },
    include: {
      franchise: {
        select: { name: true, shortName: true, color: true },
      },
    },
  });
}
