// A small WebSocket server on top of node:http: text messages only, size limits, heartbeats. No packages needed.
const crypto = require("node:crypto");
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11", MAX = 8 * 1024, MAX_QUEUE = 512 * 1024;

function frame(op, data) {
  const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([head, data]);
}

// accept(req, all) decides whether a connection is wanted; connect(client) sets client.onmessage and client.onclose.
module.exports = function attach(server, path, accept, connect) {
  const all = new Set();
  server.on("upgrade", (req, socket) => {
    socket.on("error", () => socket.destroy());
    const key = req.headers["sec-websocket-key"];
    if (req.url.split("?")[0] !== path || !key || (req.headers.upgrade || "").toLowerCase() !== "websocket" || !accept(req, all)) { socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n"); return; }
    socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + crypto.createHash("sha1").update(key + GUID).digest("base64") + "\r\n\r\n"); socket.setNoDelay(true);
    let buf = Buffer.alloc(0), open = true;
    const c = {
      ip: (req.headers["x-forwarded-for"] || "").split(",").pop().trim() || socket.remoteAddress, // the last address is the one the CDN saw
      alive: true, onmessage() {}, onclose() {},
      // Text is encoded once by the caller when it goes to many people.
      sendRaw(b) { if (!open) return; if (socket.writableLength > MAX_QUEUE) return c.close(1013); socket.write(b); },
      send(o) { c.sendRaw(module.exports.encode(o)); },
      close(code = 1000) { if (!open) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); try { socket.end(frame(8, b)); } catch { /* gone */ } done(); setTimeout(() => socket.destroy(), 1000).unref(); }
    };
    function done() { if (!open) return; open = false; all.delete(c); c.onclose(); }
    all.add(c); socket.on("close", done); socket.on("end", () => { socket.end(); done(); }); // the other side hung up: node:http would leave our half open
    socket.on("data", chunk => {
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      while (open && buf.length >= 2) {
        const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let n = buf[1] & 127, at = 2;
        if (!masked || buf[0] & 0x70) return c.close(1002);
        if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) return c.close(1009);
        if (n > MAX) return c.close(1009); if (buf.length < at + 4 + n) return;
        const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3]; buf = buf.subarray(at + 4 + n); c.alive = true;
        if (op === 8) return c.close(); if (op === 9) { socket.write(frame(10, data)); continue; } if (op === 10) continue;
        if (op !== 1 || !fin) return c.close(1003);
        let m; try { m = JSON.parse(data.toString("utf8")); } catch { return c.close(1007); }
        if (m && typeof m === "object") try { c.onmessage(m); } catch (e) { console.error("message", m.t, e); c.close(1008); return; } // one odd message must not take everybody down
      }
    });
    connect(c, req);
  });
  setInterval(() => { for (const c of all) { if (!c.alive) { c.close(1001); continue; } c.alive = false; c.sendRaw(frame(9, Buffer.alloc(0))); } }, 20000).unref();
  return all;
};
module.exports.encode = o => frame(1, Buffer.from(JSON.stringify(o)));
