import { SPORTS } from '../data/sportsConfig.js';
import { calculateTeamOvr } from './cardFactory.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getLineupPlayer(franchise, pos) {
  const card = franchise.roster.find((c) => c.id === franchise.lineup[pos]);
  if (card && card.gamesLeft > 0) return card;
  return {
    name: card ? `${card.name} (Sub)` : `Walk-On ${pos}`,
    jersey: card?.jersey || 99,
    pos,
    ovr: card ? Math.max(50, card.ovr - 18) : 52,
    isLegend: false
  };
}

function yardLabel(yard) {
  const y = clamp(Math.round(yard), 1, 99);
  if (y === 50) return '50 YD';
  return y < 50 ? `OWN ${y}` : `OPP ${100 - y}`;
}

function ordinalDown(d) {
  return d === 1 ? '1ST' : d === 2 ? '2ND' : d === 3 ? '3RD' : '4TH';
}

export function simulateMatch({
  sportId,
  franchise,
  opponentName,
  opponentOvr,
  equippedImpacts = [],
  hofBonusOvr = 0
}) {
  const sport = SPORTS[sportId];
  const baseUserOvr = calculateTeamOvr(franchise) + Math.min(4, hofBonusOvr);

  const rivalImpacts =
    opponentOvr >= 82
      ? [pick(sport.impacts), pick(sport.impacts)]
      : [pick(sport.impacts)];

  const impactTotalBonus = equippedImpacts.reduce((s, c) => s + (c.bonus || 6), 0) * 0.28;
  const rivalImpactBonus = rivalImpacts.reduce((s, c) => s + (c.bonus || 6), 0) * 0.22;

  const effUserOvr = baseUserOvr + impactTotalBonus;
  const effOppOvr = opponentOvr + rivalImpactBonus;
  const edge = (effUserOvr - effOppOvr) * 0.012;

  const posList = sport.positions;
  const stars = posList.map((p) => getLineupPlayer(franchise, p));
  const [star1, star2, star3, star4, star5] = stars;

  const mvpTracker = new Map();
  const creditStar = (plr, pts = 1) => {
    if (!plr?.id) return;
    mvpTracker.set(plr.id, (mvpTracker.get(plr.id) || 0) + pts);
  };

  let events = [];
  let userScore = 0;
  let oppScore = 0;
  let boxStats = [];

  // =========================================================================
  // 1. AMERICAN FOOTBALL — Routes, Caught/YAC, Drops, Breakups & Interceptions
  // =========================================================================
  if (sportId === 'football') {
    const totalPlays = 36;
    const impactMap = new Map();
    equippedImpacts.slice(0, 3).forEach((imp, idx) => {
      impactMap.set(5 + idx * 10 + randInt(0, 2), imp);
    });
    const oppImpactStep = randInt(13, 24);

    let poss = 'user';
    let ballYard = 25; // 0 = User Endzone (Left), 100 = Opp Endzone (Right)
    let down = 1;
    let toGo = 10;
    let needKickoff = true;

    let uComp = 0, uAtt = 0, uDrops = 0, uIntsThrown = 0, oComp = 0, oAtt = 0, oDrops = 0, oIntsThrown = 0;

    for (let step = 0; step < totalPlays; step++) {
      const period = Math.min(4, Math.floor((step / totalPlays) * 4) + 1);
      if (step === Math.floor(totalPlays / 2)) {
        needKickoff = true;
        poss = 'opp';
      }
      const remInQtr = 1 - (((step / totalPlays) * 4) % 1);
      const mins = Math.max(0, Math.floor(remInQtr * 15));
      const secs = randInt(4, 56);
      const clockText = `QTR ${period} • ${mins}:${String(secs).padStart(2, '0')}`;

      const userImp = impactMap.get(step) || null;
      const oppImp = !userImp && step === oppImpactStep ? rivalImpacts[0] : null;

      if (needKickoff && !userImp && !oppImp) {
        needKickoff = false;
        const retYards = randInt(22, 36);
        ballYard = poss === 'user' ? clamp(retYards, 20, 42) : clamp(100 - retYards, 58, 80);
        down = 1;
        toGo = 10;
        const kickFromX = poss === 'user' ? 0.78 : 0.22;
        const catchX = poss === 'user' ? 0.11 : 0.89;
        const landX = 0.085 + (ballYard / 100) * 0.83;
        events.push({
          step,
          period,
          clockText,
          hudSub: `KICKOFF • ${poss === 'user' ? franchise.teamName : opponentName} RECEIVES`,
          team: poss,
          possession: poss,
          pointsDelta: 0,
          userScore,
          oppScore,
          playType: 'kickoff',
          passOutcome: 'caught',
          targetIdx: 2,
          scrimmageX: kickFromX,
          firstDownX: clamp(landX + (poss === 'user' ? 0.083 : -0.083), 0.085, 0.915),
          ballFrom: [kickFromX, 0.5],
          catchSpot: [catchX, 0.5],
          endSpot: [landX, 0.46],
          ballTo: [landX, 0.46],
          callout: 'KICKOFF RETURN',
          headline: `Kickoff Caught Deep & Returned ${retYards} Yards!`,
          detail: `${poss === 'user' ? `${star3.name} #${star3.jersey}` : opponentName} weaves upfield to ${yardLabel(ballYard)}.`
        });
        continue;
      }

      const dir = poss === 'user' ? 1 : -1;
      const startYard = ballYard;
      const scrimX = 0.085 + (startYard / 100) * 0.83;
      const targetLineYard = clamp(startYard + dir * toGo, 0, 100);
      const firstDownX = 0.085 + (targetLineYard / 100) * 0.83;
      const downSituation = `${ordinalDown(down)} & ${toGo} • ${yardLabel(startYard)}`;

      // Clutch Card Trigger
      if (userImp) {
        if (userImp.id === 'fb_hawk') {
          // Pick-Six Interception!
          oAtt++;
          oIntsThrown++;
          userScore += 7;
          creditStar(star5, 5);
          needKickoff = true;
          poss = 'opp';
          const intX = clamp(scrimX - 0.12, 0.22, 0.68);
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: 'user',
            possession: 'opp',
            pointsDelta: 7,
            userScore,
            oppScore,
            impact: userImp,
            playType: 'pass',
            passOutcome: 'intercepted',
            routeType: 'slant',
            passerIdx: 0,
            targetIdx: 2,
            interceptorIdx: 4,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [scrimX + 0.06, 0.5],
            catchSpot: [intX, 0.34],
            endSpot: [0.95, 0.38],
            ballTo: [0.95, 0.38],
            callout: 'PICK-SIX TD!!',
            headline: `⚡ ${userImp.name.toUpperCase()} — INTERCEPTED FOR 6!`,
            detail: `${star5.name} #${star5.jersey} jumps the route, snatches it clean, and houses the Pick-Six!`
          });
          continue;
        }

        if (userImp.id === 'fb_curtain') {
          poss = 'user';
          down = 1;
          toGo = 10;
          ballYard = clamp(startYard + 10, 35, 68);
          creditStar(star5, 4);
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: 'user',
            possession: 'opp',
            pointsDelta: 0,
            userScore,
            oppScore,
            impact: userImp,
            playType: 'sack',
            passOutcome: null,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [scrimX, 0.5],
            catchSpot: [clamp(scrimX + 0.07, 0.15, 0.85), 0.5],
            endSpot: [clamp(scrimX + 0.07, 0.15, 0.85), 0.5],
            ballTo: [clamp(scrimX + 0.07, 0.15, 0.85), 0.5],
            callout: 'STRIP-SACK!',
            headline: `⚡ ${userImp.name.toUpperCase()} — TURNOVER!`,
            detail: `${star5.name} #${star5.jersey} — ${userImp.desc}`
          });
          continue;
        }

        const isFgBoom = userImp.id === 'fb_boomer';
        const isBeast = userImp.id === 'fb_catchme';
        if (!isFgBoom && !isBeast) {
          uAtt++;
          uComp++;
        }
        const pts = isFgBoom ? 3 : 7;
        userScore += pts;
        const hero = isBeast ? star2 : star3;
        creditStar(hero, 4);
        needKickoff = true;
        poss = 'opp';
        const cX = clamp(scrimX + 0.24, 0.35, 0.82);
        events.push({
          step,
          period,
          clockText,
          hudSub: downSituation,
          team: 'user',
          possession: 'user',
          pointsDelta: pts,
          userScore,
          oppScore,
          impact: userImp,
          playType: isFgBoom ? 'fg' : isBeast ? 'rush-td' : 'pass-td',
          passOutcome: isFgBoom || isBeast ? null : 'caught',
          routeType: 'post',
          passerIdx: 0,
          targetIdx: 2,
          scrimmageX: clamp(scrimX, 0.24, 0.68),
          firstDownX: 0.915,
          ballFrom: [clamp(scrimX - 0.06, 0.18, 0.62), 0.5],
          catchSpot: [cX, 0.28],
          endSpot: [0.95, isFgBoom ? 0.28 : 0.42],
          ballTo: [0.95, isFgBoom ? 0.28 : 0.42],
          callout: isFgBoom ? '62-YD FG GOOD!' : 'TOUCHDOWN!',
          headline: `⚡ ${userImp.name.toUpperCase()}!`,
          detail: `${hero.name} #${hero.jersey} — ${userImp.desc} (+${pts}!)`
        });
        continue;
      }

      if (oppImp) {
        oAtt++;
        oComp++;
        oppScore += 7;
        needKickoff = true;
        poss = 'user';
        events.push({
          step,
          period,
          clockText,
          hudSub: downSituation,
          team: 'opp',
          possession: 'opp',
          pointsDelta: 7,
          userScore,
          oppScore,
          oppImpact: oppImp,
          playType: 'pass-td',
          passOutcome: 'caught',
          routeType: 'go',
          passerIdx: 0,
          targetIdx: 2,
          scrimmageX: 0.52,
          firstDownX: 0.085,
          ballFrom: [0.58, 0.5],
          catchSpot: [0.22, 0.26],
          endSpot: [0.05, 0.38],
          ballTo: [0.05, 0.38],
          callout: 'RIVAL TD!',
          headline: `Rival Impact: ${oppImp.name}!`,
          detail: `${opponentName} completes a deep bomb in stride for a touchdown (+7).`
        });
        continue;
      }

      // 4th Down Special Teams
      const distToGoal = poss === 'user' ? 100 - startYard : startYard;
      if (down === 4) {
        if (distToGoal <= 37) {
          const fgGood = Math.random() < (poss === 'user' ? 0.82 : 0.76);
          if (fgGood) {
            if (poss === 'user') userScore += 3;
            else oppScore += 3;
            needKickoff = true;
          }
          const kickerSide = poss;
          poss = poss === 'user' ? 'opp' : 'user';
          down = 1;
          toGo = 10;
          events.push({
            step,
            period,
            clockText,
            hudSub: `4TH DOWN • ${distToGoal + 17}-YD FG ATTEMPT`,
            team: kickerSide,
            possession: kickerSide,
            pointsDelta: fgGood ? 3 : 0,
            userScore,
            oppScore,
            playType: 'fg',
            passOutcome: null,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [scrimX - dir * 0.05, 0.52],
            catchSpot: [kickerSide === 'user' ? 0.96 : 0.04, 0.26],
            endSpot: [kickerSide === 'user' ? 0.96 : 0.04, 0.26],
            ballTo: [kickerSide === 'user' ? 0.96 : 0.04, 0.26],
            callout: fgGood ? "IT'S GOOD! +3" : 'WIDE RIGHT!',
            headline: fgGood
              ? `${distToGoal + 17}-Yard Field Goal Splits the Uprights (+3)!`
              : `${distToGoal + 17}-Yard Kick Hooks Wide!`,
            detail: fgGood
              ? `Clean snap, hold, and kick right down the middle.`
              : `Turnover on missed kick — other way at ${yardLabel(startYard)}.`
          });
          continue;
        } else {
          const puntYds = randInt(38, 50);
          const catchYard = clamp(startYard + dir * puntYds, 10, 90);
          const retYds = randInt(4, 12);
          ballYard = clamp(catchYard - dir * retYds, 12, 88);
          const catchX = 0.085 + (catchYard / 100) * 0.83;
          const endX = 0.085 + (ballYard / 100) * 0.83;
          const punter = poss;
          poss = poss === 'user' ? 'opp' : 'user';
          down = 1;
          toGo = 10;
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: punter,
            possession: punter,
            pointsDelta: 0,
            userScore,
            oppScore,
            playType: 'punt',
            passOutcome: 'caught',
            targetIdx: 2,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [scrimX - dir * 0.07, 0.52],
            catchSpot: [catchX, 0.48],
            endSpot: [endX, 0.44],
            ballTo: [endX, 0.44],
            callout: 'PUNT & RETURN',
            headline: `${puntYds}-Yard Punt Caught & Returned ${retYds} Yards`,
            detail: `${poss === 'user' ? franchise.teamName : opponentName} sets up 1st & 10 at ${yardLabel(ballYard)}.`
          });
          continue;
        }
      }

      // 1st–3rd Down Scrimmage: Pass (~64%) vs Rush (~36%)
      const offenseIsUser = poss === 'user';
      const isPass = down === 3 || Math.random() < 0.64;

      if (isPass) {
        if (offenseIsUser) uAtt++;
        else oAtt++;

        const targetIdx = pick([2, 3, 4]); // WR1, TE, or Slot WR2
        const routeType = targetIdx === 3 ? pick(['slant', 'curl']) : pick(['slant', 'post', 'out', 'go']);
        const targetY = targetIdx === 2 ? 0.24 : targetIdx === 3 ? 0.44 : 0.78;
        const airYards = routeType === 'go' || routeType === 'post' ? randInt(14, 28) : randInt(6, 15);
        const catchYard = clamp(startYard + dir * airYards, 4, 98);
        const catchX = 0.085 + (catchYard / 100) * 0.83;
        const pocketX = clamp(scrimX - dir * 0.065, 0.05, 0.95);
        const receiver = targetIdx === 3 ? star4 : star3;

        // Roll Pass Outcome: Caught (~61%), Dropped (~13%), Deflected (~14%), Intercepted (~8%), Sack (~4%)
        const outcomeRoll = Math.random() - (offenseIsUser ? edge * 0.6 : -edge * 0.6);

        if (outcomeRoll < 0.61) {
          // PASS CAUGHT -> LIVE YAC RUN -> TACKLE OR TD!
          if (offenseIsUser) uComp++;
          else oComp++;

          const yac = randInt(3, 16) + (Math.random() < 0.16 ? randInt(12, 26) : 0);
          const totalGain = airYards + yac;
          const finalYard = startYard + dir * totalGain;
          const isTd = offenseIsUser ? finalYard >= 100 : finalYard <= 0;

          if (isTd) {
            if (offenseIsUser) {
              userScore += 7;
              creditStar(receiver, 3);
              creditStar(star1, 2);
            } else {
              oppScore += 7;
            }
            const scorer = poss;
            needKickoff = true;
            poss = poss === 'user' ? 'opp' : 'user';
            events.push({
              step,
              period,
              clockText,
              hudSub: downSituation,
              team: scorer,
              possession: scorer,
              pointsDelta: 7,
              userScore,
              oppScore,
              playType: 'pass-td',
              passOutcome: 'caught',
              routeType,
              passerIdx: 0,
              targetIdx,
              scrimmageX: scrimX,
              firstDownX,
              ballFrom: [pocketX, 0.5],
              catchSpot: [catchX, targetY],
              endSpot: [scorer === 'user' ? 0.95 : 0.05, clamp(targetY + 0.08, 0.25, 0.75)],
              ballTo: [scorer === 'user' ? 0.95 : 0.05, clamp(targetY + 0.08, 0.25, 0.75)],
              callout: 'CAUGHT — TD!',
              headline:
                scorer === 'user'
                  ? `🏈 CAUGHT! ${star1.name} hits ${receiver.name} #${receiver.jersey} in stride for the TD!`
                  : `${opponentName} Pass Caught & Taken the Distance for 6!`,
              detail: `Clean catch at ${yardLabel(catchYard)} plus explosive YAC into the endzone!`
            });
          } else {
            ballYard = clamp(finalYard, 2, 98);
            const endX = 0.085 + (ballYard / 100) * 0.83;
            const gotFirst = totalGain >= toGo;
            if (gotFirst) {
              down = 1;
              toGo = Math.min(10, poss === 'user' ? 100 - ballYard : ballYard);
              if (offenseIsUser) creditStar(receiver, 1);
            } else {
              down += 1;
              toGo = Math.max(1, toGo - totalGain);
            }

            events.push({
              step,
              period,
              clockText,
              hudSub: downSituation,
              team: poss,
              possession: poss,
              pointsDelta: 0,
              userScore,
              oppScore,
              playType: 'pass',
              passOutcome: 'caught',
              routeType,
              passerIdx: 0,
              targetIdx,
              scrimmageX: scrimX,
              firstDownX,
              ballFrom: [pocketX, 0.5],
              catchSpot: [catchX, targetY],
              endSpot: [endX, clamp(targetY + (targetY < 0.5 ? 0.08 : -0.08), 0.2, 0.82)],
              ballTo: [endX, targetY],
              callout: gotFirst ? `CAUGHT • 1ST DOWN!` : `CAUGHT +${totalGain} YDS`,
              headline: offenseIsUser
                ? `${star1.name} -> ${receiver.name} #${receiver.jersey} CAUGHT (${airYards} Air + ${yac} YAC = +${totalGain} Yds)!`
                : `${opponentName} Pass Caught in Open Space (+${totalGain} Yds)`,
              detail: gotFirst
                ? `Receiver turns upfield before being tackled — FIRST DOWN at ${yardLabel(ballYard)}!`
                : `Wrapped up at ${yardLabel(ballYard)} — ${ordinalDown(down)} & ${toGo}.`
            });
          }
        } else if (outcomeRoll < 0.75) {
          // DROPPED PASS! Hits receiver's hands & bounces on the turf!
          if (offenseIsUser) uDrops++;
          else oDrops++;
          down += 1;
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: offenseIsUser ? 'opp' : 'user',
            possession: poss,
            pointsDelta: 0,
            userScore,
            oppScore,
            playType: 'pass',
            passOutcome: 'dropped',
            routeType,
            passerIdx: 0,
            targetIdx,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [pocketX, 0.5],
            catchSpot: [catchX, targetY],
            endSpot: [clamp(catchX + dir * 0.04, 0.08, 0.92), clamp(targetY + 0.06, 0.18, 0.88)],
            ballTo: [catchX, targetY],
            callout: 'DROPPED!',
            headline: offenseIsUser
              ? `DROPPED! Pass Clang Off ${receiver.name} #${receiver.jersey}'s Hands!`
              : `DROPPED! ${opponentName} Receiver Can't Hang On Through Contact!`,
            detail: `Ball bounces incomplete on the turf — ${ordinalDown(down)} & ${toGo} at ${yardLabel(ballYard)}.`
          });
        } else if (outcomeRoll < 0.91) {
          // DEFLECTED / SWATTED INCOMPLETE BY DEFENSIVE BACK!
          down += 1;
          if (!offenseIsUser) creditStar(star5, 2);
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: offenseIsUser ? 'opp' : 'user',
            possession: poss,
            pointsDelta: 0,
            userScore,
            oppScore,
            playType: 'pass',
            passOutcome: 'deflected',
            routeType,
            passerIdx: 0,
            targetIdx,
            interceptorIdx: 3,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [pocketX, 0.5],
            catchSpot: [catchX, targetY],
            endSpot: [clamp(catchX - dir * 0.03, 0.08, 0.92), clamp(targetY + 0.09, 0.18, 0.88)],
            ballTo: [catchX, targetY],
            callout: 'PASS BROKEN UP!',
            headline: !offenseIsUser
              ? `${star5.name} #${star5.jersey} Closes Fast & Swats the Pass Incomplete!`
              : `Tight Coverage! Defender Jars the Pass Loose Incomplete`,
            detail: `Clock stops — brings up ${ordinalDown(down)} & ${toGo}.`
          });
        } else {
          // INTERCEPTED!! Defender jumps the route & runs it back the other way!
          if (offenseIsUser) uIntsThrown++;
          else {
            oIntsThrown++;
            creditStar(star5, 4);
          }
          const retYards = randInt(14, 34);
          const newBallYard = clamp(catchYard - dir * retYards, 15, 85);
          const endX = 0.085 + (newBallYard / 100) * 0.83;
          const prevOff = poss;
          poss = poss === 'user' ? 'opp' : 'user';
          ballYard = newBallYard;
          down = 1;
          toGo = 10;

          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: poss,
            possession: prevOff,
            pointsDelta: 0,
            userScore,
            oppScore,
            playType: 'pass',
            passOutcome: 'intercepted',
            routeType,
            passerIdx: 0,
            targetIdx,
            interceptorIdx: 4,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [pocketX, 0.5],
            catchSpot: [catchX, targetY],
            endSpot: [endX, 0.5],
            ballTo: [endX, 0.5],
            callout: 'INTERCEPTED!!',
            headline:
              poss === 'user'
                ? `🦅 INTERCEPTED! ${star5.name} #${star5.jersey} Jumps the Route & Returns It ${retYards} Yards!`
                : `INTERCEPTED! ${opponentName} Safety Undercuts the Throw!`,
            detail: `Huge turnover! ${poss === 'user' ? franchise.teamName : opponentName} takes over 1st & 10 at ${yardLabel(ballYard)}!`
          });
        }
      } else {
        // RUSHING HANDOFF PLAY
        const offenseWins = Math.random() < (offenseIsUser ? clamp(0.58 + edge, 0.35, 0.78) : clamp(0.52 - edge, 0.3, 0.72));
        const rushGain = offenseWins ? randInt(4, 18) + (Math.random() < 0.14 ? randInt(15, 28) : 0) : randInt(-2, 2);
        const nextYard = startYard + dir * rushGain;
        const isTd = offenseIsUser ? nextYard >= 100 : nextYard <= 0;

        if (isTd) {
          if (offenseIsUser) {
            userScore += 7;
            creditStar(star2, 3);
          } else {
            oppScore += 7;
          }
          const scorer = poss;
          needKickoff = true;
          poss = poss === 'user' ? 'opp' : 'user';
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: scorer,
            possession: scorer,
            pointsDelta: 7,
            userScore,
            oppScore,
            playType: 'rush-td',
            passOutcome: null,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [scrimX - dir * 0.06, 0.54],
            catchSpot: [scrimX + dir * 0.05, 0.42],
            endSpot: [scorer === 'user' ? 0.95 : 0.05, 0.45],
            ballTo: [scorer === 'user' ? 0.95 : 0.05, 0.45],
            callout: 'RUSHING TD!',
            headline:
              scorer === 'user'
                ? `🏈 ${star2.name} #${star2.jersey} Breaks Tackles All the Way for 6!`
                : `${opponentName} Tailback Punches It In (+7)`,
            detail: `Blocks sealed on the edge for the touchdown run!`
          });
        } else {
          ballYard = clamp(nextYard, 2, 98);
          const endX = 0.085 + (ballYard / 100) * 0.83;
          const gotFirst = rushGain >= toGo;
          if (gotFirst) {
            down = 1;
            toGo = Math.min(10, poss === 'user' ? 100 - ballYard : ballYard);
            if (offenseIsUser) creditStar(star2, 1);
          } else {
            down += 1;
            toGo = Math.max(1, toGo - rushGain);
          }
          events.push({
            step,
            period,
            clockText,
            hudSub: downSituation,
            team: rushGain >= 4 ? poss : poss === 'user' ? 'opp' : 'user',
            possession: poss,
            pointsDelta: 0,
            userScore,
            oppScore,
            playType: 'rush',
            passOutcome: null,
            scrimmageX: scrimX,
            firstDownX,
            ballFrom: [scrimX - dir * 0.06, 0.56],
            catchSpot: [scrimX + dir * 0.03, 0.52],
            endSpot: [endX, pick([0.36, 0.5, 0.64])],
            ballTo: [endX, 0.5],
            callout: rushGain < 0 ? 'STUFFED!' : gotFirst ? '1ST DOWN RUN!' : `RUN +${rushGain} YDS`,
            headline:
              rushGain < 0
                ? `${!offenseIsUser ? `${star5.name} #${star5.jersey}` : opponentName} Blows Up the Run in the Backfield (${rushGain} Yds)!`
                : `${offenseIsUser ? `${star2.name} #${star2.jersey}` : `${opponentName} RB`} Carries for +${rushGain} Yards${gotFirst ? ' — FIRST DOWN!' : ''}`,
            detail: gotFirst
              ? `Fresh set of downs at ${yardLabel(ballYard)}.`
              : `Tackled at ${yardLabel(ballYard)} — ${ordinalDown(down)} & ${toGo}.`
          });
        }
      }
    }

    boxStats = [
      { label: 'Completions / Att', user: `${uComp}/${uAtt}`, opp: `${oComp}/${oAtt}` },
      { label: 'Dropped Passes', user: uDrops, opp: oDrops },
      { label: 'Interceptions Thrown', user: uIntsThrown, opp: oIntsThrown }
    ];
  }

  // =========================================================================
  // 2. BASKETBALL — Entry Passes, Steals/Fastbreaks, Dropped Passes, 3s, Dunks & Rebounds
  // =========================================================================
  else if (sportId === 'basketball') {
    const totalPlays = 38;
    const impactMap = new Map();
    equippedImpacts.slice(0, 3).forEach((imp, idx) => {
      impactMap.set(5 + idx * 10 + randInt(0, 2), imp);
    });
    const oppImpactStep = randInt(14, 26);
    let poss = 'user';
    let uSteals = 0, oSteals = 0, uReb = 0, oReb = 0, uThrees = 0, oThrees = 0;

    for (let step = 0; step < totalPlays; step++) {
      const period = Math.min(4, Math.floor((step / totalPlays) * 4) + 1);
      const remInQtr = 1 - (((step / totalPlays) * 4) % 1);
      const mins = Math.max(0, Math.floor(remInQtr * 12));
      const secs = randInt(3, 55);
      const shotClock = randInt(5, 18);
      const clockText = `QTR ${period} • ${mins}:${String(secs).padStart(2, '0')}`;

      if (step === 0) {
        events.push({
          step,
          period: 1,
          clockText: 'QTR 1 • 12:00',
          hudSub: 'CENTER COURT OPENING TIP-OFF',
          team: 'user',
          possession: 'user',
          pointsDelta: 0,
          userScore: 0,
          oppScore: 0,
          playType: 'tipoff',
          passOutcome: 'caught',
          passerIdx: 4,
          targetIdx: 0,
          shooterSlot: 0,
          ballFrom: [0.5, 0.5],
          catchSpot: [0.38, 0.5],
          endSpot: [0.62, 0.5],
          ballTo: [0.38, 0.5],
          callout: 'TIP WON!',
          headline: `${star5.name} #${star5.jersey} Controls the Opening Tip to ${star1.name}!`,
          detail: `Both teams sprint into offensive sets as the crowd roars.`
        });
        continue;
      }

      const userImp = impactMap.get(step) || null;
      const oppImp = !userImp && step === oppImpactStep ? rivalImpacts[0] : null;

      if (userImp) {
        const isStealSwat = userImp.id === 'bb_swat';
        const isThree = userImp.id === 'bb_splash' || userImp.id === 'bb_ankle';
        const pts = userImp.id === 'bb_splash' ? 6 : isThree ? 3 : 2;
        if (isThree) uThrees++;
        if (isStealSwat) uSteals++;
        userScore += pts;
        const slot = isThree ? 1 : 2;
        const hero = stars[slot];
        creditStar(hero, 4);
        poss = 'opp';
        events.push({
          step,
          period,
          clockText,
          hudSub: `SHOT CLOCK 07s • CLUTCH PLAY`,
          team: 'user',
          possession: isStealSwat ? 'opp' : 'user',
          pointsDelta: pts,
          userScore,
          oppScore,
          impact: userImp,
          playType: isStealSwat ? 'steal-fastbreak' : isThree ? 'three' : 'dunk',
          passOutcome: isStealSwat ? 'intercepted' : 'caught',
          shotMade: true,
          passerIdx: 0,
          targetIdx: slot,
          interceptorIdx: 2,
          shooterSlot: slot,
          ballFrom: isStealSwat ? [0.38, 0.5] : [0.6, 0.5],
          catchSpot: isStealSwat ? [0.46, 0.42] : [0.7, isThree ? 0.22 : 0.48],
          endSpot: [0.9, 0.42],
          ballTo: [0.9, 0.42],
          callout: isStealSwat ? 'STEAL & SLAM!' : isThree ? 'RAINMAKER +3!' : 'POSTER DUNK!',
          headline: `⚡ ${userImp.name.toUpperCase()}!`,
          detail: `${hero.name} #${hero.jersey} — ${userImp.desc} (+${pts} Pts!)`
        });
        continue;
      }

      if (oppImp) {
        oppScore += 3;
        oThrees++;
        poss = 'user';
        events.push({
          step,
          period,
          clockText,
          hudSub: `RIVAL CLUTCH POSSESSION`,
          team: 'opp',
          possession: 'opp',
          pointsDelta: 3,
          userScore,
          oppScore,
          oppImpact: oppImp,
          playType: 'three',
          passOutcome: 'caught',
          shotMade: true,
          passerIdx: 0,
          targetIdx: 1,
          shooterSlot: 1,
          ballFrom: [0.4, 0.5],
          catchSpot: [0.3, 0.24],
          endSpot: [0.1, 0.42],
          ballTo: [0.1, 0.42],
          callout: 'RIVAL THREE +3',
          headline: `Rival Impact: ${oppImp.name}!`,
          detail: `${opponentName} whips the skip pass to the wing and buries the triple (+3).`
        });
        continue;
      }

      const offenseIsUser = poss === 'user';
      const targetSlot = pick([1, 2, 3, 4]);
      const actor = stars[targetSlot];
      const hoopX = offenseIsUser ? 0.9 : 0.1;
      const pgX = offenseIsUser ? 0.6 : 0.4;
      const spotCoords = offenseIsUser
        ? [[0.6, 0.5], [0.7, 0.22], [0.71, 0.78], [0.81, 0.36], [0.84, 0.62]]
        : [[0.4, 0.5], [0.3, 0.22], [0.29, 0.78], [0.19, 0.36], [0.16, 0.62]];
      const [cx, cy] = spotCoords[targetSlot];

      // Check Passing Lane Outcome first: Steal/Interception (~12%) orobbled/Dropped Pass Turnover (~8%) vs Clean Catch (~80%)!
      const passRoll = Math.random();
      if (passRoll < 0.12) {
        // LIVE PASSING LANE INTERCEPTION -> COAST-TO-COAST FASTBREAK!
        const stealerIsUser = !offenseIsUser;
        if (stealerIsUser) {
          uSteals++;
          userScore += 2;
          creditStar(star2, 3);
        } else {
          oSteals++;
          oppScore += 2;
        }
        const prevPoss = poss;
        poss = stealerIsUser ? 'opp' : 'user';
        events.push({
          step,
          period,
          clockText,
          hudSub: `LIVE-BALL TURNOVER • FASTBREAK!`,
          team: stealerIsUser ? 'user' : 'opp',
          possession: prevPoss,
          pointsDelta: 2,
          userScore,
          oppScore,
          playType: 'steal-fastbreak',
          passOutcome: 'intercepted',
          shotMade: true,
          passerIdx: 0,
          targetIdx: targetSlot,
          interceptorIdx: 1,
          shooterSlot: 1,
          ballFrom: [pgX, 0.5],
          catchSpot: [cx, cy],
          endSpot: [stealerIsUser ? 0.9 : 0.1, 0.44],
          ballTo: [stealerIsUser ? 0.9 : 0.1, 0.44],
          callout: 'STOLEN -> SLAM!',
          headline: stealerIsUser
            ? `⚡ INTERCEPTED! ${star2.name} #${star2.jersey} Jumps the Pass & Throws Down the Breakaway Dunk!`
            : `TURNOVER! ${opponentName} Picks Off the Entry Pass for a Fastbreak Layup (+2)`,
          detail: `Defender read the passing lane all the way for 2 transition points!`
        });
        continue;
      }

      if (passRoll < 0.19) {
        // BOBBLED / DROPPED PASS OUT OF BOUNDS TURNOVER!
        const prevPoss = poss;
        poss = offenseIsUser ? 'opp' : 'user';
        events.push({
          step,
          period,
          clockText,
          hudSub: `SHOT CLOCK ${String(shotClock).padStart(2, '0')}s • TURNOVER`,
          team: poss,
          possession: prevPoss,
          pointsDelta: 0,
          userScore,
          oppScore,
          playType: 'turnover',
          passOutcome: 'dropped',
          shotMade: false,
          passerIdx: 0,
          targetIdx: targetSlot,
          shooterSlot: targetSlot,
          ballFrom: [pgX, 0.5],
          catchSpot: [cx, cy],
          endSpot: [cx + (offenseIsUser ? 0.05 : -0.05), cy < 0.5 ? 0.08 : 0.92],
          ballTo: [cx, cy],
          callout: 'DROPPED PASS!',
          headline: offenseIsUser
            ? `Bobbled Pass! Whip Feed Slips Through ${actor.name}'s Hands Out of Bounds`
            : `Turnover! ${opponentName} Drops the Entry Pass Over the Baseline`,
          detail: `Whistle blows — possession flips going the other way.`
        });
        continue;
      }

      // CLEAN PASS CAUGHT -> SHOT OR DRIVE!
      const isThree = targetSlot <= 2 && Math.random() < 0.58;
      const isDunk = !isThree && Math.random() < 0.55;
      const makeProb = offenseIsUser
        ? clamp((isThree ? 0.46 : 0.64) + edge, 0.32, 0.8)
        : clamp((isThree ? 0.42 : 0.58) - edge, 0.28, 0.74);
      const made = Math.random() < makeProb;

      if (made) {
        const pts = isThree ? 3 : 2;
        if (offenseIsUser) {
          userScore += pts;
          if (isThree) uThrees++;
          creditStar(actor, pts);
        } else {
          oppScore += pts;
          if (isThree) oThrees++;
        }
        const scorerSide = poss;
        poss = offenseIsUser ? 'opp' : 'user';
        events.push({
          step,
          period,
          clockText,
          hudSub: `SHOT CLOCK ${String(shotClock).padStart(2, '0')}s • ${isThree ? 'CATCH & SHOOT 3' : isDunk ? 'CUT & SLAM' : 'PULL-UP J'}`,
          team: scorerSide,
          possession: scorerSide,
          pointsDelta: pts,
          userScore,
          oppScore,
          playType: isThree ? 'three' : isDunk ? 'dunk' : 'midrange',
          passOutcome: 'caught',
          shotMade: true,
          passerIdx: 0,
          targetIdx: targetSlot,
          shooterSlot: targetSlot,
          ballFrom: [pgX, 0.5],
          catchSpot: [cx, cy],
          endSpot: [hoopX, 0.42],
          ballTo: [hoopX, 0.42],
          callout: isThree ? 'SWISH +3!' : isDunk ? 'SLAM DUNK!' : 'GOOD +2!',
          headline:
            scorerSide === 'user'
              ? isThree
                ? `🏀 ${star1.name} -> ${actor.name} #${actor.jersey}: Catch-and-Shoot THREE (+3)!`
                : isDunk
                  ? `🏀 ${actor.name} #${actor.jersey} Catches on the Cut & Rocks the Rim (+2)!`
                  : `🏀 ${actor.name} #${actor.jersey} Smooth Midrange Pull-Up (+2)`
              : isThree
                ? `${opponentName} Drains the Catch-and-Shoot Triple (+3)`
                : `${opponentName} Finishes Inside off the Assist (+2)`,
          detail: `Crisp ball movement creates the clean look.`
        });
      } else {
        const isBlock = !isThree && Math.random() < 0.36;
        const defSide = offenseIsUser ? 'opp' : 'user';
        if (defSide === 'user') {
          uReb++;
          creditStar(star5, isBlock ? 2 : 1);
        } else {
          oReb++;
        }
        const prevPoss = poss;
        poss = defSide;
        events.push({
          step,
          period,
          clockText,
          hudSub: `SHOT CLOCK ${String(shotClock).padStart(2, '0')}s • ${isBlock ? 'BLOCKED SHOT' : 'DEFENSIVE REBOUND'}`,
          team: defSide,
          possession: prevPoss,
          pointsDelta: 0,
          userScore,
          oppScore,
          playType: isBlock ? 'block' : 'rebound',
          passOutcome: isBlock ? 'deflected' : 'caught',
          shotMade: false,
          passerIdx: 0,
          targetIdx: targetSlot,
          shooterSlot: targetSlot,
          ballFrom: [pgX, 0.5],
          catchSpot: [cx, cy],
          endSpot: [hoopX + (offenseIsUser ? -0.07 : 0.07), 0.56],
          ballTo: [hoopX, 0.4],
          callout: isBlock ? 'REJECTED!' : 'REBOUND!',
          headline: isBlock
            ? `${defSide === 'user' ? `${star5.name} #${star5.jersey}` : opponentName} Swats the Layup Attempt!`
            : ` Clangs Off Back Iron! ${defSide === 'user' ? `${star4.name} #${star4.jersey}` : opponentName} Snags the Rebound`,
          detail: `Box-out battle won in the paint — transition going the other way!`
        });
      }
    }

    boxStats = [
      { label: '3-Pointers Made', user: uThrees, opp: oThrees },
      { label: 'Steals / Interceptions', user: uSteals, opp: oSteals },
      { label: 'Defensive Rebounds', user: uReb, opp: oReb }
    ];
  }

  // =========================================================================
  // 3. ICE HOCKEY — Faceoffs, Breakout Passes, Stick Interceptions, Saves & Goals
  // =========================================================================
  else if (sportId === 'hockey') {
    const totalPlays = 36;
    const impactMap = new Map();
    equippedImpacts.slice(0, 3).forEach((imp, idx) => {
      impactMap.set(5 + idx * 10 + randInt(0, 2), imp);
    });
    const oppImpactStep = randInt(14, 25);

    let userSOG = 0, oppSOG = 0, uTakeaways = 0, oTakeaways = 0;
    let needFaceoff = true;

    for (let step = 0; step < totalPlays; step++) {
      const period = Math.min(3, Math.floor((step / totalPlays) * 3) + 1);
      if (step === Math.floor(totalPlays / 3) || step === Math.floor((totalPlays * 2) / 3)) {
        needFaceoff = true;
      }
      const remInPer = 1 - (((step / totalPlays) * 3) % 1);
      const mins = Math.max(0, Math.floor(remInPer * 20));
      const secs = randInt(5, 57);
      const clockText = `PER ${period} • ${mins}:${String(secs).padStart(2, '0')}`;

      const userImp = impactMap.get(step) || null;
      const oppImp = !userImp && step === oppImpactStep ? rivalImpacts[0] : null;

      if (needFaceoff && !userImp && !oppImp) {
        needFaceoff = false;
        const userWinFO = Math.random() < clamp(0.54 + edge, 0.35, 0.75);
        events.push({
          step,
          period,
          clockText,
          hudSub: `SOG ${userSOG}-${oppSOG} • CENTER-ICE FACEOFF`,
          team: userWinFO ? 'user' : 'opp',
          possession: userWinFO ? 'user' : 'opp',
          pointsDelta: 0,
          userScore,
          oppScore,
          playType: 'faceoff',
          passOutcome: 'caught',
          passerIdx: 1,
          targetIdx: 3,
          goalLamp: null,
          ballFrom: [0.5, 0.54],
          catchSpot: [userWinFO ? 0.36 : 0.64, 0.52],
          endSpot: [userWinFO ? 0.44 : 0.56, 0.36],
          ballTo: [userWinFO ? 0.36 : 0.64, 0.52],
          callout: 'PUCK DROP!',
          headline: `${userWinFO ? `${star2.name} #${star2.jersey}` : opponentName} Wins the Draw Cleanly Back to Defense!`,
          detail: `Referee drops the puck and the shift is underway.`
        });
        continue;
      }

      if (userImp) {
        const isGloveRob = userImp.id === 'hk_glove';
        if (isGloveRob) {
          oppSOG++;
          creditStar(star5, 4);
          events.push({
            step,
            period,
            clockText,
            hudSub: `SOG ${userSOG}-${oppSOG} • DESPERATION SAVE!`,
            team: 'user',
            possession: 'opp',
            pointsDelta: 0,
            userScore,
            oppScore,
            impact: userImp,
            playType: 'save',
            passOutcome: 'caught',
            passerIdx: 1,
            targetIdx: 0,
            goalLamp: null,
            ballFrom: [0.42, 0.68],
            catchSpot: [0.24, 0.34],
            endSpot: [0.09, 0.52],
            ballTo: [0.09, 0.52],
            callout: 'GLOVE ROBBERY!',
            headline: `⚡ ${userImp.name.toUpperCase()}!`,
            detail: `${star5.name} #${star5.jersey} — ${userImp.desc}`
          });
        } else {
          userSOG++;
          userScore++;
          needFaceoff = true;
          const hero = userImp.id === 'hk_clapper' ? star1 : star2;
          creditStar(hero, 4);
          events.push({
            step,
            period,
            clockText,
            hudSub: `SOG ${userSOG}-${oppSOG} • RED LIGHT GOAL!`,
            team: 'user',
            possession: 'user',
            pointsDelta: 1,
            userScore,
            oppScore,
            impact: userImp,
            playType: 'goal',
            passOutcome: 'caught',
            passerIdx: 3,
            targetIdx: 0,
            goalLamp: 'right',
            ballFrom: [0.56, 0.68],
            catchSpot: [0.74, 0.3],
            endSpot: [0.92, 0.52],
            ballTo: [0.92, 0.52],
            callout: '🚨 GOAL!!',
            headline: `⚡ ${userImp.name.toUpperCase()} — BAR-DOWN GOAL!`,
            detail: `${hero.name} #${hero.jersey} — ${userImp.desc}`
          });
        }
        continue;
      }

      if (oppImp) {
        oppSOG++;
        oppScore++;
        needFaceoff = true;
        events.push({
          step,
          period,
          clockText,
          hudSub: `SOG ${userSOG}-${oppSOG} • RIVAL POWER PLAY`,
          team: 'opp',
          possession: 'opp',
          pointsDelta: 1,
          userScore,
          oppScore,
          oppImpact: oppImp,
          playType: 'goal',
          passOutcome: 'caught',
          passerIdx: 1,
          targetIdx: 2,
          goalLamp: 'left',
          ballFrom: [0.44, 0.34],
          catchSpot: [0.26, 0.66],
          endSpot: [0.08, 0.52],
          ballTo: [0.08, 0.52],
          callout: 'RIVAL GOAL',
          headline: `Rival Impact: ${oppImp.name}!`,
          detail: `${opponentName} buries a cross-ice one-timer past the pad.`
        });
        continue;
      }

      const userAttacking = Math.random() < clamp(0.52 + edge, 0.34, 0.72);
      const passCheck = Math.random();

      if (passCheck < 0.16) {
        // NEUTRAL ZONE STICK INTERCEPTION -> COUNTER BREAKAWAY!
        const takeawayByUser = !userAttacking;
        if (takeawayByUser) {
          uTakeaways++;
          userSOG++;
        } else {
          oTakeaways++;
          oppSOG++;
        }
        const scoresOnBreakaway = Math.random() < 0.34;
        if (scoresOnBreakaway) {
          if (takeawayByUser) {
            userScore++;
            creditStar(star2, 3);
          } else {
            oppScore++;
          }
          needFaceoff = true;
        }
        events.push({
          step,
          period,
          clockText,
          hudSub: `SOG ${userSOG}-${oppSOG} • STICK INTERCEPTION!`,
          team: takeawayByUser ? 'user' : 'opp',
          possession: userAttacking ? 'user' : 'opp',
          pointsDelta: scoresOnBreakaway ? 1 : 0,
          userScore,
          oppScore,
          playType: scoresOnBreakaway ? 'goal' : 'save',
          passOutcome: 'intercepted',
          passerIdx: 3,
          targetIdx: 0,
          interceptorIdx: 1,
          goalLamp: scoresOnBreakaway ? (takeawayByUser ? 'right' : 'left') : null,
          ballFrom: [userAttacking ? 0.36 : 0.64, 0.52],
          catchSpot: [0.5, 0.38],
          endSpot: [takeawayByUser ? 0.91 : 0.09, 0.52],
          ballTo: [takeawayByUser ? 0.91 : 0.09, 0.52],
          callout: scoresOnBreakaway ? 'PICK -> GOAL! 🚨' : 'INTERCEPTED!',
          headline: takeawayByUser
            ? `${star2.name} #${star2.jersey} Picks Off the Breakout Pass${scoresOnBreakaway ? ' & Buries the Breakaway! 🚨' : ' — Breakaway Saved!'}`
            : `${opponentName} Intercepts the Cross-Ice Pass in Neutral Ice!`,
          detail: scoresOnBreakaway
            ? `Active stick turns defense into an instant breakaway goal!`
            : `Goalie stands tall to deny the counter-attack!`
        });
        continue;
      }

      if (passCheck < 0.27) {
        // BOBBLED PASS / HOPS OVER STICK BLADE OR BOARD CHECK!
        events.push({
          step,
          period,
          clockText,
          hudSub: `SOG ${userSOG}-${oppSOG} • HEAVY FORECHECK`,
          team: userAttacking ? 'opp' : 'user',
          possession: userAttacking ? 'user' : 'opp',
          pointsDelta: 0,
          userScore,
          oppScore,
          playType: 'check',
          passOutcome: 'dropped',
          passerIdx: 3,
          targetIdx: 2,
          goalLamp: null,
          ballFrom: [userAttacking ? 0.45 : 0.55, 0.65],
          catchSpot: [userAttacking ? 0.68 : 0.32, 0.26],
          endSpot: [userAttacking ? 0.74 : 0.26, 0.18],
          ballTo: [userAttacking ? 0.68 : 0.32, 0.26],
          callout: 'BOBBLED & HIT!',
          headline: !userAttacking
            ? `${star4.name} #${star4.jersey} Separates Skater from the Puck Along the Glass!`
            : `Crisp Saucer Pass Hops Over the Stick Blade in Traffic!`,
          detail: `Boards rattle as both lines battle for the loose puck.`
        });
        continue;
      }

      // TAPE-TO-TAPE PASS CAUGHT -> SLAP SHOT / WRIST SHOT ON GOALIE!
      if (userAttacking) userSOG++;
      else oppSOG++;

      const goalProb = userAttacking
        ? clamp(0.2 + edge * 0.45, 0.1, 0.34)
        : clamp(0.18 - edge * 0.45, 0.08, 0.3);
      const isGoal = Math.random() < goalProb;
      const targetSlot = pick([0, 1, 2]);
      const shooter = stars[targetSlot];
      const passStart = [userAttacking ? 0.54 : 0.46, targetSlot === 0 ? 0.72 : 0.32];
      const receiveSpot = [userAttacking ? 0.73 : 0.27, targetSlot === 2 ? 0.72 : 0.34];
      const netSpot = [userAttacking ? 0.91 : 0.09, 0.52];

      if (isGoal) {
        if (userAttacking) {
          userScore++;
          creditStar(shooter, 3);
        } else {
          oppScore++;
        }
        needFaceoff = true;
        events.push({
          step,
          period,
          clockText,
          hudSub: `SOG ${userSOG}-${oppSOG} • GOAL HORN!`,
          team: userAttacking ? 'user' : 'opp',
          possession: userAttacking ? 'user' : 'opp',
          pointsDelta: 1,
          userScore,
          oppScore,
          playType: 'goal',
          passOutcome: 'caught',
          passerIdx: 3,
          targetIdx: targetSlot,
          goalLamp: userAttacking ? 'right' : 'left',
          ballFrom: passStart,
          catchSpot: receiveSpot,
          endSpot: netSpot,
          ballTo: netSpot,
          callout: '🚨 GOAL!!',
          headline: userAttacking
            ? `🚨 GOAL ${franchise.teamName}! Tape-to-Tape to ${shooter.name} #${shooter.jersey} — SNIPE!`
            : `🚨 ${opponentName} Connects on the Slot One-Timer`,
          detail: `Received cleanly in stride and wired top-corner past the blocker!`
        });
      } else {
        if (!userAttacking) creditStar(star5, 1);
        events.push({
          step,
          period,
          clockText,
          hudSub: `SOG ${userSOG}-${oppSOG} • EVEN STRENGTH`,
          team: userAttacking ? 'opp' : 'user',
          possession: userAttacking ? 'user' : 'opp',
          pointsDelta: 0,
          userScore,
          oppScore,
          playType: 'save',
          passOutcome: 'caught',
          passerIdx: 3,
          targetIdx: targetSlot,
          goalLamp: null,
          ballFrom: passStart,
          catchSpot: receiveSpot,
          endSpot: netSpot,
          ballTo: netSpot,
          callout: 'PAD SAVE!',
          headline: !userAttacking
            ? `${star5.name} #${star5.jersey} Kick-Saves the One-Timer Into the Corner!`
            : `${shooter.name} #${shooter.jersey} Receives Pass & Fires — Snared by the Goalie!`,
          detail: `Goalie tracks the pass across the crease and stays square to the shooter.`
        });
      }
    }

    boxStats = [
      { label: 'Shots on Goal (SOG)', user: userSOG, opp: oppSOG },
      { label: 'Stick Interceptions', user: uTakeaways, opp: oTakeaways },
      { label: 'Save Percentage', user: oppSOG ? `${Math.round(((oppSOG - oppScore) / oppSOG) * 100)}%` : '100%', opp: userSOG ? `${Math.round(((userSOG - userScore) / userSOG) * 100)}%` : '100%' }
    ];
  }

  // =========================================================================
  // 4. BASEBALL — Pitch -> Contact -> Fielding Catch / Error Drop / Relay Throw!
  // =========================================================================
  else if (sportId === 'baseball') {
    const impactList = equippedImpacts.slice(0, 3);
    let impactCursor = 0;
    let oppImpactUsed = false;
    let step = 0;
    let uHits = 0, oHits = 0, uErrors = 0, oErrors = 0, uK = 0, oK = 0;

    for (let inning = 1; inning <= 9; inning++) {
      for (const isBottom of [false, true]) {
        if (inning === 9 && isBottom && userScore > oppScore) break;

        let outs = 0;
        let bases = [false, false, false];
        let battersThisHalf = 0;
        const battingTeam = isBottom ? 'user' : 'opp';
        const pitcher = inning >= 8 ? star5 : star1;

        while (outs < 3 && battersThisHalf < 5) {
          battersThisHalf++;
          const balls = randInt(0, 3);
          const strikes = randInt(0, 2);
          const halfStr = `${isBottom ? '▼ BOT' : '▲ TOP'} ${inning}`;
          const basesBefore = [...bases];
          const batter = pick([star2, star3, star4, star1]);

          let userImp = null;
          if (
            impactCursor < impactList.length &&
            ((inning === 2 && isBottom) || (inning === 5 && !isBottom) || (inning >= 7 && isBottom))
          ) {
            userImp = impactList[impactCursor++];
          }
          const oppImp = !userImp && !oppImpactUsed && inning === 6 && !isBottom ? rivalImpacts[0] : null;
          if (oppImp) oppImpactUsed = true;

          if (userImp) {
            const isOff = ['bs_moon', 'bs_steal', 'bs_walkoff'].includes(userImp.id);
            if (isOff && isBottom) {
              const runs = bases.filter(Boolean).length + 1;
              userScore += runs;
              uHits++;
              bases = [false, false, false];
              creditStar(star2, 4);
              events.push({
                step: step++,
                period: inning,
                inning,
                isBottom,
                clockText: halfStr,
                hudSub: `${halfStr} • ${outs} OUT • ${balls}-${strikes} COUNT`,
                outs,
                balls,
                strikes,
                basesBefore,
                basesAfter: [false, false, false],
                cameraMode: 'duel-to-diamond',
                hitLanding: [0.5, 0.04],
                passOutcome: null,
                team: 'user',
                possession: 'user',
                pointsDelta: runs,
                userScore,
                oppScore,
                impact: userImp,
                playType: 'homerun',
                ballFrom: [0.5, 0.82],
                ballTo: [0.5, 0.04],
                callout: runs === 4 ? 'GRAND SLAM!!' : `HOME RUN +${runs}!`,
                headline: `⚡ ${userImp.name.toUpperCase()}!`,
                detail: `${star2.name} #${star2.jersey} — ${userImp.desc}`
              });
              continue;
            } else {
              outs = 3;
              if (userImp.id === 'bs_gas') uK += 2;
              const defHero = userImp.id === 'bs_rob' ? star3 : userImp.id === 'bs_dp' ? star4 : pitcher;
              creditStar(defHero, 4);
              events.push({
                step: step++,
                period: inning,
                inning,
                isBottom,
                clockText: halfStr,
                hudSub: `${halfStr} • 3 OUT • SIDE RETIRED`,
                outs: 3,
                balls,
                strikes: 2,
                basesBefore,
                basesAfter: [false, false, false],
                cameraMode: userImp.id === 'bs_gas' ? 'duel-only' : 'duel-to-diamond',
                hitLanding: userImp.id === 'bs_rob' ? [0.5, 0.14] : [0.42, 0.54],
                passOutcome: userImp.id === 'bs_gas' ? null : 'caught',
                team: 'user',
                possession: battingTeam,
                pointsDelta: 0,
                userScore,
                oppScore,
                impact: userImp,
                playType: userImp.id === 'bs_gas' ? 'strikeout' : 'diving-catch',
                ballFrom: [0.5, 0.54],
                ballTo: [0.5, 0.82],
                callout: userImp.id === 'bs_gas' ? 'STRUCK OUT SIDE!' : 'ROBBED AT WALL!',
                headline: `⚡ ${userImp.name.toUpperCase()}!`,
                detail: `${defHero.name} #${defHero.jersey} — ${userImp.desc}`
              });
              break;
            }
          }

          if (oppImp) {
            const runs = bases.filter(Boolean).length + 1;
            oppScore += runs;
            oHits++;
            bases = [false, false, false];
            events.push({
              step: step++,
              period: inning,
              inning,
              isBottom,
              clockText: halfStr,
              hudSub: `${halfStr} • ${outs} OUT • RIVAL HR`,
              outs,
              balls,
              strikes,
              basesBefore,
              basesAfter: [false, false, false],
              cameraMode: 'duel-to-diamond',
              hitLanding: [0.8, 0.06],
              passOutcome: null,
              team: 'opp',
              possession: 'opp',
              pointsDelta: runs,
              userScore,
              oppScore,
              oppImpact: oppImp,
              playType: 'homerun',
              ballFrom: [0.5, 0.82],
              ballTo: [0.8, 0.06],
              callout: `RIVAL ${runs}-RUN HR`,
              headline: `Rival Impact: ${oppImp.name}!`,
              detail: `${opponentName} drives a high fly ball over right field (+${runs}).`
            });
            continue;
          }

          const hitProb = isBottom
            ? clamp(0.32 + edge * 0.65, 0.2, 0.46)
            : clamp(0.29 - edge * 0.65, 0.17, 0.42);
          const errorDropRoll = Math.random() < 0.065;

          if (errorDropRoll) {
            // DROPPED FLY BALL / BOBBLED GROUND BALL ERROR!
            if (isBottom) oErrors++;
            else uErrors++;
            let runs = 0;
            if (bases[2]) runs++;
            bases = [true, bases[0], bases[1]];
            if (isBottom) userScore += runs;
            else oppScore += runs;
            const dropSpot = [pick([0.32, 0.5, 0.68]), 0.28];

            events.push({
              step: step++,
              period: inning,
              inning,
              isBottom,
              clockText: halfStr,
              hudSub: `${halfStr} • ${outs} OUT • FIELDING ERROR!`,
              outs,
              balls,
              strikes,
              basesBefore,
              basesAfter: [...bases],
              cameraMode: 'duel-to-diamond',
              hitLanding: dropSpot,
              relayTarget: [0.66, 0.58],
              passOutcome: 'dropped',
              team: battingTeam,
              possession: battingTeam,
              pointsDelta: runs,
              userScore,
              oppScore,
              playType: 'error-drop',
              ballFrom: [0.5, 0.82],
              ballTo: dropSpot,
              callout: 'DROPPED! ERROR!',
              headline: isBottom
                ? `DROPPED BALL! ${opponentName} Fielder Clangs the Fly Ball — ${batter.name} Safe!`
                : `FIELDING ERROR! Fly Ball Pops Out of the Glove!`,
              detail: `Ball rolls loose on the grass as runners advance safely!`
            });
            continue;
          }

          if (Math.random() < hitProb) {
            if (isBottom) uHits++;
            else oHits++;
            const hitRoll = Math.random();
            let runs = 0;
            let hitType = 'single';
            let landing = [pick([0.3, 0.5, 0.7]), 0.34];

            if (hitRoll < 0.2) {
              hitType = 'homerun';
              runs = bases.filter(Boolean).length + 1;
              bases = [false, false, false];
              landing = [randInt(22, 78) / 100, 0.04];
            } else if (hitRoll < 0.48) {
              hitType = 'double';
              if (bases[2]) runs++;
              if (bases[1]) runs++;
              const r1Scores = bases[0] && Math.random() < 0.55;
              if (r1Scores) runs++;
              bases = [false, true, bases[0] && !r1Scores];
              landing = [pick([0.22, 0.78]), 0.2];
            } else {
              hitType = 'single';
              if (bases[2]) runs++;
              const r2Scores = bases[1] && Math.random() < 0.7;
              if (r2Scores) runs++;
              bases = [true, bases[0], bases[1] && !r2Scores];
              landing = [randInt(28, 72) / 100, 0.34];
            }

            if (isBottom) {
              userScore += runs;
              creditStar(batter, runs + 1);
            } else {
              oppScore += runs;
            }
            const walkOff = inning >= 9 && isBottom && userScore > oppScore;

            events.push({
              step: step++,
              period: inning,
              inning,
              isBottom,
              clockText: halfStr,
              hudSub: `${halfStr} • ${outs} OUT • ${balls}-${strikes} COUNT`,
              outs,
              balls,
              strikes,
              basesBefore,
              basesAfter: [...bases],
              cameraMode: 'duel-to-diamond',
              hitLanding: landing,
              relayTarget: hitType === 'double' ? [0.5, 0.3] : [0.5, 0.58],
              passOutcome: hitType === 'homerun' ? null : 'caught',
              team: battingTeam,
              possession: battingTeam,
              pointsDelta: runs,
              userScore,
              oppScore,
              playType: hitType,
              ballFrom: [0.5, 0.82],
              ballTo: landing,
              callout: walkOff
                ? 'WALK-OFF WINNER!'
                : hitType === 'homerun'
                  ? `HOME RUN!${runs > 1 ? ` +${runs}` : ''}`
                  : runs > 0
                    ? `RBI ${hitType.toUpperCase()} +${runs}!`
                    : `${hitType.toUpperCase()}!`,
              headline:
                battingTeam === 'user'
                  ? hitType === 'homerun'
                    ? `⚾ CRUSHED! ${batter.name} #${batter.jersey} Launches a ${runs}-Run Home Run!`
                    : `⚾ ${batter.name} #${batter.jersey} Lines a Clean ${hitType === 'double' ? 'Gap Double' : 'Single'}${runs ? ` (+${runs} RBI)` : ''}!`
                  : hitType === 'homerun'
                    ? `${opponentName} Belted Over the Outfield Wall (+${runs})`
                    : `${opponentName} Base Hit Into the Outfield${runs ? ` (+${runs})` : ''}`,
              detail:
                hitType === 'homerun'
                  ? `No doubt about it — outfielder just watches it sail into the bleachers!`
                  : `Outfielderfires the cutoff relay throw back into the infield.`
            });

            if (walkOff) break;
          } else {
            // OUT RECORDED: Strikeout, Diving/Fly Catch, or Crisp Infield Throw to 1st / 6-4-3 DP!
            const isStrikeout = Math.random() < 0.44;
            const isDP = !isStrikeout && bases[0] && outs < 2 && Math.random() < 0.48;
            const isFlyCatch = !isStrikeout && !isDP && Math.random() < 0.55;
            outs = Math.min(3, outs + (isDP ? 2 : 1));
            if (isDP) bases[0] = false;
            if (isStrikeout) {
              if (!isBottom) { uK++; creditStar(pitcher, 1); }
              else oK++;
            }

            if (outs === 3 || isDP || basesBefore.some(Boolean) || Math.random() < 0.36) {
              const land = isFlyCatch
                ? [pick([0.28, 0.5, 0.72]), 0.22]
                : [0.42, 0.46];
              events.push({
                step: step++,
                period: inning,
                inning,
                isBottom,
                clockText: halfStr,
                hudSub: `${halfStr} • ${outs} OUT • ${balls}-2 COUNT`,
                outs,
                balls,
                strikes: 2,
                basesBefore,
                basesAfter: outs >= 3 ? [false, false, false] : [...bases],
                cameraMode: isStrikeout ? 'duel-only' : 'duel-to-diamond',
                hitLanding: land,
                relayTarget: [0.67, 0.58], // 1st Base throw!
                passOutcome: isStrikeout ? null : 'caught',
                team: isBottom ? 'opp' : 'user',
                possession: battingTeam,
                pointsDelta: 0,
                userScore,
                oppScore,
                playType: isStrikeout ? 'strikeout' : isDP ? 'double-play' : isFlyCatch ? 'fly-catch' : 'ground-out',
                ballFrom: [0.5, 0.52],
                ballTo: [0.5, 0.82],
                callout: isStrikeout
                  ? 'STRIKE THREE! K'
                  : isDP
                    ? '6-4-3 DOUBLE PLAY!'
                    : isFlyCatch
                      ? 'FLY BALL CAUGHT!'
                      : 'THROWN OUT AT 1ST!',
                headline: isStrikeout
                  ? `${!isBottom ? `${pitcher.name} #${pitcher.jersey}` : opponentName} Paints 100 MPH Corner Heat — Strike Three!`
                  : isDP
                    ? `${!isBottom ? `${star4.name} #${star4.jersey}` : opponentName} Snags Grounder & Turns 6-4-3 Double Play!`
                    : isFlyCatch
                      ? `Fly Ball Tracked Down & Caught Cleanly in the Outfield (Out #${outs})`
                      : `Sharp Grounder Gloved & Fired Across the Diamond to 1st Base — OUT!`,
                detail: outs >= 3 ? `Three away — retiring the side.` : `${outs} out${outs > 1 ? 's' : ''} in the ${inning}th.`
              });
            }
          }
        }
      }
    }

    boxStats = [
      { label: 'Base Hits (H)', user: uHits, opp: oHits },
      { label: 'Fielding Errors (E)', user: uErrors, opp: oErrors },
      { label: 'Pitcher Strikeouts (K)', user: uK, opp: oK }
    ];
  }

  // Overtime / Extra Innings Tiebreaker
  if (userScore === oppScore) {
    const userClutchWin = Math.random() < clamp(0.54 + edge, 0.28, 0.8);
    const otPts = sportId === 'football' ? 6 : sportId === 'basketball' ? 3 : 1;
    if (userClutchWin) {
      userScore += otPts;
      creditStar(star1, 3);
      events.push({
        step: events.length,
        period: sport.totalPeriods + 1,
        inning: 10,
        isBottom: true,
        outs: 1,
        balls: 3,
        strikes: 2,
        basesBefore: [true, true, false],
        basesAfter: [false, false, false],
        cameraMode: 'duel-to-diamond',
        hitLanding: [0.5, 0.04],
        clockText: sportId === 'baseball' ? '▼ BOT 10' : 'OVERTIME',
        hudSub: 'SUDDEN DEATH WALK-OFF',
        team: 'user',
        possession: 'user',
        pointsDelta: otPts,
        userScore,
        oppScore,
        playType: sportId === 'baseball' ? 'homerun' : sportId === 'hockey' ? 'goal' : sportId === 'basketball' ? 'three' : 'pass-td',
        passOutcome: sportId === 'baseball' ? null : 'caught',
        shotMade: true,
        routeType: 'post',
        passerIdx: 0,
        targetIdx: 2,
        shooterSlot: 1,
        goalLamp: 'right',
        scrimmageX: 0.52,
        firstDownX: 0.915,
        ballFrom: [0.48, 0.5],
        catchSpot: [0.74, 0.3],
        endSpot: [0.94, sportId === 'baseball' ? 0.05 : 0.45],
        ballTo: [0.94, sportId === 'baseball' ? 0.05 : 0.45],
        callout: 'OT WALK-OFF!!',
        headline: `🏆 OVERTIME WALK-OFF WINNER!`,
        detail: `${star1.name} #${star1.jersey} delivers the sudden-death dagger for ${franchise.teamName}!`
      });
    } else {
      oppScore += otPts;
      events.push({
        step: events.length,
        period: sport.totalPeriods + 1,
        inning: 10,
        isBottom: false,
        outs: 2,
        balls: 2,
        strikes: 2,
        basesBefore: [false, true, false],
        basesAfter: [true, false, false],
        cameraMode: 'duel-to-diamond',
        hitLanding: [0.3, 0.25],
        clockText: sportId === 'baseball' ? '▲ TOP 10' : 'OVERTIME',
        hudSub: 'OVERTIME FINAL',
        team: 'opp',
        possession: 'opp',
        pointsDelta: otPts,
        userScore,
        oppScore,
        playType: sportId === 'baseball' ? 'double' : sportId === 'hockey' ? 'goal' : sportId === 'basketball' ? 'three' : 'pass-td',
        passOutcome: 'caught',
        shotMade: true,
        routeType: 'go',
        passerIdx: 0,
        targetIdx: 1,
        shooterSlot: 1,
        goalLamp: 'left',
        scrimmageX: 0.48,
        firstDownX: 0.085,
        ballFrom: [0.52, 0.5],
        catchSpot: [0.26, 0.32],
        endSpot: [0.06, 0.45],
        ballTo: [0.06, 0.45],
        callout: 'OT FINAL',
        headline: `${opponentName} Edges Ahead in Overtime`,
        detail: `Sudden-death thriller goes down to the wire.`
      });
    }
  }

  let mvpId = star1.id;
  let topVal = -1;
  for (const [pid, val] of mvpTracker.entries()) {
    if (val > topVal) {
      topVal = val;
      mvpId = pid;
    }
  }
  const mvpCard = franchise.roster.find((c) => c.id === mvpId) || star1;

  return {
    sportId,
    userTeamName: franchise.teamName,
    opponentName,
    userOvr: Math.round(baseUserOvr),
    opponentOvr,
    userWon: userScore > oppScore,
    finalUserScore: userScore,
    finalOppScore: oppScore,
    mvpName: `${mvpCard.name} #${mvpCard.jersey}`,
    mvpId: mvpCard.id || null,
    boxStats,
    events
  };
}
