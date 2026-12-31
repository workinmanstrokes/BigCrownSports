import React from 'react';
import { Pencil, Zap, FileSignature, Award, Trash2, Check } from 'lucide-react';
import { SPORTS } from '../data/sportsConfig.js';
import { BigWinBobblePlayer } from './BigWinAvatar.jsx';

const CARD_FRAMES = {
  bronze: {
    outer: 'from-[#b45309] to-[#78350f] border-[#92400e]',
    ribbon: 'bg-[#78350f] text-white',
    stageBg: 'from-amber-100 to-orange-50',
    bar: 'bg-[#b45309]',
    label: 'BRONZE'
  },
  silver: {
    outer: 'from-[#64748b] to-[#334155] border-[#475569]',
    ribbon: 'bg-[#334155] text-white',
    stageBg: 'from-slate-200 to-slate-50',
    bar: 'bg-[#334155]',
    label: 'SILVER'
  },
  gold: {
    outer: 'from-[#f59e0b] to-[#b45309] border-[#b45309]',
    ribbon: 'bg-[#fef08a] text-slate-950',
    stageBg: 'from-amber-100 to-yellow-50',
    bar: 'bg-[#d97706]',
    label: 'GOLD PRO'
  },
  allstar: {
    outer: 'from-[#2563eb] to-[#1e3a8a] border-[#1d4ed8]',
    ribbon: 'bg-[#1d4ed8] text-white',
    stageBg: 'from-sky-100 to-blue-50',
    bar: 'bg-[#2563eb]',
    label: 'BIG STAR'
  },
  legend: {
    outer: 'holo-card from-[#7e22ce] via-[#db2777] to-[#4f46e5] border-[#6b21a8]',
    ribbon: 'bg-[#4c1d95] text-yellow-200',
    stageBg: 'from-purple-100 via-amber-50 to-sky-100',
    bar: 'bg-[#7e22ce]',
    label: '★ HOF LEGEND ★'
  }
};

export function PlayerCard({
  card,
  teamColors = { primary: '#16a34a', secondary: '#facc15' },
  isStarter = false,
  canBoost = false,
  canResign = false,
  onEquip,
  onRename,
  onBoost,
  onResign,
  onRetireOrSell
}) {
  const frame = CARD_FRAMES[card.tier] || CARD_FRAMES.silver;
  const sport = SPORTS[card.sportId];
  const expired = card.gamesLeft <= 0;
  const canStillResign = card.resignsLeft > 0;

  return (
    <div
      className={`rounded-[22px] bg-gradient-to-b ${frame.outer} border-2 p-1.5 shadow-md transition hover:-translate-y-0.5`}
    >
      <div className="rounded-[17px] bg-white text-slate-900 overflow-hidden flex flex-col h-full">
        {/* Top Tier Ribbon */}
        <div className={`px-3 py-1.5 flex items-center justify-between ${frame.ribbon}`}>
          <span className="font-bigwin text-xs tracking-wide">{frame.label}</span>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-[11px] font-bold text-white">
            {card.pos}
          </span>
        </div>

        {/* Crisp Light Portrait Stage */}
        <div className={`relative bg-gradient-to-b ${frame.stageBg} pt-2 pb-1 flex flex-col items-center border-b border-slate-200`}>
          {/* High-Contrast OVR Badge */}
          <div className="absolute top-2 left-2 w-11 h-11 rounded-xl bg-slate-900 border-2 border-amber-400 shadow flex flex-col items-center justify-center">
            <span className="font-bigwin text-lg leading-none text-amber-300">{card.ovr}</span>
            <span className="text-[8px] font-bold uppercase text-white leading-none mt-0.5">OVR</span>
          </div>

          {isStarter && (
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-sm">
              STARTER
            </span>
          )}

          <BigWinBobblePlayer
            card={card}
            primaryColor={teamColors.primary}
            secondaryColor={teamColors.secondary}
            size="md"
          />
        </div>

        {/* Crisp White Nameplate with Pure Dark Ink (16:1 contrast) */}
        <div className="bg-white px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <div className="font-bigwin text-base text-slate-950 truncate leading-tight">
              {card.name}
            </div>
            <div className="text-xs text-slate-600 font-semibold truncate">{card.vibe}</div>
          </div>
          {onRename && (
            <button
              onClick={() => onRename(card)}
              title="Rename Your Player!"
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* High-Contrast Horizontal Skill Meters */}
        <div className="p-3 space-y-2 bg-slate-50 flex-1">
          {sport.statLabels.map((lbl, idx) => {
            const val = card.stats[idx];
            return (
              <div key={lbl} className="flex items-center gap-2 text-xs font-bold">
                <span className="w-16 text-slate-700 truncate">{lbl}</span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    style={{ width: `${val}%` }}
                    className={`h-full ${frame.bar} rounded-full`}
                  />
                </div>
                <span className="w-6 text-right font-bigwin text-xs text-slate-950">{val}</span>
              </div>
            );
          })}
        </div>

        {/* Perforated Contract Stub (Dark Brown Ink on Cream OR White on Crimson) */}
        <div
          className={`px-3 py-1.5 flex items-center justify-between text-xs font-bold border-t border-dashed ${
            expired
              ? 'bg-rose-700 text-white border-rose-900'
              : 'bg-amber-100 text-amber-950 border-amber-300'
          }`}
        >
          <span>{expired ? '⚠️ NO CONTRACT' : `🎟️ ${card.gamesLeft} Games`}</span>
          <span>🔄 {card.resignsLeft} Re-Signs</span>
        </div>

        {/* Crisp Action Buttons */}
        {(onEquip || onBoost || onResign || onRetireOrSell) && (
          <div className="p-2 bg-white border-t border-slate-200 flex items-center gap-1.5">
            {!isStarter && onEquip && (
              <button
                onClick={() => onEquip(card)}
                className="flex-1 bw-btn bw-btn-green py-1.5 px-2 text-xs font-bigwin inline-flex items-center justify-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> START
              </button>
            )}

            {onBoost && card.boostApplied < card.boostCap && (
              <button
                onClick={() => onBoost(card)}
                disabled={!canBoost}
                title="Apply Skill Boost Card (+1 All Skills!)"
                className="bw-btn bw-btn-blue py-1.5 px-2.5 text-xs font-bigwin inline-flex items-center gap-1"
              >
                <Zap className="w-3.5 h-3.5 text-amber-600" /> +1
              </button>
            )}

            {onResign && (expired || card.gamesLeft <= 2) && canStillResign && (
              <button
                onClick={() => onResign(card)}
                disabled={!canResign}
                className="flex-1 bw-btn bw-btn-gold py-1.5 px-2 text-xs font-bigwin inline-flex items-center justify-center gap-1"
              >
                <FileSignature className="w-3.5 h-3.5" /> SIGN
              </button>
            )}

            {onRetireOrSell && (!isStarter || (expired && !canStillResign)) && (
              <button
                onClick={() => onRetireOrSell(card)}
                title={card.ovr >= 78 ? 'Induct into Hall of Fame (+Crown Gems!)' : 'Trade In for Coins'}
                className="bw-btn bw-btn-red py-1.5 px-2 text-xs"
              >
                {card.ovr >= 78 ? <Award className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
