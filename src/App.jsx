import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pencil,
  Play,
  FastForward,
  RotateCcw,
  Palette,
  Smartphone
} from 'lucide-react';
import { SPORTS, getStandaloneSportId } from './data/sportsConfig.js';
import {
  createInitialSaveState,
  calculateTeamOvr,
  computeCardOvr,
  openPack,
  createDailyBowlLeague,
  TIER_META
} from './engine/cardFactory.js';
import { simulateMatch } from './engine/matchSimulator.js';
import { BigWinBobblePlayer } from './components/BigWinAvatar.jsx';
import { PlayerCard } from './components/PlayerCard.jsx';
import { PackShopView } from './components/PackShopModal.jsx';
import { LiveMatchModal } from './components/LiveMatchStage.jsx';
import { MobileConnectModal } from './components/MobileConnectModal.jsx';
import { migrateRenamedNames } from './data/legendRenames.js';
import { isSoundEnabled, setSoundEnabled, playCoinSfx } from './utils/soundFx.js';

const SAVE_KEY = 'big_win_dynasty_4sport_save_v2';

const UNIFORM_PRESETS = [
  { name: 'Crimson Red', primary: '#dc2626', secondary: '#fbbf24' },
  { name: 'Emerald Gold', primary: '#16a34a', secondary: '#facc15' },
  { name: 'Royal White', primary: '#2563eb', secondary: '#ffffff' },
  { name: 'Laker Purple', primary: '#7e22ce', secondary: '#fde047' },
  { name: 'Blaze Navy', primary: '#0f172a', secondary: '#f97316' },
  { name: 'Aqua Frost', primary: '#0891b2', secondary: '#a5f3fc' }
];

export function App() {
  const lockedSportId = getStandaloneSportId();

  const [save, setSave] = useState(() => {
    try {
      const raw =
        localStorage.getItem(SAVE_KEY) || localStorage.getItem('big_win_dynasty_4sport_save_v1');
      if (raw) {
        const parsed = migrateRenamedNames(JSON.parse(raw));
        return {
          uniformIdx: 0,
          ...parsed,
          activeSport: lockedSportId || parsed.activeSport || 'football'
        };
      }
    } catch {}
    const init = createInitialSaveState();
    return {
      ...init,
      uniformIdx: 0,
      activeSport: lockedSportId || 'football'
    };
  });

  const [tab, setTab] = useState('hub'); // 'hub' | 'roster' | 'packs' | 'standings'
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [preMatchSetup, setPreMatchSetup] = useState(null);
  const [activeMatch, setActiveMatch] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameTeamModal, setRenameTeamModal] = useState(false);
  const [teamNameDraft, setTeamNameDraft] = useState('');
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {}
  }, [save]);

  useEffect(() => {
    window.__bigWinHandleBack = () => {
      if (mobileModalOpen) { setMobileModalOpen(false); return true; }
      if (renameTeamModal) { setRenameTeamModal(false); return true; }
      if (renameTarget) { setRenameTarget(null); return true; }
      if (preMatchSetup) { setPreMatchSetup(null); return true; }
      if (tab !== 'hub') { setTab('hub'); return true; }
      return false;
    };
    return () => {
      delete window.__bigWinHandleBack;
    };
  }, [mobileModalOpen, renameTeamModal, renameTarget, preMatchSetup, tab]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  }

  // Pure Single-Sport Game Resolution
  const activeSport = lockedSportId || save.activeSport || 'football';
  const sport = SPORTS[activeSport];
  const franchise = save.franchises[activeSport];
  const teamOvr = calculateTeamOvr(franchise);
  const sportHofList = (save.hallOfFame || []).filter((h) => h.sportId === activeSport);
  const hofBonusOvr = Math.floor(sportHofList.length / 2);
  const teamColors = UNIFORM_PRESETS[save.uniformIdx || 0] || UNIFORM_PRESETS[0];

  useEffect(() => {
    if (sport?.gameTitle) {
      document.title = sport.gameTitle;
    }
  }, [sport]);

  const starters = sport.positions.map((pos) =>
    franchise.roster.find((c) => c.id === franchise.lineup[pos])
  );
  const expiredStarterCount = starters.filter((s) => s && s.gamesLeft <= 0).length;

  function cycleUniform() {
    setSave((prev) => ({
      ...prev,
      uniformIdx: ((prev.uniformIdx || 0) + 1) % UNIFORM_PRESETS.length
    }));
  }

  function toggleImpactSelect(instanceId) {
    setSave((prev) => {
      const fr = prev.franchises[activeSport];
      const exists = fr.selectedImpactIds.includes(instanceId);
      const nextSelected = exists
        ? fr.selectedImpactIds.filter((x) => x !== instanceId)
        : [...fr.selectedImpactIds, instanceId].slice(-3);
      return {
        ...prev,
        franchises: {
          ...prev.franchises,
          [activeSport]: { ...fr, selectedImpactIds: nextSelected }
        }
      };
    });
  }

  function startSimulatedMatch(instant = false) {
    if (!preMatchSetup) return;
    const { opponentName, opponentOvr, mode } = preMatchSetup;
    const equippedImpacts = franchise.impactDeck.filter((imp) =>
      franchise.selectedImpactIds.includes(imp.instanceId)
    );
    const result = simulateMatch({
      sportId: activeSport,
      franchise,
      opponentName,
      opponentOvr,
      equippedImpacts,
      hofBonusOvr
    });
    setPreMatchSetup(null);
    setActiveMatch({ result, instant, mode, equippedImpacts });
  }

  function handleFinishMatch(matchResult) {
    const ctx = activeMatch;
    setActiveMatch(null);
    playCoinSfx();

    const sId = matchResult.sportId;
    const sp = SPORTS[sId];
    const currentFr = save.franchises[sId];
    const nextBowl = { ...currentFr.dailyBowl, teams: currentFr.dailyBowl.teams.map((t) => ({ ...t })) };
    let bowlBonusCoins = 0;
    let bowlBonusBucks = 0;
    let newTrophy = 0;
    let bowlNotice = null;

    if (ctx?.mode === 'bowl' && nextBowl.gamesPlayed < nextBowl.maxGames) {
      nextBowl.gamesPlayed += 1;
      const uRow = nextBowl.teams.find((t) => t.isUser);
      if (uRow) {
        if (matchResult.userWon) {
          uRow.wins += 1;
          uRow.pts += 3;
        } else {
          uRow.losses += 1;
        }
        uRow.pf += matchResult.finalUserScore;
        uRow.pa += matchResult.finalOppScore;
        uRow.ovr = matchResult.userOvr;
      }

      const rivals = nextBowl.teams.filter((t) => !t.isUser);
      for (let i = 0; i < rivals.length; i += 2) {
        const a = rivals[i];
        const b = rivals[i + 1];
        if (!a || !b) continue;
        const aWin = Math.random() < 0.5 + (a.ovr - b.ovr) * 0.015;
        const hi = sp.id === 'basketball' ? 106 : sp.id === 'football' ? 27 : 4;
        const lo = sp.id === 'basketball' ? 98 : sp.id === 'football' ? 20 : 2;
        if (aWin) {
          a.wins += 1; a.pts += 3; a.pf += hi; a.pa += lo;
          b.losses += 1; b.pf += lo; b.pa += hi;
        } else {
          b.wins += 1; b.pts += 3; b.pf += hi; b.pa += lo;
          a.losses += 1; a.pf += lo; a.pa += hi;
        }
      }
      nextBowl.teams.sort((a, b) => b.pts - a.pts || (b.pf - b.pa) - (a.pf - a.pa));

      if (nextBowl.gamesPlayed >= nextBowl.maxGames && !nextBowl.completedRewardClaimed) {
        nextBowl.completedRewardClaimed = true;
        const rank = nextBowl.teams.findIndex((t) => t.isUser) + 1;
        if (rank === 1) {
          bowlBonusCoins = 3000;
          bowlBonusBucks = 65;
          newTrophy = 1;
          bowlNotice = `🏆 ${sp.gameTitle} CROWN CUP CHAMPION! +3,000 Coins & +65 Crown Gems!`;
        } else if (rank <= 3) {
          bowlBonusCoins = 1400;
          bowlBonusBucks = 28;
          bowlNotice = `🥈 Daily Crown Cup #${rank} Finish! +1,400 Coins & +28 Crown Gems!`;
        } else {
          bowlBonusCoins = 600;
          bowlBonusBucks = 12;
        }
      }
    }

    setSave((prev) => {
      const fr = prev.franchises[sId];
      const starterIds = new Set(Object.values(fr.lineup));
      const updatedRoster = fr.roster.map((plr) =>
        starterIds.has(plr.id)
          ? { ...plr, gamesLeft: Math.max(0, plr.gamesLeft - 1), careerGames: (plr.careerGames || 0) + 1 }
          : plr
      );

      let nextImpactDeck = [...fr.impactDeck];
      if (nextImpactDeck.length > 4 && fr.selectedImpactIds[0]) {
        nextImpactDeck = nextImpactDeck.filter((i) => i.instanceId !== fr.selectedImpactIds[0]);
      }
      const validSelected = fr.selectedImpactIds.filter((id) =>
        nextImpactDeck.some((i) => i.instanceId === id)
      );

      const hofMult = 1 + sportHofList.length * 0.03;
      const earnedCoins = Math.round((matchResult.userWon ? 650 : 260) * hofMult) + bowlBonusCoins;
      const earnedBucks = (matchResult.userWon ? 12 : 4) + bowlBonusBucks;
      const nextXp = prev.gmXp + (matchResult.userWon ? 45 : 20);

      return {
        ...prev,
        coins: prev.coins + earnedCoins,
        bigBucks: prev.bigBucks + earnedBucks,
        gmXp: nextXp,
        gmLevel: Math.floor(nextXp / 150) + 1,
        franchises: {
          ...prev.franchises,
          [sId]: {
            ...fr,
            roster: updatedRoster,
            impactDeck: nextImpactDeck,
            selectedImpactIds: validSelected,
            dailyBowl: nextBowl,
            trophies: fr.trophies + newTrophy,
            record: {
              wins: fr.record.wins + (matchResult.userWon ? 1 : 0),
              losses: fr.record.losses + (matchResult.userWon ? 0 : 1)
            }
          }
        }
      };
    });

    if (bowlNotice) {
      setTimeout(() => notify(bowlNotice), 250);
    }
  }

  function handleEquipStarter(card) {
    setSave((prev) => {
      const fr = prev.franchises[card.sportId];
      return {
        ...prev,
        franchises: {
          ...prev.franchises,
          [card.sportId]: { ...fr, lineup: { ...fr.lineup, [card.pos]: card.id } }
        }
      };
    });
    notify(`${card.name} is now starting at ${card.pos}!`);
  }

  function handleBoostCard(card) {
    if (save.boosts <= 0 || card.boostApplied >= card.boostCap) return;
    playCoinSfx();
    setSave((prev) => {
      const fr = prev.franchises[card.sportId];
      return {
        ...prev,
        boosts: prev.boosts - 1,
        franchises: {
          ...prev.franchises,
          [card.sportId]: {
            ...fr,
            roster: fr.roster.map((c) => {
              if (c.id !== card.id) return c;
              const next = {
                ...c,
                stats: c.stats.map((v) => Math.min(99, v + 1)),
                boostApplied: c.boostApplied + 1
              };
              next.ovr = computeCardOvr(next);
              return next;
            })
          }
        }
      };
    });
    notify(`⚡ Boosted ${card.name}!`);
  }

  function handleResignCard(card) {
    if (save.contracts <= 0 || card.resignsLeft <= 0) return;
    playCoinSfx();
    setSave((prev) => {
      const fr = prev.franchises[card.sportId];
      return {
        ...prev,
        contracts: prev.contracts - 1,
        franchises: {
          ...prev.franchises,
          [card.sportId]: {
            ...fr,
            roster: fr.roster.map((c) => {
              if (c.id !== card.id) return c;
              const next = {
                ...c,
                gamesLeft: c.contractLen,
                resignsLeft: c.resignsLeft - 1,
                vetBonus: Math.min(3, (c.vetBonus || 0) + 1)
              };
              next.ovr = computeCardOvr(next);
              return next;
            })
          }
        }
      };
    });
    notify(`🎟️ Re-signed ${card.name} for ${card.contractLen} games!`);
  }

  function handleSignAllExpired() {
    let signed = 0;
    setSave((prev) => {
      let avail = prev.contracts;
      const fr = prev.franchises[activeSport];
      const nextRoster = fr.roster.map((c) => {
        if (c.gamesLeft <= 0 && c.resignsLeft > 0 && avail > 0) {
          avail--;
          signed++;
          const next = {
            ...c,
            gamesLeft: c.contractLen,
            resignsLeft: c.resignsLeft - 1,
            vetBonus: Math.min(3, (c.vetBonus || 0) + 1)
          };
          next.ovr = computeCardOvr(next);
          return next;
        }
        return c;
      });
      return {
        ...prev,
        contracts: avail,
        franchises: {
          ...prev.franchises,
          [activeSport]: { ...fr, roster: nextRoster }
        }
      };
    });
    if (signed > 0) {
      playCoinSfx();
      notify(`🎟️ Signed ${signed} expired player(s)!`);
    }
  }

  function handleRetireOrSell(card) {
    const isHof = card.ovr >= 78 || card.isLegend;
    const bucks = card.isLegend ? 45 : 18;
    const cGain = TIER_META[card.tier]?.sellCoins || 120;
    playCoinSfx();
    setSave((prev) => {
      const fr = prev.franchises[card.sportId];
      const rem = fr.roster.filter((c) => c.id !== card.id);
      const nextLineup = { ...fr.lineup };
      if (nextLineup[card.pos] === card.id) {
        nextLineup[card.pos] = rem.find((r) => r.pos === card.pos)?.id || null;
      }
      if (isHof) {
        return {
          ...prev,
          bigBucks: prev.bigBucks + bucks,
          hallOfFame: [
            { id: card.id, name: card.name, jersey: card.jersey, pos: card.pos, ovr: card.ovr, sportId: card.sportId },
            ...(prev.hallOfFame || [])
          ],
          franchises: { ...prev.franchises, [card.sportId]: { ...fr, roster: rem, lineup: nextLineup } }
        };
      }
      return {
        ...prev,
        coins: prev.coins + cGain,
        franchises: { ...prev.franchises, [card.sportId]: { ...fr, roster: rem, lineup: nextLineup } }
      };
    });
    if (isHof) {
      notify(`🏛️ ${card.name} retired into Hall of Fame! (+${bucks} Crown Gems!)`);
    } else {
      notify(`Traded in ${card.name} for +${cGain} Coins.`);
    }
  }

  function handleBuyPack(pack, currency) {
    if (currency === 'coins' && save.coins < pack.costCoins) return null;
    if (currency === 'bucks' && save.bigBucks < pack.costBucks) return null;
    const pulled = openPack(pack, activeSport, save);

    setSave((prev) => {
      const nextFr = { ...prev.franchises };
      let addC = 0;
      let addB = 0;
      for (const item of pulled) {
        if (item.kind === 'player') {
          const fr = nextFr[item.card.sportId];
          const nextRoster = [item.card, ...fr.roster];
          const curSt = fr.roster.find((c) => c.id === fr.lineup[item.card.pos]);
          const nextLineup = { ...fr.lineup };
          if (!curSt || item.card.ovr > curSt.ovr) nextLineup[item.card.pos] = item.card.id;
          nextFr[item.card.sportId] = { ...fr, roster: nextRoster, lineup: nextLineup };
        } else if (item.kind === 'impact') {
          const fr = nextFr[item.sportId];
          nextFr[item.sportId] = { ...fr, impactDeck: [item.impact, ...fr.impactDeck] };
        } else if (item.kind === 'contract') addC += item.qty;
        else if (item.kind === 'boost') addB += item.qty;
      }
      return {
        ...prev,
        coins: currency === 'coins' ? prev.coins - pack.costCoins : prev.coins,
        bigBucks: currency === 'bucks' ? prev.bigBucks - pack.costBucks : prev.bigBucks,
        contracts: prev.contracts + addC,
        boosts: prev.boosts + addB,
        franchises: nextFr
      };
    });
    return pulled;
  }

  function handleBuySupply(kind) {
    playCoinSfx();
    if (kind === 'contracts' && save.coins >= 500) {
      setSave((p) => ({ ...p, coins: p.coins - 500, contracts: p.contracts + 3 }));
      notify('🎟️ +3 Contract Cards added!');
    } else if (kind === 'boosts' && save.coins >= 600) {
      setSave((p) => ({ ...p, coins: p.coins - 600, boosts: p.boosts + 3 }));
      notify('⚡ +3 Skill Boosts added!');
    }
  }

  function handleNewDailyBowlSeason() {
    setSave((prev) => {
      const fr = prev.franchises[activeSport];
      const fresh = createDailyBowlLeague(activeSport, fr.teamName, calculateTeamOvr(fr));
      fresh.seasonNumber = (fr.dailyBowl?.seasonNumber || 1) + 1;
      return {
        ...prev,
        franchises: { ...prev.franchises, [activeSport]: { ...fr, dailyBowl: fresh } }
      };
    });
    notify('🏆 Entered a new 9-Team Daily Crown Cup!');
  }

  const bowlRivals = franchise.dailyBowl.teams.filter((t) => !t.isUser);
  const nextBowlRival = bowlRivals[franchise.dailyBowl.gamesPlayed % bowlRivals.length];

  const surfaceGradient =
    activeSport === 'football'
      ? 'from-[#15803d] via-[#166534] to-[#14532d]'
      : activeSport === 'basketball'
        ? 'from-[#d97706] via-[#b45309] to-[#78350f]'
        : activeSport === 'hockey'
          ? 'from-[#bae6fd] via-[#e0f2fe] to-[#93c5fd]'
          : 'from-[#16a34a] via-[#b45309] to-[#15803d]';

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#eef2f6] text-slate-900">
      {/* CRISP HIGH-CONTRAST SINGLE-SPORT TOP BAR */}
      <header className="bg-slate-900 text-white border-b-4 border-amber-400 px-3 sm:px-4 pb-2.5 safe-top shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 sm:gap-3 flex-wrap">
          {/* Sport Game Crest + Team Name */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="px-3 py-1.5 rounded-xl bg-amber-300 text-slate-950 shadow-sm shrink-0 flex items-center gap-1.5">
              <span className="text-lg">{sport.emoji}</span>
              <span className="font-bigwin text-sm sm:text-lg tracking-tight">{sport.gameTitle}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bigwin text-base sm:text-xl text-white truncate max-w-44 sm:max-w-none">
                  {franchise.teamName}
                </span>
                <button
                  onClick={() => {
                    setTeamNameDraft(franchise.teamName);
                    setRenameTeamModal(true);
                  }}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
                  title="Rename Team"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <span>★ {teamOvr} OVR</span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-300">GM LVL {save.gmLevel}</span>
              </div>
            </div>
          </div>

          {/* COINS & GREEN CROWN GEMS CURRENCY STACKS + S25 ULTRA BUTTON */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setTab('packs')}
              className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl bg-amber-300 text-slate-950 font-bigwin text-xs sm:text-sm flex items-center gap-1 cursor-pointer shadow-sm"
            >
              <span>🪙</span> {save.coins.toLocaleString()}
            </button>
            <button
              onClick={() => setTab('packs')}
              className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl bg-emerald-300 text-slate-950 font-bigwin text-xs sm:text-sm flex items-center gap-1 cursor-pointer shadow-sm"
            >
              <span>💎</span> {save.bigBucks.toLocaleString()}
            </button>
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white">
              <span title="Contract Cards">🎟️ {save.contracts}</span>
              <span className="text-slate-500">|</span>
              <span title="Skill Boost Cards">⚡ {save.boosts}</span>
            </div>
            <button
              onClick={() => setMobileModalOpen(true)}
              className="bw-btn bw-btn-green px-2.5 py-1.5 font-bigwin text-xs flex items-center gap-1"
              title="Install All 4 Separate Crown League APKs on Samsung Galaxy S25 Ultra"
            >
              <Smartphone className="w-4 h-4" />
              <span className="hidden sm:inline">4 APKs</span>
            </button>
            <button
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                setSoundEnabled(next);
              }}
              className="bw-btn bw-btn-blue p-2"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* MAIN STADIUM STAGE */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {/* TAB 1: LOCKER-ROOM / STADIUM SHOWCASE HUB */}
        {tab === 'hub' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left 8 Cols: Full-Body Bobble-Head Starting 5 Standing on the Stadium Surface */}
            <div className="lg:col-span-8 bw-panel overflow-hidden flex flex-col justify-between">
              <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="font-bigwin text-xl text-slate-950">
                    {sport.emoji} {sport.gameTitle} — STARTING LINEUP
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {expiredStarterCount > 0 && save.contracts > 0 && (
                    <button
                      onClick={handleSignAllExpired}
                      className="bw-btn bw-btn-gold px-3 py-1.5 font-bigwin text-xs"
                    >
                      🎟️ RE-SIGN EXPIRED ({expiredStarterCount})
                    </button>
                  )}
                  <button
                    onClick={cycleUniform}
                    className="bw-btn bw-btn-blue px-3 py-1.5 font-bigwin text-xs inline-flex items-center gap-1"
                  >
                    <Palette className="w-3.5 h-3.5" /> JERSEY COLORS
                  </button>
                </div>
              </div>

              {/* Stadium Field / Court / Ice / Diamond Showcase */}
              <div
                className={`relative flex-1 bg-gradient-to-b ${surfaceGradient} px-4 py-8 flex flex-col justify-center items-center min-h-[340px]`}
              >
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 w-full max-w-3xl items-end justify-items-center">
                  {sport.positions.map((pos, idx) => {
                    const plr = starters[idx];
                    if (!plr) return null;
                    const expired = plr.gamesLeft <= 0;
                    return (
                      <button
                        key={pos}
                        onClick={() => setTab('roster')}
                        className="group flex flex-col items-center cursor-pointer relative"
                      >
                        {expired && (
                          <span className="mb-1 px-2.5 py-0.5 rounded-full bg-rose-700 border border-white font-bigwin text-[11px] text-white shadow">
                            ! NO CONTRACT
                          </span>
                        )}
                        <BigWinBobblePlayer
                          card={plr}
                          primaryColor={teamColors.primary}
                          secondaryColor={teamColors.secondary}
                          size="lg"
                          animate
                        />
                        <div className="mt-1.5 px-3 py-1 rounded-xl bg-white text-slate-950 border-2 border-slate-900 text-center shadow-md group-hover:scale-105 transition">
                          <div className="font-bigwin text-xs text-slate-950 truncate max-w-28">
                            {plr.name}
                          </div>
                          <div className="text-[11px] font-bold text-slate-700">
                            {pos} • <span className="text-amber-700">★ {plr.ovr}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Team Skill Summary Strip */}
              <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between flex-wrap gap-3 text-xs sm:text-sm font-bold text-slate-700">
                <span>
                  RECORD: <strong className="text-emerald-700">{franchise.record.wins}W - {franchise.record.losses}L</strong>
                </span>
                <span>
                  TROPHIES: <strong className="text-amber-700">🏆 {franchise.trophies}</strong>
                </span>
                <button
                  onClick={() => setTab('roster')}
                  className="text-emerald-800 hover:underline font-bigwin text-sm cursor-pointer"
                >
                  EDIT LINEUP &amp; BOOST CARDS ▶
                </button>
              </div>
            </div>

            {/* Right 4 Cols: PLAY Buttons + Daily Crown Cup Card */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-4">
              {/* DAILY CROWN CUP CARD */}
              <div className="bw-panel p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-amber-300 text-slate-950 font-bigwin text-xs">
                    🏆 DAILY CROWN CUP
                  </span>
                  <span className="font-bigwin text-xs text-slate-600">
                    GAME {Math.min(12, franchise.dailyBowl.gamesPlayed + 1)} / 12
                  </span>
                </div>

                {franchise.dailyBowl.gamesPlayed < franchise.dailyBowl.maxGames ? (
                  <>
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-center space-y-1">
                      <div className="text-xs font-bold text-slate-500 uppercase">NEXT LEAGUE RIVAL</div>
                      <div className="font-bigwin text-2xl text-slate-950">
                        {nextBowlRival.name}
                      </div>
                      <div className="font-bigwin text-sm text-amber-700">
                        ★ {nextBowlRival.ovr} OVR
                      </div>
                    </div>

                    <button
                      onClick={() =>
                        setPreMatchSetup({
                          opponentName: nextBowlRival.name,
                          opponentOvr: nextBowlRival.ovr,
                          mode: 'bowl'
                        })
                      }
                      className="w-full bw-btn bw-btn-green py-4 px-5 font-bigwin text-xl sm:text-2xl flex items-center justify-center gap-2"
                    >
                      <Play className="w-6 h-6 fill-current" /> PLAY CROWN CUP
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleNewDailyBowlSeason}
                    className="w-full bw-btn bw-btn-gold py-4 px-5 font-bigwin text-xl flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" /> NEW 12-GAME CROWN CUP
                  </button>
                )}

                <button
                  onClick={() =>
                    setPreMatchSetup({
                      opponentName: `${sport.rivals[Math.floor(Math.random() * sport.rivals.length)]}`,
                      opponentOvr: Math.max(60, teamOvr - 1),
                      mode: 'quick'
                    })
                  }
                  className="w-full bw-btn bw-btn-blue py-3 px-4 font-bigwin text-base sm:text-lg"
                >
                  ⚡ PLAY EXHIBITION GAME
                </button>
              </div>

              {/* GET CARD PACKS PROMO BOX */}
              <div className="bw-panel p-5 bg-amber-50/70 space-y-3 text-center">
                <div className="font-bigwin text-xl text-slate-950">
                  🃏 OPEN {sport.shortName.toUpperCase()} PACKS
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-700">
                  Pull Gold All-Stars, HOF Legends, Contracts &amp; {sport.shortName} Clutch Cards!
                </p>
                <button
                  onClick={() => setTab('packs')}
                  className="w-full bw-btn bw-btn-gold py-3 font-bigwin text-base sm:text-lg"
                >
                  OPEN PACK SHOP
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY TEAM ROSTER, RENAMING, BOOSTS & CONTRACTS */}
        {tab === 'roster' && (
          <div className="space-y-6">
            <div className="bw-panel p-4 sm:p-5 flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="font-bigwin text-2xl text-slate-950">
                  {sport.emoji} {franchise.teamName} — MY TEAM CARDS
                </h2>
                <p className="text-sm font-medium text-slate-600">
                  Tap ✏️ on any card to rename players! Spend ⚡ Boosts &amp; 🎟️ Contracts below.
                </p>
              </div>
              <div className="flex gap-2">
                <span className="px-3.5 py-1.5 rounded-xl bg-amber-100 border border-amber-300 font-bigwin text-sm text-amber-950">
                  🎟️ {save.contracts} CONTRACTS
                </span>
                <span className="px-3.5 py-1.5 rounded-xl bg-sky-100 border border-sky-300 font-bigwin text-sm text-sky-950">
                  ⚡ {save.boosts} BOOSTS
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {sport.positions.map((pos, idx) => {
                const starter = starters[idx];
                if (!starter) return null;
                return (
                  <PlayerCard
                    key={starter.id}
                    card={starter}
                    teamColors={teamColors}
                    isStarter
                    canBoost={save.boosts > 0}
                    canResign={save.contracts > 0}
                    onRename={(c) => setRenameTarget({ card: c, name: c.name, jersey: c.jersey })}
                    onBoost={handleBoostCard}
                    onResign={handleResignCard}
                    onRetireOrSell={handleRetireOrSell}
                  />
                );
              })}
            </div>

            <div className="space-y-3 pt-2">
              <h3 className="font-bigwin text-xl text-slate-900">
                BENCH &amp; RESERVE CARDS
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {franchise.roster
                  .filter((c) => !Object.values(franchise.lineup).includes(c.id))
                  .sort((a, b) => b.ovr - a.ovr)
                  .map((card) => (
                    <PlayerCard
                      key={card.id}
                      card={card}
                      teamColors={teamColors}
                      isStarter={false}
                      canBoost={save.boosts > 0}
                      canResign={save.contracts > 0}
                      onEquip={handleEquipStarter}
                      onRename={(c) => setRenameTarget({ card: c, name: c.name, jersey: c.jersey })}
                      onBoost={handleBoostCard}
                      onResign={handleResignCard}
                      onRetireOrSell={handleRetireOrSell}
                    />
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SINGLE-SPORT PACK SHOP */}
        {tab === 'packs' && (
          <PackShopView
            save={save}
            activeSport={activeSport}
            teamColors={teamColors}
            onBuyPack={handleBuyPack}
            onBuySupply={handleBuySupply}
          />
        )}

        {/* TAB 4: 9-TEAM DAILY CROWN CUP STANDINGS & HALL OF FAME */}
        {tab === 'standings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bw-panel overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-white flex items-center justify-between">
                <h2 className="font-bigwin text-xl sm:text-2xl text-slate-950">
                  🏆 {sport.gameTitle} — DAILY CROWN CUP (9 TEAMS)
                </h2>
                <span className="px-3 py-1 rounded-full bg-slate-100 font-bigwin text-xs text-slate-700">
                  {franchise.dailyBowl.gamesPlayed} / 12 GAMES
                </span>
              </div>
              <table className="w-full text-sm text-left text-slate-900">
                <thead className="bg-slate-100 border-b border-slate-200 font-bigwin text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">RANK</th>
                    <th className="px-3 py-3">TEAM</th>
                    <th className="px-3 py-3">OVR</th>
                    <th className="px-3 py-3">W-L</th>
                    <th className="px-4 py-3 text-right">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-semibold">
                  {franchise.dailyBowl.teams.map((t, idx) => (
                    <tr
                      key={t.id}
                      className={t.isUser ? 'bg-amber-100 text-slate-950 font-bold' : 'bg-white text-slate-800'}
                    >
                      <td className="px-4 py-2.5 font-bigwin text-slate-950">#{idx + 1}</td>
                      <td className="px-3 py-2.5">{t.isUser ? `⭐ ${t.name}` : t.name}</td>
                      <td className="px-3 py-2.5 text-amber-800 font-bold">★ {t.ovr}</td>
                      <td className="px-3 py-2.5">{t.wins}-{t.losses}</td>
                      <td className="px-4 py-2.5 text-right font-bigwin text-lg text-slate-950">{t.pts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 bw-panel p-5 space-y-4">
              <h3 className="font-bigwin text-2xl text-slate-950">
                🏛️ {sport.shortName.toUpperCase()} HALL OF FAME
              </h3>
              <p className="text-sm font-medium text-slate-600">
                Retiring 78+ OVR stars after their final contract awards Crown Gems &amp; permanent team bonuses (+{hofBonusOvr} OVR active).
              </p>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {sportHofList.length === 0 ? (
                  <div className="rounded-2xl bg-slate-100 border border-slate-200 p-6 text-center text-sm text-slate-600 font-semibold">
                    No retired {sport.shortName} legends yet — play seasons and induct retiring stars!
                  </div>
                ) : (
                  sportHofList.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bigwin text-base text-slate-950">{h.name} #{h.jersey}</div>
                        <div className="text-xs font-semibold text-slate-600">
                          {sport.emoji} {h.pos}
                        </div>
                      </div>
                      <span className="font-bigwin text-xl text-amber-700">★ {h.ovr}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* CRISP HIGH-CONTRAST 4-TAB SINGLE-SPORT BOTTOM NAVIGATION DOCK */}
      <footer className="bg-slate-900 border-t-4 border-amber-400 px-2.5 sm:px-4 pt-2.5 safe-bottom sticky bottom-0 z-30">
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-2 sm:gap-3">
          {[
            { id: 'hub', label: 'PLAY HUB', short: 'PLAY', emoji: sport.emoji },
            { id: 'roster', label: 'MY TEAM', short: 'TEAM', emoji: '👕' },
            { id: 'packs', label: 'CARD PACKS', short: 'PACKS', emoji: '🃏' },
            { id: 'standings', label: 'CROWN CUP', short: 'CUP', emoji: '🏆' }
          ].map((nav) => (
            <button
              key={nav.id}
              onClick={() => setTab(nav.id)}
              className={`bw-btn ${tab === nav.id ? 'bw-btn-gold' : 'bw-btn-blue'} py-2 sm:py-2.5 px-1 sm:px-2 font-bigwin text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5`}
            >
              <span className="text-base sm:text-lg leading-none">{nav.emoji}</span>
              <span className="sm:hidden">{nav.short}</span>
              <span className="hidden sm:inline">{nav.label}</span>
            </button>
          ))}
        </div>
      </footer>

      {/* SAMSUNG S25 ULTRA 4-GAME QR INSTALLER & SAVE SYNC MODAL */}
      {mobileModalOpen && (
        <MobileConnectModal
          save={save}
          activeSport={activeSport}
          onImportSave={(incoming) => setSave({ uniformIdx: 0, ...incoming, activeSport })}
          onClose={() => setMobileModalOpen(false)}
          onNotify={notify}
        />
      )}

      {/* PRE-GAME MATCHUP & 3 CLUTCH CARD PICKER MODAL */}
      {preMatchSetup && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bw-panel p-5 sm:p-6 space-y-5 my-auto">
            {/* VS Matchup Header */}
            <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between gap-3">
              <div className="text-left">
                <div className="text-xs font-bigwin text-amber-300">AWAY</div>
                <div className="font-bigwin text-lg sm:text-xl text-white">
                  {preMatchSetup.opponentName}
                </div>
                <div className="font-bigwin text-sm text-rose-300">
                  ★ {preMatchSetup.opponentOvr} OVR
                </div>
              </div>

              <div className="px-3 py-1 rounded-xl bg-amber-300 text-slate-950 font-bigwin text-xl">AT</div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs font-bigwin text-amber-300">YOU • HOME</div>
                  <div className="font-bigwin text-lg sm:text-xl text-white">
                    {franchise.teamName}
                  </div>
                  <div className="font-bigwin text-sm text-amber-300">★ {teamOvr} OVR</div>
                </div>
                {starters[0] && (
                  <BigWinBobblePlayer
                    card={starters[0]}
                    primaryColor={teamColors.primary}
                    secondaryColor={teamColors.secondary}
                    size="sm"
                  />
                )}
              </div>
            </div>

            {/* Pick Up to 3 CLUTCH CARDS */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bigwin text-lg sm:text-xl text-slate-950">
                  ⚡ EQUIP 3 CLUTCH CARDS FOR YOUR RIGHT SIDEBAR ({franchise.selectedImpactIds.length}/3)
                </span>
                <button
                  onClick={() => setPreMatchSetup(null)}
                  className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  ✕ Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-1">
                {franchise.impactDeck.map((imp) => {
                  const chosen = franchise.selectedImpactIds.includes(imp.instanceId);
                  return (
                    <button
                      key={imp.instanceId}
                      onClick={() => toggleImpactSelect(imp.instanceId)}
                      className={`rounded-2xl p-3 border-2 text-left transition cursor-pointer flex items-center gap-3 ${
                        chosen
                          ? 'bg-amber-200 text-slate-950 border-slate-900 shadow-md'
                          : 'bg-slate-50 text-slate-900 border-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span className="text-3xl">{imp.icon}</span>
                      <div className="min-w-0">
                        <div className="font-bigwin text-sm text-slate-950 truncate">{imp.name}</div>
                        <div className="text-xs font-medium text-slate-700 line-clamp-2">
                          {imp.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* WATCH GAME vs SIM GAME Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => startSimulatedMatch(false)}
                className="bw-btn bw-btn-green py-3.5 font-bigwin text-lg sm:text-xl flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" /> WATCH FULL BROADCAST
              </button>
              <button
                onClick={() => startSimulatedMatch(true)}
                className="bw-btn bw-btn-gold py-3.5 font-bigwin text-lg sm:text-xl flex items-center justify-center gap-2"
              >
                <FastForward className="w-5 h-5 fill-current" /> QUICK SIM RESULT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIVE 2.5D BOBBLE-HEAD STADIUM BROADCAST MODAL */}
      {activeMatch && (
        <LiveMatchModal
          matchResult={activeMatch.result}
          starters={starters}
          equippedImpacts={activeMatch.equippedImpacts}
          teamColors={teamColors}
          initialInstant={activeMatch.instant}
          onFinishMatch={handleFinishMatch}
        />
      )}

      {/* Rename Player Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renameTarget.name.trim()) return;
              const { card, name, jersey } = renameTarget;
              setSave((prev) => {
                const fr = prev.franchises[card.sportId];
                return {
                  ...prev,
                  franchises: {
                    ...prev.franchises,
                    [card.sportId]: {
                      ...fr,
                      roster: fr.roster.map((c) =>
                        c.id === card.id
                          ? { ...c, name: name.trim().slice(0, 22), jersey: Math.max(0, Math.min(99, Number(jersey) || 0)) }
                          : c
                      )
                    }
                  }
                };
              });
              setRenameTarget(null);
              notify('Saved custom player name!');
            }}
            className="w-full max-w-sm bw-panel p-5 space-y-4"
          >
            <h3 className="font-bigwin text-xl text-slate-950">NAME YOUR PLAYER</h3>
            <input
              type="text"
              value={renameTarget.name}
              onChange={(e) => setRenameTarget({ ...renameTarget, name: e.target.value })}
              className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-950"
            />
            <input
              type="number"
              min={0}
              max={99}
              value={renameTarget.jersey}
              onChange={(e) => setRenameTarget({ ...renameTarget, jersey: e.target.value })}
              className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="bw-btn bw-btn-red px-4 py-2 font-bigwin text-xs">
                CANCEL
              </button>
              <button type="submit" className="bw-btn bw-btn-green px-5 py-2 font-bigwin text-xs">
                SAVE
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Team Modal */}
      {renameTeamModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!teamNameDraft.trim()) return;
              setSave((prev) => {
                const fr = prev.franchises[activeSport];
                return {
                  ...prev,
                  franchises: {
                    ...prev.franchises,
                    [activeSport]: { ...fr, teamName: teamNameDraft.trim().slice(0, 24) }
                  }
                };
              });
              setRenameTeamModal(false);
            }}
            className="w-full max-w-sm bw-panel p-5 space-y-4"
          >
            <h3 className="font-bigwin text-xl text-slate-950">RENAME YOUR TEAM</h3>
            <input
              type="text"
              value={teamNameDraft}
              onChange={(e) => setTeamNameDraft(e.target.value)}
              className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTeamModal(false)} className="bw-btn bw-btn-red px-4 py-2 font-bigwin text-xs">
                CANCEL
              </button>
              <button type="submit" className="bw-btn bw-btn-green px-5 py-2 font-bigwin text-xs">
                SAVE
              </button>
            </div>
          </form>
        </div>
      )}

      {/* High-Contrast Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl bg-slate-950 text-white border-2 border-amber-400 font-bigwin text-sm shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
