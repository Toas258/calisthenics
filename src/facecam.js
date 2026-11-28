// Frontkamera + Gesichtserkennung (MediaPipe, läuft komplett auf dem Gerät, nichts wird gespeichert oder gesendet).
// Liefert pro Bild die Gesichtshöhe als Anteil der Bildhöhe oder null, wenn kein Gesicht zu sehen ist.
const BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
let detectorPromise = null;

function loadDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const { FilesetResolver, FaceDetector } = await import(`${BASE}vision_bundle.mjs`);
      const fileset = await FilesetResolver.forVisionTasks(`${BASE}wasm`);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: `${BASE}blaze_face_short_range.tflite`, delegate },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      });
      try {
        return await FaceDetector.createFromOptions(fileset, opts('GPU'));
      } catch {
        return await FaceDetector.createFromOptions(fileset, opts('CPU'));
      }
    })();
    detectorPromise.catch(() => { detectorPromise = null; });
  }
  return detectorPromise;
}

/**
 * Startet Kamera und Erkennung. onSize(size|null) etwa 15-mal pro Sekunde.
 * isCancelled(): true, wenn der Zähler inzwischen geschlossen wurde – dann geht die Kamera sofort wieder aus.
 * @returns {Promise<(() => void) | null>} Funktion zum Stoppen, null wenn abgebrochen
 */
export async function startFaceCam(video, onSize, isCancelled = () => false) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Kamera wird hier nicht unterstützt.');
  // Erst die Erkennung laden (beim ersten Mal ~12 MB), dann die Kamera einschalten:
  // So ist die Kamera nie an, während noch geladen wird.
  const detector = await loadDetector();
  if (isCancelled()) return null;
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
    audio: false,
  });
  let stopped = false;
  let timer = null;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  try {
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.srcObject = stream;
    await video.play();
    if (isCancelled()) { stop(); return null; }
    let lastTs = 0;
    const loop = () => {
      if (stopped) return;
      if (video.readyState >= 2 && video.videoHeight) {
        const ts = Math.max(performance.now(), lastTs + 1);
        lastTs = ts;
        try {
          const res = detector.detectForVideo(video, ts);
          const d = res.detections?.[0];
          onSize(d ? d.boundingBox.height / video.videoHeight : null);
        } catch { onSize(null); }
      }
      timer = setTimeout(loop, 66);
    };
    loop();
  } catch (err) {
    stop();
    throw err;
  }
  return stop;
}
