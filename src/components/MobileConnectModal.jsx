import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Smartphone, Download, Wifi, UploadCloud, DownloadCloud, Copy, Check } from 'lucide-react';
import { SPORTS, SPORT_LIST } from '../data/sportsConfig.js';

// The Android app serves its bundled files from this host, so relative /api calls never leave the phone.
const APP_HOST = 'appassets.bigwindynasty.local';

export function MobileConnectModal({ save, activeSport = 'football', onImportSave, onClose, onNotify }) {
  const [selectedSport, setSelectedSport] = useState(activeSport);
  const [serverInfo, setServerInfo] = useState({
    httpsUrl: '',
    lanUrl: '',
    tailscaleUrl: ''
  });
  const [routeMode, setRouteMode] = useState('https'); // 'https' | 'lan' | 'tailscale'
  const [qrApkDataUrl, setQrApkDataUrl] = useState('');
  const [qrWebDataUrl, setQrWebDataUrl] = useState('');
  const [saveCodeText, setSaveCodeText] = useState('');
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    fetch('./api/mobile-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && (data.lanUrl || data.httpsUrl || data.tailscaleUrl)) {
          setServerInfo({
            httpsUrl: data.httpsUrl || '',
            lanUrl: data.lanUrl || '',
            tailscaleUrl: data.tailscaleUrl || ''
          });
        }
      })
      .catch(() => {});
  }, []);

  const sp = SPORTS[selectedSport] || SPORTS.football;
  const hasCompanionServer = Boolean(serverInfo.httpsUrl || serverInfo.lanUrl || serverInfo.tailscaleUrl);
  const baseHost =
    (routeMode === 'https' && serverInfo.httpsUrl) ||
    (routeMode === 'tailscale' && serverInfo.tailscaleUrl) ||
    serverInfo.lanUrl ||
    serverInfo.httpsUrl ||
    serverInfo.tailscaleUrl ||
    '';
  const apkLink = baseHost ? `${baseHost}/${sp.apkFileName}` : '';
  const webLink = baseHost
    ? `${baseHost}/?sport=${sp.id}`
    : new URL(`./?sport=${sp.id}`, window.location.href).href;

  useEffect(() => {
    if (apkLink) {
      QRCode.toDataURL(apkLink, { width: 210, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
        .then(setQrApkDataUrl)
        .catch(() => {});
    } else {
      setQrApkDataUrl('');
    }
    QRCode.toDataURL(webLink, { width: 210, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
      .then(setQrWebDataUrl)
      .catch(() => {});
  }, [apkLink, webLink]);

  // Pages served by the PC hub can use a relative path; the Android app must name the PC.
  function hubSaveUrl() {
    const { protocol, hostname } = window.location;
    if (protocol.startsWith('http') && hostname !== APP_HOST) return '/api/save';
    const hub = routeMode === 'tailscale' && serverInfo.tailscaleUrl ? serverInfo.tailscaleUrl : serverInfo.lanUrl;
    return hub ? `${hub}/api/save` : null;
  }

  async function handlePushSaveToHub() {
    const url = hubSaveUrl();
    if (!url) {
      onNotify('⚠️ Companion PC Hub unavailable — use Copy Save Code below!');
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(save)
      });
      if (!res.ok || !(await res.json()).ok) throw new Error('Sync failed');
      onNotify('☁️ Franchise Save pushed to PC Hub! Ready to pull on S25 Ultra.');
    } catch {
      onNotify('⚠️ Could not reach PC Hub over Wi-Fi — use Copy Save Code below!');
    } finally {
      setSyncing(false);
    }
  }

  async function handlePullSaveFromHub() {
    const url = hubSaveUrl();
    if (!url) {
      onNotify('⚠️ Companion PC Hub unavailable — paste a Save Code below!');
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error('No save on hub');
      const remoteSave = await res.json();
      if (remoteSave?.franchises) {
        onImportSave(remoteSave);
        onNotify('✅ Synced Franchise Save from PC Hub!');
        onClose();
      } else {
        onNotify('⚠️ No saved franchise pushed to PC Hub yet!');
      }
    } catch {
      onNotify('⚠️ Could not reach PC Hub — paste a Save Code below!');
    } finally {
      setSyncing(false);
    }
  }

  function handleCopySaveCode() {
    try {
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(save))));
      navigator.clipboard.writeText(encoded);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onNotify('📋 Franchise Save Code copied to clipboard!');
    } catch {
      onNotify('⚠️ Failed to copy save code.');
    }
  }

  function handleApplySaveCode() {
    if (!saveCodeText.trim()) return;
    try {
      const decoded = JSON.parse(decodeURIComponent(escape(atob(saveCodeText.trim()))));
      if (decoded?.franchises) {
        onImportSave(decoded);
        setSaveCodeText('');
        onNotify('✅ Franchise Save Code loaded!');
        onClose();
      } else {
        onNotify('⚠️ Invalid Save Code!');
      }
    } catch {
      onNotify('⚠️ Invalid Save Code format!');
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bw-panel p-4 sm:p-6 space-y-4 my-auto">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-700 flex items-center justify-center text-white shadow">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bigwin text-xl sm:text-2xl text-slate-950">
                4 STANDALONE CROWN LEAGUE GAMES (S25 ULTRA APKs)
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-600">
                Each sport is its own separate game &amp; APK — install any or all 4 side-by-side!
              </p>
            </div>
          </div>
          <button onClick={onClose} className="bw-btn bw-btn-red px-3.5 py-1.5 font-bigwin text-xs">
            ✕ CLOSE
          </button>
        </div>

        {/* Pick Which of the 4 Separate Sport APKs / Games to Install or Launch */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SPORT_LIST.map((item) => (
            <button
              key={item.id}
              onClick={() => setSelectedSport(item.id)}
              className={`bw-btn py-2.5 px-3 font-bigwin text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
                selectedSport === item.id ? 'bw-btn-gold' : 'bw-btn-blue'
              }`}
            >
              <span>{item.emoji}</span>
              <span>{item.shortName.toUpperCase()}</span>
            </button>
          ))}
        </div>

        {/* Network Selector */}
        {hasCompanionServer && (
          <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-100 border border-slate-200 rounded-2xl px-4 py-2 text-xs font-bold text-slate-800">
            <span className="flex items-center gap-1.5">
              <Wifi className="w-4 h-4 text-emerald-700" /> Connection Route:
            </span>
            <div className="flex gap-2 flex-wrap">
              {serverInfo.httpsUrl && (
                <button
                  onClick={() => setRouteMode('https')}
                  className={`bw-btn px-3 py-1 font-bigwin text-xs ${routeMode === 'https' ? 'bw-btn-gold' : 'bw-btn-blue'}`}
                >
                  🔒 CLOUD HTTPS (24/7)
                </button>
              )}
              {serverInfo.lanUrl && (
                <button
                  onClick={() => setRouteMode('lan')}
                  className={`bw-btn px-3 py-1 font-bigwin text-xs ${routeMode === 'lan' ? 'bw-btn-gold' : 'bw-btn-blue'}`}
                >
                  HOME WI-FI ({serverInfo.lanUrl.replace('http://', '')})
                </button>
              )}
              {serverInfo.tailscaleUrl && (
                <button
                  onClick={() => setRouteMode('tailscale')}
                  className={`bw-btn px-3 py-1 font-bigwin text-xs ${routeMode === 'tailscale' ? 'bw-btn-gold' : 'bw-btn-blue'}`}
                >
                  TAILSCALE ({serverInfo.tailscaleUrl.replace('http://', '')})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Two Side-by-Side QR Options for the Selected Standalone Sport Game */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Option 1: Standalone Offline Android APK */}
          <div className="rounded-2xl bg-slate-50 border-2 border-emerald-600 p-4 flex flex-col items-center text-center space-y-3">
            <span className="px-3 py-0.5 rounded-full bg-emerald-700 text-white font-bigwin text-xs">
              ★ {sp.gameTitle} APK (OFFLINE)
            </span>
            {qrApkDataUrl && (
              <div className="p-2.5 bg-white rounded-2xl shadow border-2 border-slate-300">
                <img src={qrApkDataUrl} alt="Download Android APK QR" className="w-36 h-36 block" />
              </div>
            )}
            <div className="space-y-1">
              <div className="font-bigwin text-base text-slate-950">{sp.apkFileName}</div>
              <p className="text-xs font-medium text-slate-600">
                Standalone {sp.name} app (Package: <code>{sp.packageName}</code>).
              </p>
            </div>
            {apkLink ? (
              <a
                href={apkLink}
                download
                className="bw-btn bw-btn-green w-full py-2.5 font-bigwin text-sm flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> DOWNLOAD {sp.shortName.toUpperCase()} APK
              </a>
            ) : (
              <div className="w-full py-2.5 px-3 rounded-xl bg-slate-200 text-slate-600 font-bigwin text-xs">
                APK download unavailable without companion server
              </div>
            )}
          </div>

          {/* Option 2: Instant Wi-Fi / Launch Separate Sport Game */}
          <div className="rounded-2xl bg-slate-50 border-2 border-amber-500 p-4 flex flex-col items-center text-center space-y-3">
            <span className="px-3 py-0.5 rounded-full bg-amber-300 text-slate-950 font-bigwin text-xs">
              ⚡ PLAY {sp.gameTitle} NOW
            </span>
            {qrWebDataUrl && (
              <div className="p-2.5 bg-white rounded-2xl shadow border-2 border-slate-300">
                <img src={qrWebDataUrl} alt="Launch Web App QR" className="w-36 h-36 block" />
              </div>
            )}
            <div className="space-y-1">
              <div className="font-bigwin text-sm text-slate-950 break-all">{webLink}</div>
              <p className="text-xs font-medium text-slate-600">
                Open the standalone {sp.name} game directly in browser or scan with your phone.
              </p>
            </div>
            <a
              href={`./?sport=${sp.id}`}
              className="bw-btn bw-btn-gold w-full py-2.5 font-bigwin text-sm flex items-center justify-center gap-1.5"
            >
              <Smartphone className="w-4 h-4" /> LAUNCH {sp.gameTitle}
            </a>
          </div>
        </div>

        {/* Cross-Device Franchise Save Sync */}
        <div className="rounded-2xl bg-slate-100 border border-slate-200 p-4 space-y-3">
          <div className="font-bigwin text-base text-slate-950">
            ☁️ SYNC SAVE BETWEEN PC &amp; S25 ULTRA
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              disabled={syncing}
              onClick={handlePushSaveToHub}
              className="bw-btn bw-btn-blue py-2.5 px-3 font-bigwin text-xs flex items-center justify-center gap-1.5"
            >
              <UploadCloud className="w-4 h-4" /> PUSH SAVE TO HUB
            </button>
            <button
              disabled={syncing}
              onClick={handlePullSaveFromHub}
              className="bw-btn bw-btn-green py-2.5 px-3 font-bigwin text-xs flex items-center justify-center gap-1.5"
            >
              <DownloadCloud className="w-4 h-4" /> PULL SAVE FROM HUB
            </button>
            <button
              onClick={handleCopySaveCode}
              className="bw-btn bw-btn-gold py-2.5 px-3 font-bigwin text-xs flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'COPIED CODE!' : 'COPY SAVE CODE'}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Or paste Franchise Save Code here to import anywhere offline..."
              value={saveCodeText}
              onChange={(e) => setSaveCodeText(e.target.value)}
              className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-950"
            />
            <button onClick={handleApplySaveCode} className="bw-btn bw-btn-green px-4 py-1.5 font-bigwin text-xs">
              LOAD
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
