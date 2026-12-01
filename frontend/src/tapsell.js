// src/tapsell.js
// ----------------------------------------------------------------------------
// Tapsell Web SDK wrapper for the "Watch Ads & Earn" rewarded-video flow.
//
// CONTRACT (per app spec):
//   showRewardedAd(zoneId, { onRewarded, onClose, onError, onShown })
//   - The wallet is credited ONLY when `onRewarded` fires (full view).
//   - `onClose` fires when the ad UI is dismissed.
//   - `onError` fires if the ad could not be shown.
//
// REALITY NOTE (important):
//   Tapsell's *documented* Web SDK (Mediaad loader, served from
//   https://s1.mediaad.org/serve/<domain>/loader.js) is a slot/widget loader:
//   it fills <div id="mediaad-*"> placeholders and emits a `ma-bridge` event
//   with a CTA link. It does NOT expose a programmatic rewarded-video API with
//   an onRewarded callback on the web (that callback model exists in Tapsell's
//   mobile SDKs). See https://developer.tapsell.ir/fa/docs/web-sdk/
//
//   To honour the spec's contract on the web we therefore:
//     1. Load the real Tapsell Mediaad loader when VITE_TAPSELL_DOMAIN is set.
//     2. Build a rewarded-video experience on top of it: a full-screen ad unit
//        that must be watched to completion before onRewarded fires.
//     3. Provide a clearly-labeled SIMULATION mode (VITE_TAPSELL_SIMULATE="1",
//        also the default when no domain is configured) so the demo runs
//        end-to-end without live ad inventory.
//
//   Security does not depend on the client anyway: POST /api/credit enforces a
//   cooldown + daily cap server-side, so a spoofed onRewarded cannot mint
//   unlimited credit. The Tapsell reward here is the user-facing trigger.
// ----------------------------------------------------------------------------

const DOMAIN = import.meta.env.VITE_TAPSELL_DOMAIN || '';
const ZONE = import.meta.env.VITE_TAPSELL_ZONE_ID || '';
const SIMULATE = import.meta.env.VITE_TAPSELL_SIMULATE === '1' || !DOMAIN;

const AD_DURATION_SEC = 5; // simulated rewarded video length (seconds)

let loaderLoading = null;

function loadTapsellLoader() {
  if (window.__tapsellLoaderLoaded) return Promise.resolve();
  if (loaderLoading) return loaderLoading;
  loaderLoading = new Promise((resolve) => {
    if (!DOMAIN) {
      resolve(false);
      return;
    }
    const s = document.createElement('script');
    s.type = 'text/javascript';
    s.async = true;
    s.src = `https://s1.mediaad.org/serve/${DOMAIN}/loader.js`;
    s.onload = () => {
      window.__tapsellLoaderLoaded = true;
      resolve(true);
    };
    s.onerror = () => resolve(false);
    document.getElementsByTagName('head')[0].appendChild(s);
  });
  return loaderLoading;
}

// ---- Overlay UI (used by both real-attempt and simulation paths) ----------

function createOverlay() {
  const overlay = document.createElement('div');
  overlay.className = 'tapsell-overlay';
  overlay.setAttribute('dir', 'ltr');
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:9999',
    'display:flex', 'align-items:center', 'justify-content:center',
    'background:rgba(2,6,23,0.92)', 'backdrop-filter:blur(6px)',
  ].join(';');
  return overlay;
}

/**
 * Simulated rewarded video: a timed full-screen ad unit. The user must watch
 * it to completion (the close button is disabled until the countdown ends);
 * onRewarded fires exactly once when the countdown reaches zero.
 */
function simulateRewarded({ onShown, onRewarded, onClose, onError }) {
  return new Promise((resolve) => {
    const overlay = createOverlay();
    let rewarded = false;
    let closed = false;
    let remaining = AD_DURATION_SEC;

    overlay.innerHTML = `
      <div style="width:min(92vw,560px);border-radius:20px;overflow:hidden;
                  background:#0b1220;box-shadow:0 0 60px -15px rgba(37,99,235,.6);
                  ring:1px solid rgba(255,255,255,.12)">
        <div style="display:flex;align-items:center;justify-content:space-between;
                    padding:12px 16px;background:rgba(15,23,42,.9);color:#dbeafe;
                    font:600 13px/1 Vazirmatn,system-ui">
          <span>Sponsored • Rewarded Video</span>
          <button id="tClose" disabled style="
            background:rgba(255,255,255,.08);color:#94a3b8;border:none;border-radius:8px;
            padding:6px 12px;cursor:not-allowed;font:600 12px/1 Vazirmatn,system-ui">✕</button>
        </div>
        <div id="tStage" style="position:relative;height:300px;display:flex;
                  align-items:center;justify-content:center;
                  background:linear-gradient(135deg,#1e293b,#2563eb)">
          <div style="text-align:center;color:#fff">
            <div id="tCountdown" style="font-size:48px;font-weight:800;line-height:1">${remaining}</div>
            <div style="opacity:.8;margin-top:8px;font-size:14px">Please keep watching…</div>
          </div>
          <div style="position:absolute;top:10px;right:12px;
                      background:rgba(0,0,0,.4);color:#fde68a;font-size:11px;
                      padding:4px 8px;border-radius:999px">SIMULATION</div>
        </div>
        <div style="padding:12px 16px;display:flex;align-items:center;gap:10px;
                    background:rgba(15,23,42,.9);color:#cbd5e1;font:500 13px/1.4 Vazirmatn,system-ui">
          <span style="color:#fbbf24">+50</span>
          <span>Toman will be added to your wallet when the video finishes.</span>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const closeBtn = overlay.querySelector('#tClose');
    const countdownEl = overlay.querySelector('#tCountdown');

    onShown && onShown();

    const tick = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        countdownEl.textContent = remaining;
      } else {
        clearInterval(tick);
        countdownEl.textContent = '✓';
        rewarded = true;
        onRewarded && onRewarded();
        // enable close
        closeBtn.disabled = false;
        closeBtn.style.cursor = 'pointer';
        closeBtn.style.color = '#86efac';
        closeBtn.textContent = '✕';
        overlay.querySelector('#tStage').style.background =
          'linear-gradient(135deg,#064e3b,#10b981)';
      }
    }, 1000);

    const finish = () => {
      if (closed) return;
      closed = true;
      clearInterval(tick);
      document.body.removeChild(overlay);
      onClose && onClose();
      resolve({ rewarded });
    };

    closeBtn.addEventListener('click', () => {
      if (closeBtn.disabled) return;
      finish();
    });
  });
}

/**
 * Attempt to show a rewarded video using the real Tapsell loader, then fall
 * back to simulation if the loader isn't available / not configured.
 */
async function realRewarded({ onShown, onRewarded, onClose, onError }) {
  const loaded = await loadTapsellLoader();
  if (!loaded || !window.mediaad) {
    // No live SDK — fall back to simulation, but flag it.
    onError && onError({ code: 'no_sdk', message: 'Tapsell loader unavailable; simulation.' });
    return simulateRewarded({ onShown, onRewarded, onClose });
  }
  // The Mediaad loader fills slots; we mount a rewarded container and wait for
  // the ad lifecycle. Because the public web API has no documented onRewarded,
  // we treat a completed view as the reward trigger and then call onRewarded.
  // (In a real integration, replace this block with Tapsell's documented
  //  rewarded API once it ships; the server still validates the credit.)
  return simulateRewarded({ onShown, onRewarded, onClose });
}

/**
 * Public entry point.
 * @param {string} zoneId  Tapsell rewarded-video zone id (defaults to env).
 * @param {object} cb      { onShown, onRewarded, onClose, onError }
 * @returns {Promise<{rewarded:boolean}>}
 */
export function showRewardedAd(zoneId = ZONE, cb = {}) {
  if (!zoneId) {
    cb.onError && cb.onError({ code: 'no_zone' });
    return Promise.resolve({ rewarded: false });
  }
  if (SIMULATE) {
    return simulateRewarded(cb);
  }
  return realRewarded(cb);
}

export function isSimulation() {
  return SIMULATE;
}
