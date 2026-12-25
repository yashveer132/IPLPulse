import NodeCache from "node-cache";
import { getPrisma } from "../config/index.js";

const recordCache = new NodeCache({ stdTTL: 900, checkperiod: 120 });

const RECORD_VALUE_SUFFIX = {
  "silent-assassin": "%",
  "one-man-army": "%",
  "boundary-percentage": "%",
  "dot-ball-survivor": "%",
  "career-strike-rate": " SR",
  "fastest-50": " SR",
  "fastest-100": " SR",
  "death-sr": " SR",
  "venue-sr": " SR",
  "career-average": " Avg",
  "career-economy": " Econ",
  "sixes-per-innings": " /inn",
  "six-frequency": " /100b",
};

export async function getDynamicRecord(categoryId, recordId) {
  if (recordCache.has(recordId)) {
    return recordCache.get(recordId);
  }

  const rawResult = await computeDynamicRecord(categoryId, recordId);
  const suffix = RECORD_VALUE_SUFFIX[recordId];
  const result =
    suffix && Array.isArray(rawResult)
      ? rawResult.map((item) => ({
        ...item,
        value:
          typeof item.value === "string" && item.value.endsWith(suffix.trim())
            ? item.value
            : `${item.value}${suffix}`,
      }))
      : rawResult;

  if (Array.isArray(result) && result.length > 0) {
    recordCache.set(recordId, result);
  }
  return result;
}

export async function getSeasonLeaderboards() {
  const prisma = await getPrisma();
  const limit = 10;

  const baseInclude = {
    player: { select: { id: true, name: true, role: true, nationality: true } },
  };

  const [
    mostRuns,
    mostWickets,
    mostSixes,
    highestStrikeRate,
    bestEconomy,
    highestScore,
  ] = await Promise.all([
    prisma.playerSeasonStats.findMany({
      orderBy: { totalRuns: "desc" },
      take: limit,
      include: baseInclude,
    }),
    prisma.playerSeasonStats.findMany({
      orderBy: { totalWickets: "desc" },
      take: limit,
      include: baseInclude,
    }),
    prisma.playerSeasonStats.findMany({
      orderBy: { sixes: "desc" },
      take: limit,
      include: baseInclude,
    }),
    prisma.playerSeasonStats.findMany({
      where: { totalRuns: { gte: 150 } },
      orderBy: { strikeRate: "desc" },
      take: limit,
      include: baseInclude,
    }),
    prisma.playerSeasonStats.findMany({
      where: { totalWickets: { gte: 10 } },
      orderBy: { economyRate: "asc" },
      take: limit,
      include: baseInclude,
    }),
    prisma.playerSeasonStats.findMany({
      orderBy: { highestScore: "desc" },
      take: limit,
      include: baseInclude,
    }),
  ]);

  return {
    mostRuns,
    mostWickets,
    mostSixes,
    highestStrikeRate,
    bestEconomy,
    highestScore,
  };
}

async function computeDynamicRecord(categoryId, recordId) {
  const prisma = await getPrisma();
  const limit = 20;

  switch (recordId) {
    case "career-runs":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { runsScored: true },
          orderBy: { _sum: { runsScored: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "runsScored"));

    case "career-100s": {
      const stats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { runsScored: { gte: 100 } },
        _count: { playerId: true },
      });
      stats.sort((a, b) => b._count.playerId - a._count.playerId);
      return await formatPlayerStats(
        stats.slice(0, limit),
        prisma,
        "_count",
        "playerId",
      );
    }

    case "career-50s": {
      const stats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { runsScored: { gte: 50, lt: 100 } },
        _count: { playerId: true },
      });
      stats.sort((a, b) => b._count.playerId - a._count.playerId);
      return await formatPlayerStats(
        stats.slice(0, limit),
        prisma,
        "_count",
        "playerId",
      );
    }

    case "career-sixes":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { sixes: true },
          orderBy: { _sum: { sixes: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "sixes"));

    case "career-fours":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { fours: true },
          orderBy: { _sum: { fours: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "fours"));

    case "career-strike-rate": {
      const srStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, ballsFaced: true },
        having: { ballsFaced: { _sum: { gte: 500 } } },
      });
      srStats.forEach((s) => {
        s.strikeRate =
          s._sum.ballsFaced > 0
            ? (s._sum.runsScored / s._sum.ballsFaced) * 100
            : 0;
      });
      srStats.sort((a, b) => b.strikeRate - a.strikeRate);
      return await formatPlayerStats(
        srStats.slice(0, limit),
        prisma,
        "",
        "strikeRate",
      );
    }

    case "career-average": {
      const avgStats = await prisma.venueMasteryStat.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, inningsBat: true, notOuts: true },
        having: { inningsBat: { _sum: { gte: 30 } } },
      });
      avgStats.forEach((s) => {
        const dismissals = s._sum.inningsBat - s._sum.notOuts;
        s.average =
          dismissals > 0 ? s._sum.runsScored / dismissals : s._sum.runsScored;
      });
      avgStats.sort((a, b) => b.average - a.average);
      return await formatPlayerStats(
        avgStats.slice(0, limit),
        prisma,
        "",
        "average",
      );
    }

    case "highest-score":
      return await prisma.playerMatchStats
        .findMany({
          orderBy: { runsScored: "desc" },
          take: limit,
          select: {
            playerId: true,
            runsScored: true,
            ballsFaced: true,
            season: true,
            team: true,
          },
        })
        .then((res) =>
          formatRawMatchStats(
            res,
            prisma,
            "runsScored",
            (m) =>
              `${m.runsScored} off ${m.ballsFaced} balls for ${m.team} (${m.season})`,
          ),
        );

    case "most-sixes-innings":
      return await prisma.playerMatchStats
        .findMany({
          orderBy: { sixes: "desc" },
          take: limit,
          select: {
            playerId: true,
            sixes: true,
            runsScored: true,
            ballsFaced: true,
            season: true,
            team: true,
          },
        })
        .then((res) =>
          formatRawMatchStats(
            res,
            prisma,
            "sixes",
            (m) =>
              `${m.sixes} sixes (${m.runsScored} runs) for ${m.team} (${m.season})`,
          ),
        );

    case "most-boundaries-innings": {
      const bMatches = await prisma.playerMatchStats.findMany({
        orderBy: { runsScored: "desc" },
        take: 1000,
        select: {
          playerId: true,
          fours: true,
          sixes: true,
          runsScored: true,
          season: true,
          team: true,
        },
      });
      bMatches.forEach((m) => (m.totalBoundaries = m.fours + m.sixes));
      bMatches.sort((a, b) => b.totalBoundaries - a.totalBoundaries);
      return await formatRawMatchStats(
        bMatches.slice(0, limit),
        prisma,
        "totalBoundaries",
        (m) =>
          `${m.totalBoundaries} boundaries (${m.fours}x4, ${m.sixes}x6) for ${m.team} (${m.season})`,
      );
    }

    case "fastest-50": {
      const f50 = await prisma.playerMatchStats.findMany({
        where: { runsScored: { gte: 50, lt: 100 } },
        select: {
          playerId: true,
          runsScored: true,
          ballsFaced: true,
          season: true,
          team: true,
        },
      });
      f50.forEach((m) => {
        m.sr = m.ballsFaced > 0 ? (m.runsScored / m.ballsFaced) * 100 : 0;
      });
      f50.sort((a, b) => b.sr - a.sr);
      return await formatRawMatchStats(
        f50.slice(0, limit),
        prisma,
        "sr",
        (m) =>
          `${m.runsScored} off ${m.ballsFaced} for ${m.team} (${m.season})`,
      );
    }

    case "fastest-100": {
      const f100 = await prisma.playerMatchStats.findMany({
        where: { runsScored: { gte: 100 } },
        select: {
          playerId: true,
          runsScored: true,
          ballsFaced: true,
          season: true,
          team: true,
        },
      });
      f100.forEach((m) => {
        m.sr = m.ballsFaced > 0 ? (m.runsScored / m.ballsFaced) * 100 : 0;
      });
      f100.sort((a, b) => b.sr - a.sr);
      return await formatRawMatchStats(
        f100.slice(0, limit),
        prisma,
        "sr",
        (m) =>
          `${m.runsScored} off ${m.ballsFaced} for ${m.team} (${m.season})`,
      );
    }

    case "boundary-runs": {
      const bStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { fours: true, sixes: true },
        having: { runsScored: { _sum: { gte: 500 } } },
      });
      bStats.forEach((s) => {
        s.totalBoundaryRuns = s._sum.fours * 4 + s._sum.sixes * 6;
      });
      bStats.sort((a, b) => b.totalBoundaryRuns - a.totalBoundaryRuns);
      return await formatPlayerStats(
        bStats.slice(0, limit),
        prisma,
        "",
        "totalBoundaryRuns",
      );
    }

    case "seasons-500": {
      const s500 = await prisma.playerSeasonStats.groupBy({
        by: ["playerId"],
        where: { totalRuns: { gte: 500 } },
        _count: { playerId: true },
      });
      s500.sort((a, b) => b._count.playerId - a._count.playerId);
      return await formatPlayerStats(
        s500.slice(0, limit),
        prisma,
        "_count",
        "playerId",
      );
    }

    case "orange-caps": {
      const allSeasons = await prisma.playerSeasonStats.findMany({
        select: { playerId: true, season: true, totalRuns: true },
      });
      const seasonMax = {};
      allSeasons.forEach((s) => {
        if (
          !seasonMax[s.season] ||
          s.totalRuns > seasonMax[s.season].totalRuns
        ) {
          seasonMax[s.season] = s;
        }
      });
      const caps = {};
      Object.values(seasonMax).forEach((s) => {
        caps[s.playerId] = (caps[s.playerId] || 0) + 1;
      });
      const capsArr = Object.entries(caps)
        .map(([playerId, count]) => ({ playerId, count }))
        .sort((a, b) => b.count - a.count);
      return await formatRawMatchStats(
        capsArr.slice(0, limit),
        prisma,
        "count",
        () => "Orange Caps Won",
      );
    }

    case "consecutive-50s":
    case "consecutive-30s": {
      const threshold = recordId === "consecutive-50s" ? 50 : 30;
      const allStats = await prisma.playerMatchStats.findMany({
        select: {
          playerId: true,
          runsScored: true,
          match: { select: { date: true } },
        },
      });

      const playerLogs = {};
      allStats.forEach((s) => {
        if (!playerLogs[s.playerId]) playerLogs[s.playerId] = [];
        playerLogs[s.playerId].push({
          runs: s.runsScored,
          date: new Date(s.match.date).getTime(),
        });
      });

      const streaks = [];
      for (const [playerId, logs] of Object.entries(playerLogs)) {
        logs.sort((a, b) => a.date - b.date);
        let maxStreak = 0;
        let currentStreak = 0;
        logs.forEach((log) => {
          if (log.runs >= threshold) {
            currentStreak++;
            if (currentStreak > maxStreak) maxStreak = currentStreak;
          } else {
            currentStreak = 0;
          }
        });
        if (maxStreak > 0) streaks.push({ playerId, maxStreak });
      }

      streaks.sort((a, b) => b.maxStreak - a.maxStreak);
      return await formatRawMatchStats(
        streaks.slice(0, limit),
        prisma,
        "maxStreak",
        (s) => `Matches in a row with ${threshold}+ runs`,
      );
    }

    case "sixes-per-innings": {
      const sStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { sixes: true },
        _count: { playerId: true },
        having: { playerId: { _count: { gte: 30 } } },
      });
      sStats.forEach((s) => {
        s.sixPerInns =
          s._count.playerId > 0 ? s._sum.sixes / s._count.playerId : 0;
      });
      sStats.sort((a, b) => b.sixPerInns - a.sixPerInns);
      return await formatPlayerStats(
        sStats.slice(0, limit),
        prisma,
        "",
        "sixPerInns",
      );
    }

    case "six-frequency": {
      const freqStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { sixes: true, ballsFaced: true },
        having: { ballsFaced: { _sum: { gte: 300 } } },
      });
      freqStats.forEach((s) => {
        s.sixFreq =
          s._sum.ballsFaced > 0 ? (s._sum.sixes / s._sum.ballsFaced) * 100 : 0;
      });
      freqStats.sort((a, b) => b.sixFreq - a.sixFreq);
      return await formatPlayerStats(
        freqStats.slice(0, limit),
        prisma,
        "",
        "sixFreq",
      );
    }

    case "boundary-percentage": {
      const boundaryStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, fours: true, sixes: true },
        having: { runsScored: { _sum: { gte: 1000 } } },
      });
      boundaryStats.forEach((s) => {
        const boundaryRuns = s._sum.fours * 4 + s._sum.sixes * 6;
        s.boundaryPercentage =
          s._sum.runsScored > 0 ? (boundaryRuns / s._sum.runsScored) * 100 : 0;
      });
      boundaryStats.sort((a, b) => b.boundaryPercentage - a.boundaryPercentage);
      return await formatPlayerStats(
        boundaryStats.slice(0, limit),
        prisma,
        "",
        "boundaryPercentage",
      );
    }

    case "death-runs":
      return await prisma.playerCrazyStats
        .findMany({
          orderBy: { deathOversRunsScored: "desc" },
          take: limit,
          select: { playerId: true, deathOversRunsScored: true },
        })
        .then((res) =>
          formatRawMatchStats(
            res,
            prisma,
            "deathOversRunsScored",
            () => "Total Runs in Overs 16-20",
          ),
        );

    case "death-sr": {
      const dSrStats = await prisma.playerCrazyStats.findMany({
        where: { deathOversBallsFaced: { gte: 100 } },
        select: {
          playerId: true,
          deathOversRunsScored: true,
          deathOversBallsFaced: true,
        },
      });
      dSrStats.forEach((s) => {
        s.deathSR = (s.deathOversRunsScored / s.deathOversBallsFaced) * 100;
      });
      dSrStats.sort((a, b) => b.deathSR - a.deathSR);
      return await formatRawMatchStats(
        dSrStats.slice(0, limit),
        prisma,
        "deathSR",
        (s) =>
          `${s.deathOversRunsScored} runs off ${s.deathOversBallsFaced} balls`,
      );
    }

    case "finisher-chases": {
      const allMatches = await prisma.playerMatchStats.findMany({
        select: {
          playerId: true,
          isOut: true,
          team: true,
          match: { select: { winner: true, team2: true } },
        },
      });

      const chases = {};
      allMatches.forEach((m) => {
        if (!m.isOut && m.team === m.match.winner && m.team === m.match.team2) {
          chases[m.playerId] = (chases[m.playerId] || 0) + 1;
        }
      });

      const chasesArr = Object.entries(chases)
        .map(([playerId, count]) => ({ playerId, count }))
        .sort((a, b) => b.count - a.count);
      return await formatRawMatchStats(
        chasesArr.slice(0, limit),
        prisma,
        "count",
        () => "Successful chases (Not Out)",
      );
    }

    case "career-wickets":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { wickets: true },
          orderBy: { _sum: { wickets: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "wickets"));

    case "best-figures":
      return await prisma.playerMatchStats
        .findMany({
          orderBy: [{ wickets: "desc" }, { runsConceded: "asc" }],
          take: limit,
          select: {
            playerId: true,
            wickets: true,
            runsConceded: true,
            oversBowled: true,
            season: true,
            team: true,
          },
        })
        .then((res) =>
          formatRawMatchStats(
            res,
            prisma,
            "wickets",
            (m) =>
              `${m.wickets}/${m.runsConceded} in ${m.oversBowled} overs for ${m.team} (${m.season})`,
          ),
        );

    case "career-dot-balls":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { dotBalls: true },
          orderBy: { _sum: { dotBalls: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "dotBalls"));

    case "career-economy": {
      const econStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsConceded: true, oversBowled: true, wickets: true },
        having: { oversBowled: { _sum: { gte: 100 } } },
      });
      econStats.forEach((s) => {
        s.economy =
          s._sum.oversBowled > 0
            ? s._sum.runsConceded / s._sum.oversBowled
            : 99;
      });
      econStats.sort((a, b) => a.economy - b.economy);
      return await formatRawMatchStats(
        econStats.slice(0, limit),
        prisma,
        "economy",
        (s) =>
          `${Math.round(s._sum.oversBowled)} overs, ${s._sum.wickets} wkts`,
      );
    }

    case "career-5w": {
      const w5Stats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { wickets: { gte: 5 } },
        _count: { playerId: true },
      });
      w5Stats.sort((a, b) => b._count.playerId - a._count.playerId);
      return await formatPlayerStats(
        w5Stats.slice(0, limit),
        prisma,
        "_count",
        "playerId",
      );
    }

    case "powerplay-wickets":
      return await prisma.playerCrazyStats
        .findMany({
          orderBy: { powerplayWickets: "desc" },
          take: limit,
          select: { playerId: true, powerplayWickets: true },
        })
        .then((res) =>
          formatRawMatchStats(
            res,
            prisma,
            "powerplayWickets",
            () => "Wickets in Overs 1-6",
          ),
        );

    case "career-catches":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { catches: true },
          orderBy: { _sum: { catches: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "catches"));

    case "career-stumpings":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { stumpings: true },
          orderBy: { _sum: { stumpings: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "stumpings"));

    case "career-runouts":
      return await prisma.playerMatchStats
        .groupBy({
          by: ["playerId"],
          _sum: { runOuts: true },
          orderBy: { _sum: { runOuts: "desc" } },
          take: limit,
        })
        .then((res) => formatPlayerStats(res, prisma, "_sum", "runOuts"));

    case "venue-runs":
      return await prisma.venueMasteryStat
        .findMany({
          orderBy: { runsScored: "desc" },
          take: limit,
          select: { playerId: true, runsScored: true, venue: true },
        })
        .then((res) =>
          formatRawMatchStats(res, prisma, "runsScored", (m) => m.venue),
        );

    case "venue-wickets":
      return await prisma.venueMasteryStat
        .findMany({
          orderBy: { wickets: "desc" },
          take: limit,
          select: { playerId: true, wickets: true, venue: true },
        })
        .then((res) =>
          formatRawMatchStats(res, prisma, "wickets", (m) => m.venue),
        );

    case "venue-sixes":
      return await prisma.venueMasteryStat
        .findMany({
          orderBy: { sixes: "desc" },
          take: limit,
          select: { playerId: true, sixes: true, venue: true },
        })
        .then((res) =>
          formatRawMatchStats(res, prisma, "sixes", (m) => m.venue),
        );

    case "venue-sr": {
      const vSrStats = await prisma.venueMasteryStat.findMany({
        where: { ballsFaced: { gte: 200 } },
        select: {
          playerId: true,
          runsScored: true,
          ballsFaced: true,
          venue: true,
        },
      });
      vSrStats.forEach((s) => {
        s.sr = (s.runsScored / s.ballsFaced) * 100;
      });
      vSrStats.sort((a, b) => b.sr - a.sr);
      return await formatRawMatchStats(
        vSrStats.slice(0, limit),
        prisma,
        "sr",
        (s) => `${s.venue} (${s.runsScored} off ${s.ballsFaced})`,
      );
    }

    case "silent-assassin": {
      const silentStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, fours: true, sixes: true },
        having: { runsScored: { _sum: { gte: 1000 } } },
      });
      silentStats.forEach((s) => {
        const boundaryRuns = s._sum.fours * 4 + s._sum.sixes * 6;
        const nonBoundaryRuns = s._sum.runsScored - boundaryRuns;
        s.nonBoundaryPercentage =
          s._sum.runsScored > 0
            ? (nonBoundaryRuns / s._sum.runsScored) * 100
            : 0;
      });
      silentStats.sort(
        (a, b) => b.nonBoundaryPercentage - a.nonBoundaryPercentage,
      );
      return await formatPlayerStats(
        silentStats.slice(0, limit),
        prisma,
        "",
        "nonBoundaryPercentage",
      );
    }

    case "one-man-army": {
      const allSeasons = await prisma.playerSeasonStats.findMany({
        select: { playerId: true, totalRuns: true, season: true, team: true },
      });

      const teamSeasonTotals = {};
      allSeasons.forEach((s) => {
        const key = `${s.season}_${s.team}`;
        teamSeasonTotals[key] = (teamSeasonTotals[key] || 0) + s.totalRuns;
      });

      const oneManStats = allSeasons
        .map((s) => {
          const key = `${s.season}_${s.team}`;
          const teamTotal = teamSeasonTotals[key];
          const percentage =
            teamTotal > 0 ? (s.totalRuns / teamTotal) * 100 : 0;
          return {
            playerId: s.playerId,
            percentage,
            runs: s.totalRuns,
            season: s.season,
            team: s.team,
            teamTotal,
          };
        })
        .filter((s) => s.runs >= 300);

      oneManStats.sort((a, b) => b.percentage - a.percentage);
      return await formatRawMatchStats(
        oneManStats.slice(0, limit),
        prisma,
        "percentage",
        (m) =>
          `${m.percentage.toFixed(1)}% of ${m.team}'s runs in ${m.season} (${m.runs}/${m.teamTotal})`,
      );
    }

    case "nervous-90s": {
      const n90s = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { runsScored: { gte: 90, lte: 99 }, isOut: true },
        _count: { playerId: true },
      });
      n90s.sort((a, b) => b._count.playerId - a._count.playerId);
      return await formatPlayerStats(
        n90s.slice(0, limit),
        prisma,
        "_count",
        "playerId",
      );
    }

    case "dot-ball-survivor": {
      const dotStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, ballsFaced: true, dotBalls: true },
        having: { runsScored: { _sum: { gte: 500 } } },
      });
      dotStats.forEach((s) => {
        s.dotPercentage =
          s._sum.ballsFaced > 0
            ? (s._sum.dotBalls / s._sum.ballsFaced) * 100
            : 0;
      });
      dotStats.sort((a, b) => b.dotPercentage - a.dotPercentage);
      return await formatPlayerStats(
        dotStats.slice(0, limit),
        prisma,
        "",
        "dotPercentage",
      );
    }

    case "runs-without-cap": {
      const allSeasons = await prisma.playerSeasonStats.findMany({
        select: { playerId: true, season: true, totalRuns: true },
      });
      const seasonMax = {};
      allSeasons.forEach((s) => {
        if (
          !seasonMax[s.season] ||
          s.totalRuns > seasonMax[s.season].totalRuns
        ) {
          seasonMax[s.season] = s;
        }
      });
      const capWinners = new Set(
        Object.values(seasonMax).map((s) => s.playerId),
      );
      const runs = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true },
      });
      const filtered = runs
        .filter((r) => !capWinners.has(r.playerId))
        .sort((a, b) => b._sum.runsScored - a._sum.runsScored);
      return await formatPlayerStats(
        filtered.slice(0, limit),
        prisma,
        "_sum",
        "runsScored",
      );
    }

    case "superstar-ducks": {
      const totalRuns = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true },
        having: { runsScored: { _sum: { gte: 2000 } } },
      });
      const superstars = new Set(totalRuns.map((r) => r.playerId));
      const ducks = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { runsScored: 0, isOut: true },
        _count: { playerId: true },
      });
      const filtered = ducks
        .filter((d) => superstars.has(d.playerId))
        .sort((a, b) => b._count.playerId - a._count.playerId);
      return await formatPlayerStats(
        filtered.slice(0, limit),
        prisma,
        "_count",
        "playerId",
      );
    }

    case "losing-runs": {
      const matches = await prisma.playerMatchStats.findMany({
        select: {
          playerId: true,
          team: true,
          runsScored: true,
          match: { select: { winner: true } },
        },
      });
      const losingRuns = {};
      matches.forEach((m) => {
        if (m.match.winner && m.team !== m.match.winner) {
          losingRuns[m.playerId] = (losingRuns[m.playerId] || 0) + m.runsScored;
        }
      });
      const arr = Object.entries(losingRuns)
        .map(([playerId, runs]) => ({ playerId, runs }))
        .sort((a, b) => b.runs - a.runs);
      return await formatRawMatchStats(
        arr.slice(0, limit),
        prisma,
        "runs",
        () => "Career Runs in Losses",
      );
    }

    case "losing-wickets": {
      const matches = await prisma.playerMatchStats.findMany({
        select: {
          playerId: true,
          team: true,
          wickets: true,
          match: { select: { winner: true } },
        },
      });
      const losingWkts = {};
      matches.forEach((m) => {
        if (m.match.winner && m.team !== m.match.winner) {
          losingWkts[m.playerId] = (losingWkts[m.playerId] || 0) + m.wickets;
        }
      });
      const arr = Object.entries(losingWkts)
        .map(([playerId, w]) => ({ playerId, w }))
        .sort((a, b) => b.w - a.w);
      return await formatRawMatchStats(
        arr.slice(0, limit),
        prisma,
        "w",
        () => "Career Wickets in Losses",
      );
    }

    case "runs-before-100": {
      const allStats = await prisma.playerMatchStats.findMany({
        select: {
          playerId: true,
          runsScored: true,
          match: { select: { date: true } },
        },
      });
      const logs = {};
      allStats.forEach((s) => {
        if (!logs[s.playerId]) logs[s.playerId] = [];
        logs[s.playerId].push({
          runs: s.runsScored,
          date: new Date(s.match.date).getTime(),
        });
      });
      const runsBefore100 = [];
      for (const [playerId, playerLogs] of Object.entries(logs)) {
        playerLogs.sort((a, b) => a.date - b.date);
        let totalRuns = 0;
        let hit100 = false;
        for (const log of playerLogs) {
          if (log.runs >= 100) {
            hit100 = true;
            break;
          }
          totalRuns += log.runs;
        }
        if (hit100 && totalRuns > 0) {
          runsBefore100.push({ playerId, totalRuns });
        }
      }
      runsBefore100.sort((a, b) => b.totalRuns - a.totalRuns);
      return await formatRawMatchStats(
        runsBefore100.slice(0, limit),
        prisma,
        "totalRuns",
        () => "Runs scored before first century",
      );
    }

    case "season-runs":
      return await prisma.playerSeasonStats
        .findMany({
          orderBy: { totalRuns: "desc" },
          take: limit,
          include: { player: { select: { id: true, name: true } } },
        })
        .then((res) =>
          res.map((r) => ({
            player: r.player,
            value: r.totalRuns,
            context: `Season: ${r.season}`,
          })),
        );
    case "season-wickets":
      return await prisma.playerSeasonStats
        .findMany({
          orderBy: { totalWickets: "desc" },
          take: limit,
          include: { player: { select: { id: true, name: true } } },
        })
        .then((res) =>
          res.map((r) => ({
            player: r.player,
            value: r.totalWickets,
            context: `Season: ${r.season}`,
          })),
        );

    case "most-pom": {
      const pomGroups = await prisma.match.groupBy({
        by: ["playerOfMatch"],
        where: { playerOfMatch: { not: null } },
        _count: { playerOfMatch: true },
        orderBy: { _count: { playerOfMatch: "desc" } },
        take: limit + 10,
      });
      const names = pomGroups.map((g) => g.playerOfMatch).filter(Boolean);
      const players = await prisma.player.findMany({
        where: { name: { in: names } },
        select: { id: true, name: true, role: true, nationality: true },
      });
      const playerByName = new Map(players.map((p) => [p.name, p]));
      return pomGroups
        .slice(0, limit)
        .map((g) => ({
          player: playerByName.get(g.playerOfMatch) || {
            id: "",
            name: g.playerOfMatch,
          },
          value: g._count.playerOfMatch,
          context: "Player of the Match awards",
        }));
    }

    case "all-rounder-doubles": {
      const doubles = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { runsScored: { gte: 30 }, wickets: { gte: 2 } },
        _count: { playerId: true },
        orderBy: { _count: { playerId: "desc" } },
        take: limit,
      });
      return await formatPlayerStats(doubles, prisma, "_count", "playerId");
    }

    case "h2h-bunnies": {
      const h2h = await prisma.headToHeadStat.findMany({
        where: { dismissals: { gt: 0 } },
        orderBy: [{ dismissals: "desc" }, { ballsFaced: "asc" }],
        take: limit,
        include: {
          bowler: { select: { id: true, name: true, role: true } },
          batter: { select: { id: true, name: true } },
        },
      });
      return h2h.map((row) => ({
        player: row.bowler,
        opponent: row.batter,
        value: `${row.dismissals}x`,
        context: `vs ${row.batter?.name || "Unknown"} (${row.ballsFaced} balls, ${row.runsScored} runs)`,
      }));
    }

    case "unluckiest-runouts": {
      const runouts = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { dismissalKind: "run out" },
        _count: { playerId: true },
        orderBy: { _count: { playerId: "desc" } },
        take: limit,
      });
      return await formatPlayerStats(runouts, prisma, "_count", "playerId");
    }

    case "playoff-runs": {
      const playoffStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { match: { matchNumber: null, winner: { not: null } } },
        _sum: { runsScored: true },
        orderBy: { _sum: { runsScored: "desc" } },
        take: limit,
      });
      return await formatPlayerStats(playoffStats, prisma, "_sum", "runsScored");
    }

    case "playoff-wickets": {
      const playoffStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { match: { matchNumber: null, winner: { not: null } } },
        _sum: { wickets: true },
        orderBy: { _sum: { wickets: "desc" } },
        take: limit,
      });
      return await formatPlayerStats(playoffStats, prisma, "_sum", "wickets");
    }

    case "all-or-nothing-batters": {
      const batStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, ballsFaced: true, fours: true, sixes: true },
        having: { runsScored: { _sum: { gte: 1000 } } },
      });
      const ranked = batStats
        .map((s) => {
          const runs = s._sum.runsScored || 0;
          const balls = s._sum.ballsFaced || 0;
          const fours = s._sum.fours || 0;
          const sixes = s._sum.sixes || 0;
          const boundaryRuns = fours * 4 + sixes * 6;
          const boundaryPct = runs > 0 ? (boundaryRuns / runs) * 100 : 0;
          const nonBoundaryBalls = Math.max(1, balls - fours - sixes);
          const nonBoundaryRuns = Math.max(0, runs - boundaryRuns);
          const nonBoundaryRpb = nonBoundaryRuns / nonBoundaryBalls;
          const polarityIndex = boundaryPct * (1 - Math.min(0.95, nonBoundaryRpb));
          return {
            playerId: s.playerId,
            polarityIndex,
            boundaryPct,
            nonBoundaryRpb,
            fours,
            sixes,
            runs,
          };
        })
        .sort((a, b) => b.polarityIndex - a.polarityIndex)
        .slice(0, limit);

      return await formatRawMatchStats(
        ranked,
        prisma,
        "polarityIndex",
        (m) =>
          `${m.boundaryPct.toFixed(1)}% boundary runs (${m.fours}×4, ${m.sixes}×6) • ${m.nonBoundaryRpb.toFixed(2)} RPB on non-boundaries`,
      );
    }

    case "zero-to-six-bowlers": {
      const bowlStats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { oversBowled: true, runsConceded: true, dotBalls: true, wickets: true },
        _count: { matchId: true },
        having: { oversBowled: { _sum: { gte: 100 } } },
      });
      const ranked = bowlStats
        .map((s) => {
          const overs = s._sum.oversBowled || 0;
          const wholeOvers = Math.floor(overs);
          const remBalls = Math.round((overs - wholeOvers) * 10);
          const ballsBowled = wholeOvers * 6 + remBalls;
          const dots = s._sum.dotBalls || 0;
          const runs = s._sum.runsConceded || 0;
          const dotPct = ballsBowled > 0 ? (dots / ballsBowled) * 100 : 0;
          const scoringBalls = Math.max(1, ballsBowled - dots);
          const damagePerScoringBall = runs / scoringBalls;
          const volatilityIndex = (dotPct / 100) * damagePerScoringBall * 10;
          return {
            playerId: s.playerId,
            volatilityIndex,
            dotPct,
            dots,
            damagePerScoringBall,
            wickets: s._sum.wickets || 0,
          };
        })
        .sort((a, b) => b.volatilityIndex - a.volatilityIndex)
        .slice(0, limit);

      return await formatRawMatchStats(
        ranked,
        prisma,
        "volatilityIndex",
        (m) =>
          `${m.dotPct.toFixed(1)}% dots (${m.dots} dots) • ${m.damagePerScoringBall.toFixed(2)} runs/scoring ball • ${m.wickets} wkts`,
      );
    }

    case "unsung-mvp": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          COUNT(*)::int AS "winsWithoutPom",
          COALESCE(SUM(pms."runsScored"), 0)::int AS "runs",
          COALESCE(SUM(pms."wickets"), 0)::int AS "wickets",
          COALESCE(SUM(pms."catches" + pms."stumpings" + pms."runOuts"), 0)::int AS "fielding",
          SUM(
            pms."runsScored"
            + pms."wickets" * 20
            + pms."catches" * 10
            + (pms."stumpings" + pms."runOuts") * 12
            + pms."dotBalls" * 0.5
          )::float AS "impact"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
        WHERE m."winner" IS NOT NULL
          AND pms."team" = m."winner"
          AND (m."playerOfMatch" IS NULL OR m."playerOfMatch" <> p."name")
        GROUP BY pms."playerId"
        ORDER BY "impact" DESC
        LIMIT ${limit}
      `;

      return await formatRawMatchStats(
        rows,
        prisma,
        "impact",
        (m) =>
          `${m.winsWithoutPom} wins w/o POM • ${m.runs} runs, ${m.wickets} wkts, ${m.fielding} dismissals`,
      );
    }

    case "century-curse": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          COUNT(*)::int AS "count",
          MAX(pms."runsScored")::int AS "highest"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        WHERE pms."runsScored" >= 100
          AND m."winner" IS NOT NULL
          AND pms."team" <> m."winner"
        GROUP BY pms."playerId"
        ORDER BY "count" DESC, "highest" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "count",
        (m) => `${m.count} centuries in losses (Highest: ${m.highest})`,
      );
    }

    case "unlucky-49": {
      const rows = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        where: { runsScored: 49, isOut: true },
        _count: { playerId: true },
        orderBy: { _count: { playerId: "desc" } },
        take: limit,
      });
      return await formatPlayerStats(rows, prisma, "_count", "playerId");
    }

    case "last-man-standing": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          COUNT(*)::int AS "count",
          COALESCE(SUM(pms."runsScored"), 0)::int AS "runs"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        WHERE pms."isOut" = false
          AND pms."ballsFaced" > 0
          AND m."winner" IS NOT NULL
          AND pms."team" <> m."winner"
        GROUP BY pms."playerId"
        ORDER BY "count" DESC, "runs" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "count",
        (m) => `${m.count} unbeaten knocks in losses (${m.runs} runs)`,
      );
    }

    case "silent-performer": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          COUNT(*)::int AS "count",
          COALESCE(SUM(pms."runsScored"), 0)::int AS "runs"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
        WHERE pms."runsScored" >= 50
          AND (m."playerOfMatch" IS NULL OR m."playerOfMatch" <> p."name")
        GROUP BY pms."playerId"
        ORDER BY "count" DESC, "runs" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "count",
        (m) => `${m.count} fifty-plus scores without POTM (${m.runs} runs)`,
      );
    }

    case "duck-recovery": {
      const rows = await prisma.$queryRaw`
        WITH seq AS (
          SELECT
            pms."playerId",
            pms."runsScored",
            pms."ballsFaced",
            pms."isOut",
            LAG(pms."runsScored") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevRuns",
            LAG(pms."isOut") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevOut",
            LAG(pms."ballsFaced") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevBalls"
          FROM "PlayerMatchStats" pms
          INNER JOIN "Match" m ON m."id" = pms."matchId"
        )
        SELECT
          "playerId",
          COUNT(*)::int AS "ducks",
          ROUND(AVG("runsScored")::numeric, 2)::float AS "avgAfterDuck",
          MAX("runsScored")::int AS "bestKnock"
        FROM seq
        WHERE "prevRuns" = 0
          AND "prevOut" = true
          AND "prevBalls" > 0
          AND "ballsFaced" > 0
        GROUP BY "playerId"
        HAVING COUNT(*) >= 5
        ORDER BY "avgAfterDuck" DESC, "bestKnock" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "avgAfterDuck",
        (m) => `Avg ${m.avgAfterDuck} across ${m.ducks} post-duck innings (Best: ${m.bestKnock})`,
      );
    }

    case "running-machine": {
      const stats = await prisma.playerMatchStats.groupBy({
        by: ["playerId"],
        _sum: { runsScored: true, fours: true, sixes: true },
        having: { runsScored: { _sum: { gte: 500 } } },
      });
      const ranked = stats
        .map((s) => {
          const runs = s._sum.runsScored || 0;
          const boundaryRuns = (s._sum.fours || 0) * 4 + (s._sum.sixes || 0) * 6;
          const nonBoundaryRuns = Math.max(0, runs - boundaryRuns);
          const pct = runs > 0 ? (nonBoundaryRuns / runs) * 100 : 0;
          return { playerId: s.playerId, nonBoundaryRuns, runs, pct };
        })
        .sort((a, b) => b.nonBoundaryRuns - a.nonBoundaryRuns)
        .slice(0, limit);

      return await formatRawMatchStats(
        ranked,
        prisma,
        "nonBoundaryRuns",
        (m) => `${m.nonBoundaryRuns} running runs out of ${m.runs} (${m.pct.toFixed(1)}%)`,
      );
    }

    case "foreign-hunter": {
      const rows = await prisma.$queryRaw`
        SELECT
          h."bowlerId" AS "playerId",
          SUM(h."dismissals")::int AS "dismissals",
          COUNT(DISTINCT h."batterId")::int AS "uniqueBatters"
        FROM "HeadToHeadStat" h
        INNER JOIN "Player" batter ON batter."id" = h."batterId"
        WHERE batter."nationality" = 'Overseas'
          AND h."dismissals" > 0
        GROUP BY h."bowlerId"
        ORDER BY "dismissals" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "dismissals",
        (m) => `${m.dismissals} overseas wickets (${m.uniqueBatters} different batters)`,
      );
    }

    case "expensive-match-winner": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          pms."runsConceded"::int AS "runsConceded",
          pms."wickets"::int AS "wickets",
          pms."oversBowled"::float AS "oversBowled",
          pms."season"::int AS "season",
          CASE WHEN pms."team" = m."team1" THEN m."team2" ELSE m."team1" END AS "opponent"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        WHERE pms."oversBowled" >= 3
          AND m."winner" IS NOT NULL
          AND pms."team" = m."winner"
        ORDER BY pms."runsConceded" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "runsConceded",
        (m) => `${m.wickets}/${m.runsConceded} in ${m.oversBowled} ov vs ${m.opponent} (${m.season})`,
      );
    }

    case "wicketless-economy": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          pms."runsConceded"::int AS "runsConceded",
          pms."oversBowled"::float AS "oversBowled",
          ROUND((pms."runsConceded" / pms."oversBowled")::numeric, 2)::float AS "econ",
          pms."season"::int AS "season",
          CASE WHEN pms."team" = m."team1" THEN m."team2" ELSE m."team1" END AS "opponent"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        WHERE pms."oversBowled" >= 4
          AND pms."wickets" = 0
        ORDER BY "econ" ASC, pms."runsConceded" ASC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "econ",
        (m) => `0/${m.runsConceded} in ${m.oversBowled} ov vs ${m.opponent} (${m.season})`,
      );
    }

    case "wicketless-curse": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          COUNT(*)::int AS "spells",
          COALESCE(SUM(pms."runsConceded"), 0)::int AS "runsConceded"
        FROM "PlayerMatchStats" pms
        WHERE pms."oversBowled" >= 4
          AND pms."wickets" = 0
        GROUP BY pms."playerId"
        ORDER BY "spells" DESC, "runsConceded" ASC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "spells",
        (m) => `${m.spells} full 4-over spells without a wicket (${m.runsConceded} runs conceded)`,
      );
    }

    case "one-man-army-match": {
      const rows = await prisma.$queryRaw`
        WITH team_totals AS (
          SELECT
            pms."matchId",
            pms."team",
            SUM(pms."runsScored")::int AS "batRuns"
          FROM "PlayerMatchStats" pms
          GROUP BY pms."matchId", pms."team"
        )
        SELECT
          pms."playerId",
          pms."runsScored"::int AS "runs",
          pms."ballsFaced"::int AS "balls",
          tt."batRuns"::int AS "teamTotal",
          pms."season"::int AS "season",
          pms."team",
          ROUND((pms."runsScored"::numeric / NULLIF(tt."batRuns", 0)) * 100, 2)::float AS "pct"
        FROM "PlayerMatchStats" pms
        INNER JOIN team_totals tt ON tt."matchId" = pms."matchId" AND tt."team" = pms."team"
        WHERE pms."runsScored" >= 50
          AND tt."batRuns" >= 60
        ORDER BY "pct" DESC, "runs" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "pct",
        (m) => `${m.pct}% of ${m.team}'s runs (${m.runs}/${m.teamTotal} in ${m.season})`,
      );
    }

    case "narrowest-defences": {
      const rows = await prisma.$queryRaw`
        WITH ranked_bowlers AS (
          SELECT
            m."id" AS "matchId",
            m."season"::int AS "season",
            m."winner",
            CASE WHEN m."winner" = m."team1" THEN m."team2" ELSE m."team1" END AS "opponent",
            m."winMargin"::int AS "margin",
            m."date",
            pms."playerId",
            pms."wickets"::int AS "wickets",
            pms."runsConceded"::int AS "runsConceded",
            ROW_NUMBER() OVER (
              PARTITION BY m."id"
              ORDER BY pms."wickets" DESC, pms."runsConceded" ASC
            ) AS "rn"
          FROM "Match" m
          INNER JOIN "PlayerMatchStats" pms
            ON pms."matchId" = m."id" AND pms."team" = m."winner"
          WHERE m."winType" = 'runs'
            AND m."winMargin" IS NOT NULL
            AND m."winMargin" <= 5
            AND pms."oversBowled" > 0
        )
        SELECT
          "playerId",
          "season",
          "winner",
          "opponent",
          "margin",
          "wickets",
          "runsConceded",
          CONCAT("margin", ' run', CASE WHEN "margin" = 1 THEN '' ELSE 's' END) AS "marginLabel"
        FROM ranked_bowlers
        WHERE "rn" = 1
        ORDER BY "margin" ASC, "date" DESC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "marginLabel",
        (m) => `${m.winner} defended vs ${m.opponent} (${m.season}) • ${m.wickets}/${m.runsConceded}`,
      );
    }

    case "unexpected-heroes": {
      const rows = await prisma.$queryRaw`
        SELECT
          pms."playerId",
          pms."runsScored"::int AS "runs",
          pms."ballsFaced"::int AS "balls",
          pms."season"::int AS "season",
          pms."team",
          CASE WHEN pms."team" = m."team1" THEN m."team2" ELSE m."team1" END AS "opponent"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Player" p ON p."id" = pms."playerId"
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        WHERE LOWER(p."role") = 'bowler'
          AND m."winner" IS NOT NULL
          AND pms."team" = m."winner"
          AND pms."runsScored" >= 20
        ORDER BY pms."runsScored" DESC, pms."ballsFaced" ASC
        LIMIT ${limit}
      `;
      return await formatRawMatchStats(
        rows,
        prisma,
        "runs",
        (m) => `${m.runs} (${m.balls}b) for ${m.team} vs ${m.opponent} (${m.season})`,
      );
    }

    default:
      return [];
  }
}

async function formatPlayerStats(groupedData, prisma, valuePath, valueKey) {
  if (!groupedData || groupedData.length === 0) return [];
  const players = await prisma.player.findMany({
    where: { id: { in: groupedData.map((d) => d.playerId) } },
    select: { id: true, name: true, role: true, nationality: true },
  });
  return groupedData.map((d) => {
    const player = players.find((p) => p.id === d.playerId);
    const val =
      valuePath === "_sum" && d._sum
        ? d._sum[valueKey]
        : valuePath === "_count" && d._count
          ? d._count[valueKey]
          : d[valueKey];
    return {
      player,
      value:
        typeof val === "number" && !Number.isInteger(val)
          ? parseFloat(val.toFixed(2))
          : val,
      raw: d,
    };
  });
}

async function formatRawMatchStats(rawData, prisma, valueKey, contextFn) {
  if (!rawData || rawData.length === 0) return [];
  const players = await prisma.player.findMany({
    where: { id: { in: rawData.map((d) => d.playerId) } },
    select: { id: true, name: true, role: true, nationality: true },
  });
  return rawData.map((d) => {
    const player = players.find((p) => p.id === d.playerId);
    const val = d[valueKey];
    return {
      player,
      value:
        typeof val === "number" && !Number.isInteger(val)
          ? parseFloat(val.toFixed(2))
          : val,
      context: contextFn ? contextFn(d) : "",
    };
  });
}
