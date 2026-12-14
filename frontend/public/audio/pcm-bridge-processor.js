/**
 * AudioWorkletProcessor that taps contiguous Float32 audio frames from Retell AI's
 * WebRTC AnalyserNode, resamples them to 24kHz mono PCM16, and posts Int16Array
 * chunks back to the main thread for streaming to D-ID Echo LiveKit.
 */
class PcmBridgeProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetSampleRate = (options && options.processorOptions && options.processorOptions.targetSampleRate) || 24000;
    this.chunkSize = 480; // 20ms at 24kHz for low-latency D-ID lip-sync
    this.buffer = new Int16Array(this.chunkSize);
    this.offset = 0;
    this.srcPos = 0;
    this.prevSample = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0 || !input[0] || input[0].length === 0) {
      return true;
    }

    const channel = input[0];
    const ratio = sampleRate / this.targetSampleRate;

    if (Math.abs(ratio - 1) < 0.001) {
      for (let i = 0; i < channel.length; i++) {
        this.pushSample(channel[i]);
      }
      return true;
    }

    // Linear interpolation resampler from AudioContext sampleRate -> 24000 Hz
    while (this.srcPos < channel.length) {
      const idx = Math.floor(this.srcPos);
      const frac = this.srcPos - idx;
      const s0 = idx === 0 && this.srcPos < 1 ? this.prevSample : channel[idx];
      const s1 = idx + 1 < channel.length ? channel[idx + 1] : channel[idx];
      const interpolated = s0 + (s1 - s0) * frac;
      this.pushSample(interpolated);
      this.srcPos += ratio;
    }
    this.prevSample = channel[channel.length - 1];
    this.srcPos -= channel.length;
    return true;
  }

  pushSample(sample) {
    const clamped = Math.max(-1, Math.min(1, sample));
    this.buffer[this.offset++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    if (this.offset >= this.chunkSize) {
      let sumSq = 0;
      for (let i = 0; i < this.chunkSize; i++) {
        const norm = this.buffer[i] / 0x8000;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / this.chunkSize);
      const copy = new Int16Array(this.buffer);
      this.port.postMessage({ pcm: copy.buffer, rms }, [copy.buffer]);
      this.offset = 0;
    }
  }
}

registerProcessor("pcm-bridge-processor", PcmBridgeProcessor);
