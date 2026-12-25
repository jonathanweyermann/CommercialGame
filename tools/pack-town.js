// Packs the town server into a .tgz that is the same every time for the same code: node tools/pack-town.js out.tgz
const fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib"), root = path.join(__dirname, "..");
const FILES = ["server/town.js", "server/socket.js", "api/names.js", "js/rules.js", "js/brain.js", "js/host.js"];
const oct = (n, w) => n.toString(8).padStart(w - 1, "0") + "\0";
const parts = FILES.flatMap(name => {
  const data = Buffer.from(fs.readFileSync(path.join(root, name), "utf8").replace(/\r\n/g, "\n")), h = Buffer.alloc(512);
  h.write(name, 0); h.write(oct(0o644, 8), 100); h.write(oct(0, 8), 108); h.write(oct(0, 8), 116); h.write(oct(data.length, 12), 124); h.write(oct(0, 12), 136); h.write("        ", 148); h.write("0", 156); h.write("ustar\0" + "00", 257);
  h.write(h.reduce((a, b) => a + b, 0).toString(8).padStart(6, "0") + "\0 ", 148); return [h, data, Buffer.alloc((512 - data.length % 512) % 512)];
});
fs.writeFileSync(process.argv[2], zlib.gzipSync(Buffer.concat([...parts, Buffer.alloc(1024)]), { level: 9 }));
