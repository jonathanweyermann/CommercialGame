// Scoreboard service.
//   POST /api/runs    {game}                                  -> {token}   handed out when a run starts
//   POST /api/scores  {token, player, key, name, score, note} -> {rank, overall, best, scores}
//   GET  /api/scores?game=all|ski|skate|...&limit=25         -> {scores}
//   GET  /api/scores?game=overall                             -> {scores}  each player's best scores added up
// The board keeps each player's best score per game. A run token is signed, tied to one game, used once, and limits
// how many points are believable for the time played. That stops casual cheating; it cannot stop a determined one.
const crypto = require("node:crypto");
const { cleanName } = require("./names.js");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand, QueryCommand } = require("@aws-sdk/lib-dynamodb");
const TableName = process.env.TABLE;
let db = DynamoDBDocumentClient.from(new DynamoDBClient({})), secret;

// Points per second nobody reaches in normal play, with room to spare.
const GAMES = { ski: 900, skate: 900, moto: 900, surf: 1200, climb: 900, drive: 900, kayak: 1500, wing: 1500 };
const MAX_RUN = 3 * 3600;           // no more playing time than this counts towards what is believable
const TOKEN_LIFE = 30 * 86400;     // a run can be left and carried on, so its score may come days later

const reply = (statusCode, body) => ({ statusCode, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });
const bad = (error, code = 400) => reply(code, { error });
const now = () => Math.floor(Date.now() / 1000);

async function getSecret() {
  if (secret) return secret;
  const Key = { pk: "CONFIG", sk: "secret" };
  try { await db.send(new PutCommand({ TableName, Item: { ...Key, value: crypto.randomBytes(32).toString("hex") }, ConditionExpression: "attribute_not_exists(pk)" })); }
  catch (e) { if (e.name !== "ConditionalCheckFailedException") throw e; }
  secret = (await db.send(new GetCommand({ TableName, Key, ConsistentRead: true }))).Item.value;
  return secret;
}
const sign = (text, key) => crypto.createHmac("sha256", key).update(text).digest("base64url").slice(0, 32);

const index = game => game === "all" ? { IndexName: "all", KeyConditionExpression: "board = :b", ExpressionAttributeValues: { ":b": "all" } } : { IndexName: "game", KeyConditionExpression: "game = :b", ExpressionAttributeValues: { ":b": game } };
async function top(game, Limit) {
  const { Items = [] } = await db.send(new QueryCommand({ TableName, ...index(game), ScanIndexForward: false, Limit }));
  return Items.map(({ player, name, game, score, at, note }) => ({ id: player, name, game, score, at, note }));
}
// Adds up the bests of every player, from the best 3,000 or so scores.
async function overall(limit) {
  const by = new Map(); let ExclusiveStartKey, pages = 0;
  do {
    const r = await db.send(new QueryCommand({ TableName, ...index("all"), ScanIndexForward: false, Limit: 1000, ExclusiveStartKey })); ExclusiveStartKey = r.LastEvaluatedKey;
    for (const { player, name, game, score, at } of r.Items || []) { const p = by.get(player) || { id: player, name, score: 0, games: [], at: 0 }; p.score += score; p.games.push(game); if (at > p.at) { p.at = at; p.name = name; } by.set(player, p); }
  } while (ExclusiveStartKey && ++pages < 3);
  return [...by.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
async function rank(game, score) {
  const q = index(game); q.KeyConditionExpression += " AND score > :s"; q.ExpressionAttributeValues[":s"] = score;
  let n = 0, ExclusiveStartKey, pages = 0;
  do { const r = await db.send(new QueryCommand({ TableName, ...q, Select: "COUNT", ExclusiveStartKey })); n += r.Count; ExclusiveStartKey = r.LastEvaluatedKey; } while (ExclusiveStartKey && ++pages < 5);
  return n + 1;
}

async function startRun({ game }) {
  if (!Object.hasOwn(GAMES, game)) return bad("Unknown game.");
  const body = `${game}.${now()}.${crypto.randomBytes(9).toString("base64url")}`;
  return reply(200, { token: `${body}.${sign(body, await getSecret())}` });
}

async function saveScore(b) {
  const parts = String(b.token || "").split("."), [game, started, nonce, mac] = parts;
  if (parts.length !== 4 || !Object.hasOwn(GAMES, game)) return bad("This run could not be checked.");
  const want = sign(`${game}.${started}.${nonce}`, await getSecret());
  if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return bad("This run could not be checked.");
  const { player, key, score } = b, age = now() - Number(started), played = Math.min(age, MAX_RUN);
  if (!/^[a-z0-9]{10}$/.test(player) || !/^[a-z0-9]{28}$/.test(key)) return bad("Unknown player.");
  if (!Number.isInteger(score) || score < 0 || age > TOKEN_LIFE || score > 2000 + played * GAMES[game]) return bad("That score does not fit the length of the run.");
  const name = cleanName(b.name);
  if (name === null) return bad("Please pick a different name.");
  if (!name) return bad("Add a name first.");
  const note = String(b.note || "").replace(/[^\p{L}\p{N} ,.'-]/gu, "").slice(0, 40), owner = crypto.createHash("sha256").update(key).digest("hex");

  try { await db.send(new PutCommand({ TableName, Item: { pk: "RUN#" + nonce, sk: "used", expires: now() + TOKEN_LIFE + 86400 }, ConditionExpression: "attribute_not_exists(pk)" })); }
  catch (e) { if (e.name === "ConditionalCheckFailedException") return bad("This run is already on the board.", 409); throw e; }

  const Key = { pk: "PLAYER#" + player, sk: game }, names = { "#n": "name", "#o": "owner" };
  try { // a new best, or this player's first score in the game
    await db.send(new UpdateCommand({
      TableName, Key, UpdateExpression: "SET #n = :n, #o = :o, player = :p, game = :g, board = :b, score = :s, note = :t, #at = :a",
      ConditionExpression: "attribute_not_exists(pk) OR (#o = :o AND score < :s)", ExpressionAttributeNames: { ...names, "#at": "at" },
      ExpressionAttributeValues: { ":n": name, ":o": owner, ":p": player, ":g": game, ":b": "all", ":s": score, ":t": note, ":a": Date.now() }
    }));
  } catch (e) {
    if (e.name !== "ConditionalCheckFailedException") throw e;
    try { await db.send(new UpdateCommand({ TableName, Key, UpdateExpression: "SET #n = :n", ConditionExpression: "#o = :o", ExpressionAttributeNames: names, ExpressionAttributeValues: { ":n": name, ":o": owner } })); }
    catch (f) { if (f.name === "ConditionalCheckFailedException") return bad("Unknown player.", 403); throw f; }
  }
  const { Item } = await db.send(new GetCommand({ TableName, Key, ConsistentRead: true }));
  const [scores, here, overall] = await Promise.all([top(game, 5), rank(game, Item.score), rank("all", Item.score)]);
  return reply(200, { best: Item.score, rank: here, overall, scores });
}

exports.handler = async event => {
  const { method, path } = event.requestContext.http;
  if (method === "GET" && path === "/api/scores") {
    const q = event.queryStringParameters || {}, game = q.game || "all";
    const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 25));
    if (game === "overall") return reply(200, { scores: await overall(limit) });
    if (game !== "all" && !Object.hasOwn(GAMES, game)) return bad("Unknown game.");
    return reply(200, { scores: await top(game, limit) });
  }
  const text = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString() : event.body || "";
  if (text.length > 2000) return bad("Too long.", 413);
  let body; try { body = JSON.parse(text); } catch { return bad("The request was not JSON."); }
  if (!body || typeof body !== "object") return bad("The request was not JSON.");
  if (path === "/api/runs") return startRun(body);
  if (path === "/api/scores") return saveScore(body);
  return bad("Not found.", 404);
};
exports._test = { cleanName, use(fake) { db = fake; secret = undefined; } };
