// Erkennt iPhone/iPad (auch iPadOS, das sich als Mac ausgibt).
export function isAppleMobile({ userAgent = '', platform = '', maxTouchPoints = 0 } = {}) {
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}
