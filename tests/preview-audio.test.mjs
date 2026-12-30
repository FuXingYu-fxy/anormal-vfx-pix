import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("停止预览会立即停止音源，重新播放不会再次停止旧音源", async t => {
  const vite = await createServer({
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null }
  });
  t.after(() => vite.close());
  const { playStereoBuffer, stopStereoBuffer } = await vite.ssrLoadModule("/src/utils/audio-player.ts");
  const events = [];
  globalThis.window = {
    AudioContext: class {
      createBuffer() {
        return { getChannelData: () => new Float32Array(1) };
      }
      createBufferSource() {
        return {
          connect() {},
          start: () => events.push("start"),
          stop: () => events.push("stop")
        };
      }
    }
  };
  t.after(() => { delete globalThis.window; });

  const channel = new Float32Array([0.5]);
  playStereoBuffer(channel, channel);
  stopStereoBuffer();
  assert.deepEqual(events, ["start", "stop"]);
  playStereoBuffer(channel, channel);
  assert.deepEqual(events, ["start", "stop", "start"]);
});
