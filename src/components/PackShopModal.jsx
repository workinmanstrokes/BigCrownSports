import React, { useState } from 'react';
import { Scissors, Sparkles, Check } from 'lucide-react';
import { PACK_CATALOG, SPORTS } from '../data/sportsConfig.js';
import { PlayerCard } from './PlayerCard.jsx';
import { playPackRip, playCardReveal } from '../utils/soundFx.js';

export function PackShopView({
  save,
  activeSport,
  teamColors,
  onBuyPack,
  onBuySupply
}) {
  const [rippingStage, setRippingStage] = useState(null);
  const sport = SPORTS[activeSport];

  function triggerPurchase(pack, currency) {
    // Pure single-sport packs for this game!
    const pulled = onBuyPack(pack, currency, activeSport);
    if (!pulled) return;
    setRippingStage({
      pack,
      cards: pulled,
      unwrapped: false,
      revealed: {}
    });
  }

  function handleUnwrapFoil() {
    playPackRip();
    setRippingStage((prev) => ({ ...prev, unwrapped: true }));
  }

  function revealOne(idx, item) {
    if (rippingStage.revealed[idx]) return;
    const tier = item.kind === 'player' ? item.card.tier : item.impact?.tier || item.tier || 'silver';
    playCardReveal(tier);
    setRippingStage((prev) => ({
      ...prev,
      revealed: { ...prev.revealed, [idx]: true }
    }));
  }

  function revealAll() {
    const all = {};
    let topTier = 'silver';
    rippingStage.cards.forEach((item, idx) => {
      all[idx] = true;
      if (item.kind === 'player' && item.card.tier === 'legend') topTier = 'legend';
    });
    playCardReveal(topTier);
    setRippingStage((prev) => ({ ...prev, revealed: all }));
  }

  return (
    <div className="space-y-6">
      {/* Foil Tear-Top Pack Ceremony Modal */}
      {rippingStage && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 overflow-y-auto">
          {!rippingStage.unwrapped ? (
            <div className="text-center space-y-5 p-6">
              <div className="inline-block px-5 py-2 rounded-full bg-amber-300 text-slate-950 font-bigwin text-base sm:text-lg shadow">
                ✂️ TAP THE FOIL PACK TO TEAR IT OPEN!
              </div>
              <button
                onClick={handleUnwrapFoil}
                className={`w-68 h-92 rounded-3xl bg-gradient-to-b ${rippingStage.pack.gradient} border-4 border-amber-300 shadow-2xl flex flex-col justify-between overflow-hidden cursor-pointer pack-shake mx-auto text-white`}
              >
                <div className="w-full bg-amber-300 text-slate-950 border-b-2 border-dashed border-slate-900 py-2.5 px-4 flex items-center justify-between font-bigwin text-xs">
                  <span className="inline-flex items-center gap-1">
                    <Scissors className="w-4 h-4" /> TEAR HERE
                  </span>
                  <span>▶▶▶</span>
                </div>

                <div className="px-5 text-center space-y-2">
                  <div className="inline-block px-3 py-0.5 rounded-full bg-amber-300 font-bigwin text-xs text-slate-950">
                    {sport.emoji} {sport.shortName.toUpperCase()} • {rippingStage.pack.badge}
                  </div>
                  <div className="font-bigwin text-2xl sm:text-3xl text-white leading-tight">
                    {rippingStage.pack.name}
                  </div>
                  <p className="text-xs font-semibold text-slate-100">{rippingStage.pack.subtitle}</p>
                </div>

                <div className="bg-black/45 py-3 font-bigwin text-xs text-amber-300 tracking-wide">
                  ★ {sport.gameTitle} TRADING CARDS ★
                </div>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-6xl space-y-5 my-auto">
              <div className="bg-white rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3 shadow-lg">
                <h3 className="font-bigwin text-xl sm:text-2xl text-slate-950">
                  PACK OPENED! TAP EACH CARD TO FLIP
                </h3>
                <div className="flex items-center gap-2.5">
                  <button onClick={revealAll} className="bw-btn bw-btn-gold px-5 py-2 font-bigwin text-sm">
                    FLIP ALL
                  </button>
                  <button
                    onClick={() => setRippingStage(null)}
                    className="bw-btn bw-btn-green px-6 py-2 font-bigwin text-sm inline-flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> DONE
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {rippingStage.cards.map((item, idx) => {
                  const isUp = Boolean(rippingStage.revealed[idx]);
                  if (!isUp) {
                    const isLegendary =
                      (item.kind === 'player' && item.card.tier === 'legend') ||
                      item.impact?.tier === 'legend';
                    return (
                      <button
                        key={idx}
                        onClick={() => revealOne(idx, item)}
                        className={`h-80 rounded-[22px] border-4 flex flex-col items-center justify-center gap-3 cursor-pointer transition hover:scale-102 shadow-xl ${
                          isLegendary
                            ? 'bg-gradient-to-b from-purple-800 to-indigo-950 border-amber-300 text-white'
                            : 'bg-gradient-to-b from-slate-800 to-slate-950 border-amber-400 text-white'
                        }`}
                      >
                        <Sparkles className="w-11 h-11 text-amber-300 animate-pulse" />
                        <span className="font-bigwin text-2xl text-white">{sport.gameTitle}</span>
                        <span className="px-3.5 py-1 rounded-full bg-amber-300 text-xs font-extrabold text-slate-950">
                          {isLegendary ? '★ HOF GLOW — TAP! ★' : 'TAP TO FLIP'}
                        </span>
                      </button>
                    );
                  }

                  if (item.kind === 'player') {
                    return <PlayerCard key={idx} card={item.card} teamColors={teamColors} />;
                  }

                  if (item.kind === 'impact') {
                    const sp = SPORTS[item.sportId];
                    return (
                      <div
                        key={idx}
                        className="rounded-[22px] bg-white border-4 border-orange-500 p-4 flex flex-col justify-between text-center shadow-xl text-slate-900"
                      >
                        <span className="font-bigwin text-xs px-3 py-1 rounded-full bg-orange-600 text-white mx-auto">
                          ⚡ {sp.shortName} CLUTCH
                        </span>
                        <div className="my-4">
                          <div className="text-5xl mb-2">{item.impact.icon}</div>
                          <div className="font-bigwin text-xl text-slate-950">
                            {item.impact.name}
                          </div>
                          <p className="text-xs font-semibold text-slate-600 mt-1.5">{item.impact.desc}</p>
                        </div>
                        <span className="font-bigwin text-sm text-orange-950 bg-orange-100 border border-orange-300 py-1.5 rounded-xl">
                          +{item.impact.bonus} GAME SWING
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={idx}
                      className="rounded-[22px] bg-white border-4 border-emerald-600 p-4 flex flex-col justify-between text-center shadow-xl text-slate-900"
                    >
                      <span className="font-bigwin text-xs px-3 py-1 rounded-full bg-emerald-700 text-white mx-auto">
                        LOCKER ROOM CARD
                      </span>
                      <div className="my-4">
                        <div className="text-5xl mb-2">{item.kind === 'contract' ? '🎟️' : '⚡'}</div>
                        <div className="font-bigwin text-xl text-slate-950">{item.title}</div>
                      </div>
                      <span className="font-bigwin text-xs text-emerald-950 bg-emerald-100 border border-emerald-300 py-1.5 rounded-xl">
                        ADDED TO LOCKER ROOM
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top Pack Header */}
      <div className="bw-panel p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-bigwin text-2xl text-slate-950">
            {sport.emoji} {sport.gameTitle} — CARD PACK SHOP
          </h2>
          <p className="text-sm font-medium text-slate-600">
            Every pack contains pure {sport.shortName} Players, {sport.shortName} Clutch Cards, Contracts &amp; Skill Boosts!
          </p>
        </div>
        <span className="px-4 py-1.5 rounded-full bg-amber-300 text-slate-950 font-bigwin text-xs">
          100% {sport.shortName.toUpperCase()} CARDS
        </span>
      </div>

      {/* High-Contrast Foil Card Packs Shelf */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {PACK_CATALOG.map((pack) => {
          const canCoins = pack.costCoins > 0 && save.coins >= pack.costCoins;
          const canBucks = pack.costBucks > 0 && save.bigBucks >= pack.costBucks;

          return (
            <div
              key={pack.id}
              className={`rounded-3xl bg-gradient-to-b ${pack.gradient} border-2 ${pack.border} p-4 flex flex-col justify-between gap-4 shadow-md text-white`}
            >
              <div>
                <div className="border-b border-dashed border-white/30 pb-2.5 flex items-center justify-between">
                  <span className="font-bigwin text-xs px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950">
                    {pack.badge}
                  </span>
                  <span className="font-bigwin text-xs text-amber-200">{pack.cardCount} CARDS</span>
                </div>

                <div className="my-5 text-center space-y-2">
                  <div className="text-4xl">{sport.emoji}</div>
                  <h3 className="font-bigwin text-xl text-white leading-tight">
                    {pack.name}
                  </h3>
                  <p className="text-xs font-medium text-slate-200 leading-relaxed">{pack.subtitle}</p>
                </div>
              </div>

              <div className="space-y-2">
                {pack.costCoins > 0 && (
                  <button
                    onClick={() => triggerPurchase(pack, 'coins')}
                    disabled={!canCoins}
                    className="w-full bw-btn bw-btn-gold py-2.5 px-3 font-bigwin text-sm"
                  >
                    🪙 {pack.costCoins.toLocaleString()} COINS
                  </button>
                )}
                {pack.costBucks > 0 && (
                  <button
                    onClick={() => triggerPurchase(pack, 'bucks')}
                    disabled={!canBucks}
                    className="w-full bw-btn bw-btn-green py-2.5 px-3 font-bigwin text-sm"
                  >
                    💎 {pack.costBucks} CROWN GEMS
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Locker Room Consumables Refill */}
      <div className="bw-panel p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="font-bigwin text-lg text-slate-950">
            LOCKER ROOM CONTRACT &amp; SKILL REFILLS
          </div>
          <p className="text-sm font-medium text-slate-600">
            Running low on Contracts or Skill Boosts? Grab a 3-pack with Coins anytime.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => onBuySupply('contracts')}
            disabled={save.coins < 500}
            className="bw-btn bw-btn-gold px-4 py-2.5 font-bigwin text-xs sm:text-sm"
          >
            🎟️ +3 CONTRACTS (500 🪙)
          </button>
          <button
            onClick={() => onBuySupply('boosts')}
            disabled={save.coins < 600}
            className="bw-btn bw-btn-blue px-4 py-2.5 font-bigwin text-xs sm:text-sm"
          >
            ⚡ +3 SKILL BOOSTS (600 🪙)
          </button>
        </div>
      </div>
    </div>
  );
}
