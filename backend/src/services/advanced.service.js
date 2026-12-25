import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getPrisma } from "../config/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function getTeamDevelopmentIndex() {
  const prisma = await getPrisma();

  const analytics = await prisma.franchiseAnalytics.findMany({
    orderBy: { season: "asc" },
  });

  const allPlayerStats = await prisma.playerSeasonStats.findMany({
    select: { playerId: true, team: true },
  });

  const franchises = await prisma.franchise.findMany({
    select: { id: true, name: true, shortName: true, color: true },
  });

  const rankings = franchises
    .map((f) => {
      const fAnalytics = analytics.filter((a) => a.franchiseId === f.id);

      let totalScore = 0;
      const history = [];
      fAnalytics.forEach((a) => {
        totalScore += a.developmentScore || 0;
        history.push({
          season: a.season,
          score: Math.round((a.developmentScore || 0) * 100) / 100,
        });
      });
      const avgScore =
        fAnalytics.length > 0 ? totalScore / fAnalytics.length : 0;

      const fStats = allPlayerStats.filter((s) => s.team === f.shortName);
      const uniquePlayers = [...new Set(fStats.map((s) => s.playerId))];
      const totalPlayersAnalyzed = uniquePlayers.length;

      let validTrajectories = 0;
      for (const pId of uniquePlayers) {
        const pSeasons = fStats.filter((s) => s.playerId === pId);
        if (pSeasons.length >= 2) validTrajectories++;
      }

      let confidenceLevel = "Low";
      if (validTrajectories >= 25) confidenceLevel = "High";
      else if (validTrajectories >= 10) confidenceLevel = "Medium";

      return {
        franchise: f,
        developmentScore: Math.round(avgScore * 100) / 100,
        totalPlayersAnalyzed,
        validTrajectories,
        confidenceLevel,
        history,
      };
    })
    .sort((a, b) => b.developmentScore - a.developmentScore);

  return rankings.map((r, i) => ({ rank: i + 1, ...r }));
}

export async function getTeamDevelopmentBreakdown(franchiseId) {
  const prisma = await getPrisma();

  const franchise = await prisma.franchise.findUnique({
    where: { id: franchiseId },
  });

  if (!franchise) throw new Error("Franchise not found");

  const allPlayerStats = await prisma.playerSeasonStats.findMany({
    where: { team: franchise.shortName },
    include: { player: { select: { id: true, name: true, role: true } } },
    orderBy: { season: "asc" },
  });

  const uniquePlayers = [...new Set(allPlayerStats.map((s) => s.playerId))];
  const trajectories = [];

  for (const pId of uniquePlayers) {
    const pStats = allPlayerStats.filter((s) => s.playerId === pId);

    if (pStats.length >= 2) {
      const first = pStats[0];
      const last = pStats[pStats.length - 1];

      let imp = 0;
      if (
        first.player.role.includes("Bat") ||
        first.player.role.includes("All")
      ) {
        const runImp =
          first.totalRuns > 0
            ? ((last.totalRuns - first.totalRuns) / first.totalRuns) * 100
            : 0;
        const srImp =
          first.strikeRate > 0
            ? ((last.strikeRate - first.strikeRate) / first.strikeRate) * 100
            : 0;
        const matImp =
          first.matches > 0
            ? ((last.matches - first.matches) / first.matches) * 100
            : 0;
        imp = (runImp + srImp + matImp) / 3;
      } else {
        const wktImp =
          first.totalWickets > 0
            ? ((last.totalWickets - first.totalWickets) / first.totalWickets) *
            100
            : 0;
        const econImp =
          first.economyRate > 0
            ? ((first.economyRate - last.economyRate) / first.economyRate) * 100
            : 0;
        const matImp =
          first.matches > 0
            ? ((last.matches - first.matches) / first.matches) * 100
            : 0;
        imp = (wktImp + econImp + matImp) / 3;
      }

      imp = Math.max(-100, Math.min(200, imp));

      trajectories.push({
        player: first.player,
        firstSeason: first,
        lastSeason: last,
        deltaScore: Math.round(imp * 100) / 100,
        contribution: Math.round((imp / 4) * 100) / 100,
      });
    }
  }

  trajectories.sort((a, b) => b.deltaScore - a.deltaScore);

  const topContributors = trajectories.slice(0, 5);
  const bottomContributors = [...trajectories].reverse().slice(0, 5);

  return {
    franchise,
    totalPlayersAnalyzed: uniquePlayers.length,
    validTrajectories: trajectories.length,
    topContributors,
    bottomContributors,
    allTrajectories: trajectories,
  };
}

export async function getRetentionAnalytics(page = 1, limit = 25) {
  const prisma = await getPrisma();
  const skip = (page - 1) * limit;

  const retentions = await prisma.auctionEntry.findMany({
    where: {
      isRetained: true,
      preRetentionScore: { not: null },
      postRetentionScore: { not: null },
    },
    include: {
      player: { select: { id: true, name: true, role: true } },
      franchise: {
        select: { id: true, name: true, shortName: true, color: true },
      },
    },
  });

  const analyzed = retentions
    .map((r) => {
      const pre = r.preRetentionScore || 0;
      const post = r.postRetentionScore || 0;
      const efficiency = post - pre;

      return {
        id: r.id,
        season: r.season,
        player: r.player,
        franchise: r.franchise,
        preScore: Math.round(pre * 100) / 100,
        postScore: Math.round(post * 100) / 100,
        efficiency: Math.round(efficiency * 100) / 100,
        cost: r.soldPrice || r.basePrice,
      };
    })
    .sort((a, b) => b.efficiency - a.efficiency);

  const total = analyzed.length;
  const paginated = analyzed.slice(skip, skip + limit);

  return {
    best: analyzed.slice(0, 10),
    worst: [...analyzed].reverse().slice(0, 10),
    all: paginated.map((r, i) => ({ rank: skip + i + 1, ...r })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getFranchiseIntelligenceScore() {
  const prisma = await getPrisma();

  const analytics = await prisma.franchiseAnalytics.groupBy({
    by: ["franchiseId"],
    _avg: {
      auctionScore: true,
      developmentScore: true,
      retentionScore: true,
      trophyEfficiency: true,
      intelligenceScore: true,
    },
  });

  const franchises = await prisma.franchise.findMany({
    where: { id: { in: analytics.map((a) => a.franchiseId) } },
    select: { id: true, name: true, shortName: true, color: true },
  });

  const rankings = analytics
    .map((a) => {
      const f = franchises.find((f) => f.id === a.franchiseId);
      return {
        franchise: f,
        scores: {
          auction: Math.round((a._avg.auctionScore || 0) * 100) / 100,
          development: Math.round((a._avg.developmentScore || 0) * 100) / 100,
          retention: Math.round((a._avg.retentionScore || 0) * 100) / 100,
          trophy: Math.round((a._avg.trophyEfficiency || 0) * 100) / 100,
          total: Math.round((a._avg.intelligenceScore || 0) * 100) / 100,
        },
      };
    })
    .sort((a, b) => b.scores.total - a.scores.total);

  return rankings.map((r, i) => ({ rank: i + 1, ...r }));
}

export async function getFranchiseTrends() {
  const prisma = await getPrisma();

  const analytics = await prisma.franchiseAnalytics.findMany({
    include: {
      franchise: {
        select: { id: true, name: true, shortName: true, color: true },
      },
    },
    orderBy: { season: "asc" },
  });

  const trendsByFranchise = {};

  analytics.forEach((a) => {
    const key = a.franchise.shortName;
    if (!trendsByFranchise[key]) {
      trendsByFranchise[key] = {
        franchise: a.franchise,
        history: [],
      };
    }
    trendsByFranchise[key].history.push({
      season: a.season,
      intelligenceScore: Math.round((a.intelligenceScore || 0) * 100) / 100,
    });
  });

  return Object.values(trendsByFranchise);
}

export async function getPlayerValueRankings(
  role = "all",
  page = 1,
  limit = 50,
) {
  const prisma = await getPrisma();
  const skip = (page - 1) * limit;

  let roleFilter = {};
  if (role === "batters") {
    roleFilter = { role: { contains: "Bat", mode: "insensitive" } };
  } else if (role === "bowlers") {
    roleFilter = { role: { contains: "Bowl", mode: "insensitive" } };
  } else if (role === "all-rounders") {
    roleFilter = { role: { contains: "All", mode: "insensitive" } };
  }

  const [analytics, total] = await Promise.all([
    prisma.playerAnalytics.findMany({
      where: { player: roleFilter, lifetimeValueScore: { gt: 0 } },
      include: {
        player: {
          select: { id: true, name: true, role: true, nationality: true },
        },
      },
      orderBy: { lifetimeValueScore: "desc" },
      skip,
      take: limit,
    }),
    prisma.playerAnalytics.count({
      where: { player: roleFilter, lifetimeValueScore: { gt: 0 } },
    }),
  ]);

  return {
    players: analytics.map((a, i) => ({ rank: skip + i + 1, ...a })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getPlayerValueBreakdown(playerId) {
  const prisma = await getPrisma();

  const [player, analytics, seasons] = await Promise.all([
    prisma.player.findUnique({ where: { id: playerId } }),
    prisma.playerAnalytics.findUnique({ where: { playerId } }),
    prisma.playerSeasonStats.findMany({
      where: { playerId },
      orderBy: { season: "asc" },
      select: {
        season: true,
        team: true,
        matches: true,
        totalRuns: true,
        strikeRate: true,
        totalWickets: true,
        economyRate: true,
        playerOfMatch: true,
        battingContribution: true,
        bowlingContribution: true,
        consistencyContribution: true,
        awardContribution: true,
        valueScore: true,
      },
    }),
  ]);

  return {
    player,
    lifetimeAnalytics: analytics,
    seasons,
  };
}

export async function getPlatformSummary() {
  const prisma = await getPrisma();

  const [
    totalFranchises,
    totalPlayers,
    totalMatches,
    distinctVenues,
    auctionAgg,
    seasonsAgg,
  ] = await Promise.all([
    prisma.franchise.count(),
    prisma.player.count(),
    prisma.match.count(),
    prisma.match.findMany({
      select: { venue: true },
      distinct: ["venue"],
    }),
    prisma.auctionEntry.aggregate({
      _sum: { soldPrice: true },
    }),
    prisma.match.aggregate({
      _min: { season: true },
      _max: { season: true },
    }),
  ]);

  const totalSpendLakhs = auctionAgg._sum.soldPrice || 0;
  const totalSpendCrores = Math.round(totalSpendLakhs / 100);

  return {
    totalFranchises,
    totalMatches: totalMatches.toLocaleString(),
    totalVenues: distinctVenues.length,
    totalPlayers:
      totalPlayers > 1000
        ? `${Math.floor(totalPlayers / 100) * 100}+`
        : totalPlayers,
    totalAuctionSpend: `₹${totalSpendCrores}+ Cr`,
    seasonsCovered:
      seasonsAgg._min.season && seasonsAgg._max.season
        ? `${seasonsAgg._min.season}-${seasonsAgg._max.season}`
        : "No data",
  };
}

export async function getFastestMilestone(targetRuns) {
  const DIR = path.resolve("data/raw/cricsheet");
  const CACHE_PATH = path.join(__dirname, "../data/milestones_cache.json");

  if (!fs.existsSync(DIR)) {
    if (fs.existsSync(CACHE_PATH)) {
      const cacheContent = await fs.promises.readFile(CACHE_PATH, "utf-8");
      const cacheData = JSON.parse(cacheContent);
      return cacheData.milestones[targetRuns] || { fastest: [], slowest: [] };
    }
    throw new Error("Cricsheet raw data and milestones cache not found");
  }

  const files = await fs.promises
    .readdir(DIR)
    .then((list) => list.filter((f) => f.endsWith(".json")));
  const fileContents = await Promise.all(
    files.map((file) =>
      fs.promises
        .readFile(path.join(DIR, file), "utf-8")
        .then(JSON.parse)
        .catch(() => null),
    ),
  );

  const results = [];

  for (const data of fileContents) {
    if (!data || !data.innings) continue;

    for (const inning of data.innings) {
      const batStats = {};

      for (const over of inning.overs) {
        for (const delivery of over.deliveries) {
          const batter = delivery.batter;
          if (!batStats[batter]) {
            batStats[batter] = {
              runs: 0,
              balls: 0,
              reachedTarget: false,
              sequence: [],
              boundariesRuns: 0,
              rotationRuns: 0,
              powerplayRuns: 0,
              middleRuns: 0,
              deathRuns: 0,
              bowlersTargeted: {},
              currentBoundaryStreak: 0,
              maxBoundaryStreak: 0,
              currentNonDotStreak: 0,
              maxNonDotStreak: 0,
            };
          }

          const stats = batStats[batter];
          if (stats.reachedTarget) continue;

          if (!delivery.extras?.wides) {
            stats.balls += 1;
            stats.sequence.push(delivery.runs.batter);
          }

          const r = delivery.runs.batter;
          stats.runs += r;

          if (!stats.bowlersTargeted[delivery.bowler]) {
            stats.bowlersTargeted[delivery.bowler] = { runs: 0, balls: 0 };
          }
          stats.bowlersTargeted[delivery.bowler].runs += r;
          if (!delivery.extras?.wides) {
            stats.bowlersTargeted[delivery.bowler].balls += 1;
          }

          if (r === 4 || r === 6) {
            stats.currentBoundaryStreak++;
            stats.maxBoundaryStreak = Math.max(
              stats.maxBoundaryStreak,
              stats.currentBoundaryStreak,
            );
            stats.boundariesRuns += r;
          } else {
            stats.currentBoundaryStreak = 0;
            if (r > 0 && r < 4) stats.rotationRuns += r;
          }

          if (r > 0) {
            stats.currentNonDotStreak++;
            stats.maxNonDotStreak = Math.max(
              stats.maxNonDotStreak,
              stats.currentNonDotStreak,
            );
          } else if (!delivery.extras?.wides) {
            stats.currentNonDotStreak = 0;
          }

          const overNum = over.over;
          if (overNum < 6) stats.powerplayRuns += r;
          else if (overNum < 15) stats.middleRuns += r;
          else stats.deathRuns += r;

          if (stats.runs === targetRuns) {
            stats.reachedTarget = true;
            let matchResult = "Lost";
            if (data.info.outcome?.winner === inning.team) matchResult = "Won";
            else if (!data.info.outcome?.winner) matchResult = "Tie/No Result";

            let againstTeam = "Unknown";
            if (data.info.teams && data.info.teams.length === 2) {
              againstTeam =
                data.info.teams.find((t) => t !== inning.team) || "Unknown";
            }
            const venue = data.info.venue || data.info.city || "Unknown Venue";

            const tossWinner = data.info.toss?.winner || "Unknown";
            const tossDecision = data.info.toss?.decision || "Unknown";

            let primaryVictim = "None";
            let maxBowlerRuns = -1;
            let victimBalls = 0;
            for (const [bName, bStats] of Object.entries(
              stats.bowlersTargeted,
            )) {
              if (bStats.runs > maxBowlerRuns) {
                maxBowlerRuns = bStats.runs;
                primaryVictim = bName;
                victimBalls = bStats.balls;
              }
            }

            const halfIndex = Math.floor(stats.sequence.length / 2);
            const firstHalfRuns = stats.sequence
              .slice(0, halfIndex)
              .reduce((a, b) => a + b, 0);
            const secondHalfRuns = stats.sequence
              .slice(halfIndex)
              .reduce((a, b) => a + b, 0);
            const initialSR =
              halfIndex > 0
                ? ((firstHalfRuns / halfIndex) * 100).toFixed(0)
                : 0;
            const deathSR =
              stats.sequence.length - halfIndex > 0
                ? (
                  (secondHalfRuns / (stats.sequence.length - halfIndex)) *
                  100
                ).toFixed(0)
                : 0;

            results.push({
              id: `${batter}-${data.info.dates[0]}-${stats.balls}`,
              playerName: batter,
              runsScored: stats.runs,
              ballsFaced: stats.balls,
              matchDate: data.info.dates[0],
              team: inning.team,
              againstTeam,
              venue,
              sequence: [...stats.sequence],
              boundariesRuns: stats.boundariesRuns,
              rotationRuns: stats.rotationRuns,
              powerplayRuns: stats.powerplayRuns,
              middleRuns: stats.middleRuns,
              deathRuns: stats.deathRuns,
              matchResult,
              tossWinner,
              tossDecision,
              maxBoundaryStreak: stats.maxBoundaryStreak,
              maxNonDotStreak: stats.maxNonDotStreak,
              primaryVictim,
              victimRuns: maxBowlerRuns,
              victimBalls,
              initialSR,
              deathSR,
            });
          } else if (stats.runs > targetRuns) {
            stats.reachedTarget = true;
          }
        }
      }
    }
  }

  results.sort((a, b) => a.ballsFaced - b.ballsFaced);
  const fastest = results.slice(0, 10);
  const slowest = [...results]
    .sort((a, b) => b.ballsFaced - a.ballsFaced)
    .slice(0, 10);
  return { fastest, slowest };
}

export async function getFastestMilestoneCurve() {
  const DIR = path.resolve("data/raw/cricsheet");
  const CACHE_PATH = path.join(__dirname, "../data/milestones_cache.json");

  if (!fs.existsSync(DIR)) {
    if (fs.existsSync(CACHE_PATH)) {
      const cacheContent = await fs.promises.readFile(CACHE_PATH, "utf-8");
      const cacheData = JSON.parse(cacheContent);
      return cacheData.curve || [];
    }
    throw new Error("Cricsheet raw data and milestones cache not found");
  }

  const files = await fs.promises
    .readdir(DIR)
    .then((list) => list.filter((f) => f.endsWith(".json")));
  const fileContents = await Promise.all(
    files.map((file) =>
      fs.promises
        .readFile(path.join(DIR, file), "utf-8")
        .then(JSON.parse)
        .catch(() => null),
    ),
  );

  const minBallsPerScore = {};

  for (const data of fileContents) {
    if (!data || !data.innings) continue;

    for (const inning of data.innings) {
      const batStats = {};
      for (const over of inning.overs) {
        for (const delivery of over.deliveries) {
          const batter = delivery.batter;
          if (!batStats[batter]) batStats[batter] = { runs: 0, balls: 0 };
          const stats = batStats[batter];

          if (!delivery.extras?.wides) stats.balls += 1;
          const prevRuns = stats.runs;
          stats.runs += delivery.runs.batter;

          if (
            stats.runs >= 20 &&
            stats.runs <= 175 &&
            stats.runs !== prevRuns
          ) {
            if (
              !minBallsPerScore[stats.runs] ||
              stats.balls < minBallsPerScore[stats.runs].balls
            ) {
              minBallsPerScore[stats.runs] = {
                balls: stats.balls,
                playerName: batter,
              };
            }
          }
        }
      }
    }
  }

  const curve = [];
  for (let i = 20; i <= 175; i++) {
    if (minBallsPerScore[i]) {
      curve.push({
        runs: i,
        balls: minBallsPerScore[i].balls,
        playerName: minBallsPerScore[i].playerName,
      });
    }
  }
  return curve;
}

export async function getHeadToHead(player1Id, player2Id) {
  const prisma = await getPrisma();

  const [p1BatsVsP2, p2BatsVsP1] = await Promise.all([
    prisma.headToHeadStat.findUnique({
      where: {
        batterId_bowlerId: { batterId: player1Id, bowlerId: player2Id },
      },
      include: {
        batter: { select: { name: true, role: true } },
        bowler: { select: { name: true, role: true } },
      },
    }),
    prisma.headToHeadStat.findUnique({
      where: {
        batterId_bowlerId: { batterId: player2Id, bowlerId: player1Id },
      },
      include: {
        batter: { select: { name: true, role: true } },
        bowler: { select: { name: true, role: true } },
      },
    }),
  ]);

  if (!p1BatsVsP2 && !p2BatsVsP1) return null;

  const player1Name =
    p1BatsVsP2?.batter?.name || p2BatsVsP1?.bowler?.name || "Player 1";
  const player2Name =
    p1BatsVsP2?.bowler?.name || p2BatsVsP1?.batter?.name || "Player 2";

  const [p1Teams, p2Teams] = await Promise.all([
    prisma.playerMatchStats.findMany({
      where: { playerId: player1Id },
      distinct: ["season"],
      select: { season: true, team: true },
    }),
    prisma.playerMatchStats.findMany({
      where: { playerId: player2Id },
      distinct: ["season"],
      select: { season: true, team: true },
    }),
  ]);

  const p1TeamMap = {};
  p1Teams.forEach((t) => (p1TeamMap[t.season] = t.team));

  const p2TeamMap = {};
  p2Teams.forEach((t) => (p2TeamMap[t.season] = t.team));

  return {
    player1: { name: player1Name, teamMap: p1TeamMap },
    player2: { name: player2Name, teamMap: p2TeamMap },

    p1Batting: p1BatsVsP2
      ? {
        runsScored: p1BatsVsP2.runsScored,
        ballsFaced: p1BatsVsP2.ballsFaced,
        dismissals: p1BatsVsP2.dismissals,
        fours: p1BatsVsP2.fours,
        sixes: p1BatsVsP2.sixes,
        dotBalls: p1BatsVsP2.dotBalls,
        strikeRate: p1BatsVsP2.strikeRate,
        seasonDetails: p1BatsVsP2.seasonDetails,
        phaseDetails: p1BatsVsP2.phaseDetails,
        dismissalDetails: p1BatsVsP2.dismissalDetails,
      }
      : null,

    p2Batting: p2BatsVsP1
      ? {
        runsScored: p2BatsVsP1.runsScored,
        ballsFaced: p2BatsVsP1.ballsFaced,
        dismissals: p2BatsVsP1.dismissals,
        fours: p2BatsVsP1.fours,
        sixes: p2BatsVsP1.sixes,
        dotBalls: p2BatsVsP1.dotBalls,
        strikeRate: p2BatsVsP1.strikeRate,
        seasonDetails: p2BatsVsP1.seasonDetails,
        phaseDetails: p2BatsVsP1.phaseDetails,
        dismissalDetails: p2BatsVsP1.dismissalDetails,
      }
      : null,
  };
}

export async function getVenueMastery(playerId) {
  const prisma = await getPrisma();
  return prisma.venueMasteryStat.findMany({
    where: { playerId },
    orderBy: [{ runsScored: "desc" }, { wickets: "desc" }],
  });
}

const TEAM_VENUE_KEYWORDS = {
  MI: ["wankhede"],
  CSK: ["chidambaram", "chepauk"],
  KKR: ["eden gardens"],
  DC: ["arun jaitley", "feroz shah kotla"],
  DD: ["arun jaitley", "feroz shah kotla"],
  PBKS: ["pca stadium", "bindra", "mohali", "mullanpur", "yadavindra"],
  KXIP: ["pca stadium", "bindra", "mohali"],
  RR: ["sawai mansingh"],
  SRH: ["rajiv gandhi", "uppal"],
  DCH: ["rajiv gandhi", "uppal"],
  GT: ["narendra modi", "sardar patel"],
  LSG: ["ekana"],
  RCB: ["chinnaswamy"],
  RPS: ["maharashtra cricket"],
  PWI: ["subrata roy", "maharashtra cricket"],
  GL: ["saurashtra"],
};

function isHomeVenueForTeam(venueName, teamShort) {
  if (!venueName || !teamShort) return false;
  const v = venueName.toLowerCase();
  const keywords = TEAM_VENUE_KEYWORDS[teamShort.toUpperCase()] || [];
  return keywords.some((kw) => v.includes(kw));
}

function summarizeVenueGroup(rows) {
  let matches = 0;
  let inningsBat = 0;
  let notOuts = 0;
  let runs = 0;
  let balls = 0;
  let inningsBowl = 0;
  let wickets = 0;
  let runsConceded = 0;
  let ballsBowled = 0;
  for (const r of rows) {
    matches += r.matchesPlayed || 0;
    inningsBat += r.inningsBat || 0;
    notOuts += r.notOuts || 0;
    runs += r.runsScored || 0;
    balls += r.ballsFaced || 0;
    inningsBowl += r.inningsBowl || 0;
    wickets += r.wickets || 0;
    runsConceded += r.runsConceded || 0;
    ballsBowled += r.ballsBowled || 0;
  }
  const outs = Math.max(0, inningsBat - notOuts);
  const avg = outs > 0 ? runs / outs : runs;
  const sr = balls > 0 ? (runs / balls) * 100 : 0;
  const econ = ballsBowled > 0 ? runsConceded / (ballsBowled / 6) : 0;
  return {
    matches,
    inningsBat,
    runs,
    balls,
    avg: Number(avg.toFixed(1)),
    sr: Number(sr.toFixed(1)),
    inningsBowl,
    wickets,
    ballsBowled,
    econ: Number(econ.toFixed(2)),
  };
}

function buildHomeAwayProfile(player, primaryTeam, venueRows) {
  const homeRows = venueRows.filter((v) => isHomeVenueForTeam(v.venue, primaryTeam));
  const awayRows = venueRows.filter((v) => !isHomeVenueForTeam(v.venue, primaryTeam));
  if (homeRows.length === 0 || awayRows.length === 0) return null;

  const home = summarizeVenueGroup(homeRows);
  const away = summarizeVenueGroup(awayRows);

  const isPrimaryBowler =
    (player.role || "").toLowerCase().includes("bowler") ||
    (home.ballsBowled + away.ballsBowled > home.balls + away.balls &&
      home.runs + away.runs < 500);

  const srDelta = Number((home.sr - away.sr).toFixed(1));
  const econDelta = Number((away.econ - home.econ).toFixed(2));
  const primaryDelta = isPrimaryBowler ? econDelta : srDelta;

  let archetype = "Neutral-Conditions Great";
  if (isPrimaryBowler) {
    if (econDelta >= 0.6) archetype = "Fortress Merchant";
    else if (econDelta <= -0.6) archetype = "Road Warrior";
  } else {
    if (srDelta >= 10) archetype = "Fortress Merchant";
    else if (srDelta <= -10) archetype = "Road Warrior";
  }

  return {
    player: {
      id: player.id,
      name: player.name,
      role: player.role,
      nationality: player.nationality,
    },
    primaryTeam,
    homeVenues: homeRows.map((r) => r.venue),
    isPrimaryBowler,
    home,
    away,
    srDelta,
    econDelta,
    primaryDelta,
    archetype,
  };
}

export async function getHomeAwayIndex(playerId = null) {
  const prisma = await getPrisma();

  if (playerId) {
    const [player, seasonRows, venueRows] = await Promise.all([
      prisma.player.findUnique({
        where: { id: playerId },
        select: { id: true, name: true, role: true, nationality: true },
      }),
      prisma.playerSeasonStats.findMany({
        where: { playerId },
        select: { team: true, matches: true },
      }),
      prisma.venueMasteryStat.findMany({ where: { playerId } }),
    ]);
    if (!player || venueRows.length === 0) return null;

    const teamCounts = new Map();
    for (const s of seasonRows) {
      if (!s.team) continue;
      teamCounts.set(s.team, (teamCounts.get(s.team) || 0) + (s.matches || 1));
    }
    const primaryTeam =
      Array.from(teamCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    if (!primaryTeam) return null;

    return buildHomeAwayProfile(player, primaryTeam, venueRows);
  }

  const [players, seasonRows, venueRows] = await Promise.all([
    prisma.player.findMany({
      select: { id: true, name: true, role: true, nationality: true },
    }),
    prisma.playerSeasonStats.findMany({
      select: { playerId: true, team: true, matches: true },
    }),
    prisma.venueMasteryStat.findMany({
      select: {
        playerId: true,
        venue: true,
        matchesPlayed: true,
        inningsBat: true,
        notOuts: true,
        runsScored: true,
        ballsFaced: true,
        inningsBowl: true,
        wickets: true,
        runsConceded: true,
        ballsBowled: true,
      },
    }),
  ]);

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const teamByPlayer = new Map();
  for (const s of seasonRows) {
    if (!s.team) continue;
    if (!teamByPlayer.has(s.playerId)) teamByPlayer.set(s.playerId, new Map());
    const m = teamByPlayer.get(s.playerId);
    m.set(s.team, (m.get(s.team) || 0) + (s.matches || 1));
  }
  const venuesByPlayer = new Map();
  for (const v of venueRows) {
    if (!venuesByPlayer.has(v.playerId)) venuesByPlayer.set(v.playerId, []);
    venuesByPlayer.get(v.playerId).push(v);
  }

  const profiles = [];
  for (const [pid, vRows] of venuesByPlayer.entries()) {
    const player = playerMap.get(pid);
    const tMap = teamByPlayer.get(pid);
    if (!player || !tMap) continue;
    const primaryTeam = Array.from(tMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!primaryTeam) continue;

    const profile = buildHomeAwayProfile(player, primaryTeam, vRows);
    if (!profile) continue;

    const qualifiedBatter =
      !profile.isPrimaryBowler &&
      profile.home.runs >= 250 &&
      profile.away.runs >= 350;
    const qualifiedBowler =
      profile.isPrimaryBowler &&
      profile.home.wickets >= 12 &&
      profile.away.wickets >= 18;
    if (qualifiedBatter || qualifiedBowler) {
      profiles.push(profile);
    }
  }

  const fortressMerchants = profiles
    .filter((p) => p.archetype === "Fortress Merchant")
    .sort((a, b) => b.primaryDelta - a.primaryDelta)
    .slice(0, 10);

  const roadWarriors = profiles
    .filter((p) => p.archetype === "Road Warrior")
    .sort((a, b) => a.primaryDelta - b.primaryDelta)
    .slice(0, 10);

  const neutralGreats = profiles
    .filter((p) => p.archetype === "Neutral-Conditions Great")
    .sort(
      (a, b) =>
        b.away.runs + b.away.wickets * 20 - (a.away.runs + a.away.wickets * 20),
    )
    .slice(0, 10);

  return { fortressMerchants, roadWarriors, neutralGreats };
}

export async function getCrazyStats(playerId) {
  const prisma = await getPrisma();
  return prisma.playerCrazyStats.findUnique({
    where: { playerId },
  });
}

export async function getBizarreCoincidences() {
  const prisma = await getPrisma();

  const [
    identicalConsec,
    longestGap,
    sameDatePotm,
    mostRunsNoSix,
    moreSixesThanFours,
    debutHighScore,
    mostFranchises,
    neverFacedBall,
    consecGoldenDucks,
    oneMatchWonder,
    multiTeamChamp,
    finalsNoTitle,
    tiedMatchesCount,
    neverWonAtVenue,
    neverLostVsTeam,
    consecIdenticalRuns,
  ] = await Promise.all([
    prisma.$queryRaw`
      WITH seq AS (
        SELECT
          pms."playerId",
          p."name",
          pms."runsScored"::int AS "runs",
          pms."ballsFaced"::int AS "balls",
          m."date",
          LAG(pms."runsScored") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevRuns",
          LAG(pms."ballsFaced") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevBalls",
          LAG(m."date") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevDate"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
        WHERE pms."ballsFaced" > 0
      )
      SELECT "playerId", "name", "runs", "balls", "date", "prevDate"
      FROM seq
      WHERE "runs" = "prevRuns" AND "balls" = "prevBalls" AND "runs" >= 20
      ORDER BY "runs" DESC, "balls" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      WITH seq AS (
        SELECT
          pms."playerId",
          p."name",
          m."date",
          LAG(m."date") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevDate"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
      )
      SELECT
        "playerId",
        "name",
        ("date"::date - "prevDate"::date)::int AS "gapDays",
        EXTRACT(YEAR FROM "prevDate")::int AS "fromYear",
        EXTRACT(YEAR FROM "date")::int AS "toYear"
      FROM seq
      WHERE "prevDate" IS NOT NULL
      ORDER BY "gapDays" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        m."playerOfMatch" AS "name",
        EXTRACT(MONTH FROM m."date")::int AS "month",
        EXTRACT(DAY FROM m."date")::int AS "day",
        COUNT(*)::int AS "awards",
        STRING_AGG(DISTINCT EXTRACT(YEAR FROM m."date")::text, ', ' ORDER BY EXTRACT(YEAR FROM m."date")::text) AS "years"
      FROM "Match" m
      WHERE m."playerOfMatch" IS NOT NULL
      GROUP BY m."playerOfMatch", EXTRACT(MONTH FROM m."date"), EXTRACT(DAY FROM m."date")
      HAVING COUNT(DISTINCT EXTRACT(YEAR FROM m."date")) >= 2
      ORDER BY "awards" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        SUM(pms."runsScored")::int AS "runs",
        COUNT(*)::int AS "matches"
      FROM "PlayerMatchStats" pms
      INNER JOIN "Player" p ON p."id" = pms."playerId"
      GROUP BY p."id", p."name"
      HAVING SUM(pms."sixes") = 0 AND SUM(pms."runsScored") >= 100
      ORDER BY "runs" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        SUM(pms."sixes")::int AS "sixes",
        SUM(pms."fours")::int AS "fours",
        SUM(pms."runsScored")::int AS "runs"
      FROM "PlayerMatchStats" pms
      INNER JOIN "Player" p ON p."id" = pms."playerId"
      GROUP BY p."id", p."name"
      HAVING SUM(pms."sixes") > SUM(pms."fours") AND SUM(pms."sixes") >= 40
      ORDER BY (SUM(pms."sixes") - SUM(pms."fours")) DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      WITH ranked AS (
        SELECT
          pms."playerId",
          p."name",
          pms."runsScored"::int AS "runs",
          pms."ballsFaced"::int AS "balls",
          pms."season"::int AS "season",
          ROW_NUMBER() OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "rn",
          MAX(pms."runsScored") OVER (PARTITION BY pms."playerId")::int AS "careerHigh",
          COUNT(*) OVER (PARTITION BY pms."playerId")::int AS "totalMatches"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
      )
      SELECT "playerId", "name", "runs", "balls", "season", "totalMatches"
      FROM ranked
      WHERE "rn" = 1 AND "runs" = "careerHigh" AND "totalMatches" >= 10 AND "runs" >= 60
      ORDER BY "runs" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        COUNT(DISTINCT pss."team")::int AS "teamsCount",
        STRING_AGG(DISTINCT pss."team", ', ' ORDER BY pss."team") AS "teams"
      FROM "PlayerSeasonStats" pss
      INNER JOIN "Player" p ON p."id" = pss."playerId"
      GROUP BY p."id", p."name"
      ORDER BY "teamsCount" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        COUNT(*)::int AS "matches",
        SUM(pms."wickets")::int AS "wickets"
      FROM "PlayerMatchStats" pms
      INNER JOIN "Player" p ON p."id" = pms."playerId"
      GROUP BY p."id", p."name"
      HAVING SUM(pms."ballsFaced") = 0
      ORDER BY "matches" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      WITH seq AS (
        SELECT
          pms."playerId",
          p."name",
          pms."runsScored",
          pms."ballsFaced",
          pms."isOut",
          m."date",
          LAG(pms."runsScored") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevRuns",
          LAG(pms."ballsFaced") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevBalls",
          LAG(pms."isOut") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevOut"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
      )
      SELECT "playerId", "name", COUNT(*)::int AS "streaks"
      FROM seq
      WHERE "runsScored" = 0 AND "ballsFaced" = 1 AND "isOut" = true
        AND "prevRuns" = 0 AND "prevBalls" = 1 AND "prevOut" = true
      GROUP BY "playerId", "name"
      ORDER BY "streaks" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        MAX(pms."runsScored")::int AS "runs",
        MAX(pms."ballsFaced")::int AS "balls",
        MAX(pms."season")::int AS "season"
      FROM "PlayerMatchStats" pms
      INNER JOIN "Player" p ON p."id" = pms."playerId"
      GROUP BY p."id", p."name"
      HAVING COUNT(*) = 1 AND MAX(pms."ballsFaced") > 0
      ORDER BY "runs" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        COUNT(DISTINCT fss."franchiseId")::int AS "titles",
        STRING_AGG(DISTINCT pss."team", ', ' ORDER BY pss."team") AS "teams"
      FROM "PlayerSeasonStats" pss
      INNER JOIN "Player" p ON p."id" = pss."playerId"
      INNER JOIN "Franchise" f ON f."shortName" = pss."team"
      INNER JOIN "FranchiseSeasonStats" fss ON fss."franchiseId" = f."id" AND fss."season" = pss."season"
      WHERE fss."isChampion" = true
      GROUP BY p."id", p."name"
      ORDER BY "titles" DESC, COUNT(*) DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      WITH player_finals AS (
        SELECT
          pss."playerId",
          p."name",
          COUNT(*) FILTER (WHERE fss."finalPosition" = 2)::int AS "finalsLost",
          COUNT(*) FILTER (WHERE fss."isChampion" = true)::int AS "titlesWon"
        FROM "PlayerSeasonStats" pss
        INNER JOIN "Player" p ON p."id" = pss."playerId"
        INNER JOIN "Franchise" f ON f."shortName" = pss."team"
        INNER JOIN "FranchiseSeasonStats" fss ON fss."franchiseId" = f."id" AND fss."season" = pss."season"
        GROUP BY pss."playerId", p."name"
      )
      SELECT "playerId", "name", "finalsLost"
      FROM player_finals
      WHERE "titlesWon" = 0 AND "finalsLost" > 0
      ORDER BY "finalsLost" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        COUNT(*)::int AS "ties",
        MAX(m."season")::int AS "latestSeason"
      FROM "Match" m
      WHERE m."winType" IS NULL AND m."playerOfMatch" IS NOT NULL
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        m."venue",
        COUNT(*)::int AS "matches"
      FROM "PlayerMatchStats" pms
      INNER JOIN "Match" m ON m."id" = pms."matchId"
      INNER JOIN "Player" p ON p."id" = pms."playerId"
      WHERE m."winner" IS NOT NULL
      GROUP BY p."id", p."name", m."venue"
      HAVING COUNT(*) FILTER (WHERE m."winner" = pms."team") = 0
      ORDER BY "matches" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      SELECT
        p."id" AS "playerId",
        p."name",
        CASE WHEN pms."team" = m."team1" THEN m."team2" ELSE m."team1" END AS "opponent",
        COUNT(*)::int AS "matches"
      FROM "PlayerMatchStats" pms
      INNER JOIN "Match" m ON m."id" = pms."matchId"
      INNER JOIN "Player" p ON p."id" = pms."playerId"
      WHERE m."winner" IS NOT NULL
      GROUP BY p."id", p."name", "opponent"
      HAVING COUNT(*) FILTER (WHERE m."winner" <> pms."team") = 0
      ORDER BY "matches" DESC
      LIMIT 1
    `,
    prisma.$queryRaw`
      WITH seq AS (
        SELECT
          pms."playerId",
          p."name",
          pms."runsScored"::int AS "runs",
          m."date",
          LAG(pms."runsScored") OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevRuns",
          LAG(pms."runsScored", 2) OVER (PARTITION BY pms."playerId" ORDER BY m."date", m."id") AS "prevRuns2"
        FROM "PlayerMatchStats" pms
        INNER JOIN "Match" m ON m."id" = pms."matchId"
        INNER JOIN "Player" p ON p."id" = pms."playerId"
        WHERE pms."ballsFaced" > 0
      )
      SELECT "playerId", "name", "runs"
      FROM seq
      WHERE "runs" = "prevRuns" AND "runs" = "prevRuns2" AND "runs" > 0
      ORDER BY "runs" DESC
      LIMIT 1
    `,
  ]);

  const cards = [];

  if (identicalConsec[0]) {
    const r = identicalConsec[0];
    cards.push({
      id: "identical-consec",
      tag: "Deja Vu Knock",
      icon: "🪞",
      color: "#a855f7",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.runs} (${r.balls}b) × 2`,
      detail: `Scored the exact same ${r.runs} runs off ${r.balls} balls in back-to-back IPL matches.`,
    });
  }

  if (longestGap[0]) {
    const r = longestGap[0];
    const yrs = (r.gapDays / 365.25).toFixed(1);
    cards.push({
      id: "longest-gap",
      tag: "Longest Comeback",
      icon: "⏳",
      color: "#38bdf8",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.gapDays.toLocaleString()} Days`,
      detail: `Waited ${yrs} years (${r.fromYear} → ${r.toYear}) between two IPL appearances.`,
    });
  }

  if (sameDatePotm[0]) {
    const r = sameDatePotm[0];
    const monthName = new Date(2020, r.month - 1, r.day).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
    cards.push({
      id: "same-date-potm",
      tag: "Calendar Curse / Charm",
      icon: "📅",
      color: "#f59e0b",
      headline: r.name,
      stat: `${r.awards}× on ${monthName}`,
      detail: `Won Player of the Match on ${monthName} across different IPL seasons (${r.years}).`,
    });
  }

  if (mostRunsNoSix[0]) {
    const r = mostRunsNoSix[0];
    cards.push({
      id: "no-six-runs",
      tag: "Zero-Six Club",
      icon: "🧱",
      color: "#10b981",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.runs} Runs, 0 Sixes`,
      detail: `Scored ${r.runs} IPL runs across ${r.matches} matches without ever clearing the rope.`,
    });
  }

  if (moreSixesThanFours[0]) {
    const r = moreSixesThanFours[0];
    cards.push({
      id: "more-sixes-fours",
      tag: "Aerial Assassin",
      icon: "🚀",
      color: "#ef4444",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.sixes}×6 vs ${r.fours}×4`,
      detail: `Hit ${r.sixes - r.fours} more career sixes than fours (${r.runs} total runs).`,
    });
  }

  if (debutHighScore[0]) {
    const r = debutHighScore[0];
    cards.push({
      id: "debut-peak",
      tag: "Debut Supernova",
      icon: "🌠",
      color: "#ec4899",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.runs}* (${r.balls}b) on Debut`,
      detail: `Career-best IPL score came in his very first match (${r.season}) across ${r.totalMatches} games.`,
    });
  }

  if (mostFranchises[0]) {
    const r = mostFranchises[0];
    cards.push({
      id: "most-franchises",
      tag: "Ultimate Journeyman",
      icon: "🧳",
      color: "#6366f1",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.teamsCount} Franchises`,
      detail: `Represented ${r.teams} across his IPL career.`,
    });
  }

  if (neverFacedBall[0]) {
    const r = neverFacedBall[0];
    cards.push({
      id: "never-faced-ball",
      tag: "Pure Specialist",
      icon: "🧤",
      color: "#14b8a6",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.matches} Matches, 0 Balls`,
      detail: `Played ${r.matches} IPL matches (${r.wickets} wkts) without ever facing a single delivery.`,
    });
  }

  if (consecGoldenDucks[0]) {
    const r = consecGoldenDucks[0];
    cards.push({
      id: "consec-golden-ducks",
      tag: "Double Golden Duck",
      icon: "🦆",
      color: "#f43f5e",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.streaks}× Back-to-Back`,
      detail: `Dismissed first-ball for 0 in consecutive IPL matches (${r.streaks} time${r.streaks > 1 ? "s" : ""}).`,
    });
  }

  if (oneMatchWonder[0]) {
    const r = oneMatchWonder[0];
    cards.push({
      id: "one-match-wonder",
      tag: "One-Match Wonder",
      icon: "🦄",
      color: "#c084fc",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.runs} (${r.balls}b) in 1 Match`,
      detail: `Played just a single IPL match (${r.season}) and top-scored with ${r.runs} runs.`,
    });
  }

  if (multiTeamChamp[0]) {
    const r = multiTeamChamp[0];
    cards.push({
      id: "multi-team-champ",
      tag: "Trophy Magnet",
      icon: "🏆",
      color: "#fbbf24",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.titles} Franchises`,
      detail: `Won IPL championships across ${r.titles} different teams (${r.teams}).`,
    });
  }

  if (finalsNoTitle[0]) {
    const r = finalsNoTitle[0];
    cards.push({
      id: "finals-no-title",
      tag: "So Close, Yet So Far",
      icon: "💔",
      color: "#fb7185",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.finalsLost} Finals, 0 Titles`,
      detail: `Reached ${r.finalsLost} IPL Finals in his career without ever lifting the trophy.`,
    });
  }

  if (tiedMatchesCount[0] && tiedMatchesCount[0].ties > 0) {
    const r = tiedMatchesCount[0];
    cards.push({
      id: "tied-totals",
      tag: "Deadlock Club",
      icon: "⚖️",
      color: "#eab308",
      headline: "Identical Innings Totals",
      stat: `${r.ties} Tied Thrillers`,
      detail: `${r.ties} IPL matches ended with identical 1st & 2nd innings totals (latest in ${r.latestSeason}).`,
    });
  }

  if (neverWonAtVenue[0]) {
    const r = neverWonAtVenue[0];
    cards.push({
      id: "never-won-venue",
      tag: "Cursed Ground",
      icon: "🏟️",
      color: "#f97316",
      playerId: r.playerId,
      headline: r.name,
      stat: `0 Wins in ${r.matches} Games`,
      detail: `Played ${r.matches} IPL matches at ${r.venue} without ever finishing on the winning side.`,
    });
  }

  if (neverLostVsTeam[0]) {
    const r = neverLostVsTeam[0];
    cards.push({
      id: "never-lost-opponent",
      tag: "Unbeaten Streak",
      icon: "🛡️",
      color: "#22c55e",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.matches}-0 vs ${r.opponent}`,
      detail: `Played ${r.matches} IPL matches against ${r.opponent} and never lost a single one.`,
    });
  }

  if (consecIdenticalRuns[0]) {
    const r = consecIdenticalRuns[0];
    cards.push({
      id: "consec-identical-runs",
      tag: "Hat-Trick of Twins",
      icon: "🔁",
      color: "#8b5cf6",
      playerId: r.playerId,
      headline: r.name,
      stat: `${r.runs} × 3 Innings`,
      detail: `Scored ${r.runs} runs in 3 consecutive IPL innings in a row.`,
    });
  }

  return cards;
}
