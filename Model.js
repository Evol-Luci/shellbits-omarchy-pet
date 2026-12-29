.pragma library

var DEFAULT_MAX_TEXT = 240
var DEFAULT_MAX_JSON_BYTES = 262144
var OVERLAY_CORNERS = ["bottom-right", "bottom-left", "top-left", "top-right"]

var ATTENTION_LABELS = {
  hungry: "Hungry",
  starving: "Hungry",
  sick: "Sick",
  low_health: "Low health",
  poop: "Needs cleaning",
  mess: "Needs cleaning",
  messy: "Needs cleaning",
  sad: "Low mood",
  lonely: "Lonely",
  sleepy: "Deep sleep",
  deep_sleep: "Deep sleep",
  anomaly: "Anomaly active"
}

// ---- Talking to the daemon: SHA-256 (FIPS 180-4) and HMAC (RFC 2104) ----
// QML has no SHA-256 of its own. Text here is always plain ASCII.
var SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]

function asciiBytes(text) {
  var out = []
  for (var i = 0; i < text.length; i++) out.push(text.charCodeAt(i) & 0xff)
  return out
}

function sha256Bytes(message) {
  var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  var bytes = message.concat([0x80])
  while (bytes.length % 64 !== 56) bytes.push(0)
  var bits = message.length * 8 // in the last 4 of 8 bytes, far more than needed here
  bytes.push(0, 0, 0, 0, (bits >>> 24) & 0xff, (bits >>> 16) & 0xff, (bits >>> 8) & 0xff, bits & 0xff)

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)) }

  for (var at = 0; at < bytes.length; at += 64) {
    var w = []
    for (var i = 0; i < 64; i++) {
      if (i < 16) {
        var j = at + i * 4
        w.push((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3])
      } else {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
        w.push((w[i - 16] + s0 + w[i - 7] + s1) | 0)
      }
    }
    var v = h.slice()
    for (var r = 0; r < 64; r++) {
      var t1 = (v[7] + (rotr(v[4], 6) ^ rotr(v[4], 11) ^ rotr(v[4], 25)) + ((v[4] & v[5]) ^ (~v[4] & v[6])) + SHA256_K[r] + w[r]) | 0
      var t2 = ((rotr(v[0], 2) ^ rotr(v[0], 13) ^ rotr(v[0], 22)) + ((v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]))) | 0
      v = [(t1 + t2) | 0, v[0], v[1], v[2], (v[3] + t1) | 0, v[4], v[5], v[6]]
    }
    for (var k = 0; k < 8; k++) h[k] = (h[k] + v[k]) | 0
  }

  var out = []
  for (var n = 0; n < 8; n++) out.push((h[n] >>> 24) & 0xff, (h[n] >>> 16) & 0xff, (h[n] >>> 8) & 0xff, h[n] & 0xff)
  return out
}

function hmacSha256(key, message) {
  var k = asciiBytes(key)
  if (k.length > 64) k = sha256Bytes(k)
  while (k.length < 64) k.push(0)
  var inner = sha256Bytes(k.map(function(b) { return b ^ 0x36 }).concat(asciiBytes(message)))
  var mac = sha256Bytes(k.map(function(b) { return b ^ 0x5c }).concat(inner))
  return mac.map(function(b) { return (b < 16 ? "0" : "") + b.toString(16) }).join("")
}

// Only has to differ each time; it is not a secret
function randomHex(length) {
  var out = ""
  while (out.length < length) out += Math.floor(Math.random() * 16).toString(16)
  return out
}

// The key from the header line the daemon keeps, or "" when it isn't there
function apiKeyFromHeader(text) {
  var m = /^X-ShellBits-Key: ([0-9a-f]{64})\n?$/.exec(String(text || ""))
  return m ? m[1] : ""
}

function repeatChar(ch, count) {
  var out = ""
  var n = Math.max(0, Math.floor(count))
  for (var i = 0; i < n; i++) out += ch
  return out
}

function utf8ByteLength(str) {
  var bytes = 0
  for (var i = 0; i < str.length; i++) {
    var code = str.charCodeAt(i)
    if (code <= 0x7f) {
      bytes += 1
    } else if (code <= 0x7ff) {
      bytes += 2
    } else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4
      i += 1
    } else {
      bytes += 3
    }
  }
  return bytes
}

function plainText(value, maxLen, preserveNewlines) {
  if (value === null || value === undefined) return ""
  var s = String(value)

  // Strip HTML/XML tags iteratively so nested constructions like <<script>script>
  // cannot collapse into a new tag.
  var prev
  var guard = 0
  do {
    prev = s
    s = s.replace(/<[^>]*>/g, "")
    guard += 1
  } while (s !== prev && guard < 16)

  // Neutralize any remaining/unclosed angle brackets so no markup sink can
  // interpret rich text or HTML entities/tags.
  s = s.replace(/</g, "\u2039").replace(/>/g, "\u203A")

  if (preserveNewlines === true) {
    s = s.replace(/\r\n?/g, "\n")
    s = s.replace(/\t/g, " ")
    s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
  } else {
    s = s.replace(/[\r\n\t]+/g, " ")
    s = s.replace(/[\u0000-\u001F\u007F]/g, "")
  }

  s = s.trim()

  var limit = (typeof maxLen === "number" && isFinite(maxLen) && maxLen > 0)
    ? Math.floor(maxLen)
    : DEFAULT_MAX_TEXT

  if (s.length > limit) {
    if (limit > 1) {
      s = s.slice(0, limit - 1).replace(/\s+$/, "") + "\u2026"
    } else {
      s = s.slice(0, limit)
    }
  }
  return s
}

function safeParseJson(text, maxBytes) {
  if (typeof text !== "string" || text.length === 0) return null
  var cap = (typeof maxBytes === "number" && isFinite(maxBytes) && maxBytes > 0)
    ? Math.floor(maxBytes)
    : DEFAULT_MAX_JSON_BYTES
  if (text.length > cap) return null
  if (text.length > cap / 4 && utf8ByteLength(text) > cap) return null
  try {
    return JSON.parse(text)
  } catch (e) {
    return null
  }
}

function clampPercent(value) {
  var n = Number(value)
  if (!isFinite(n)) return 0
  var rounded = Math.round(n)
  if (rounded < 0) return 0
  if (rounded > 100) return 100
  return rounded
}

function formatSprite(lines) {
  if (!lines || typeof lines.length !== "number") return ""
  var count = Math.min(lines.length, 12)
  var out = []
  for (var i = 0; i < count; i++) {
    var raw = lines[i] === null || lines[i] === undefined ? "" : String(lines[i])
    var cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, "")
    if (cleaned.length > 24) cleaned = cleaned.slice(0, 24)
    out.push(cleaned)
  }
  return out.join("\n")
}

function isLightColor(colorVal) {
  if (colorVal === null || colorVal === undefined) return false
  if (typeof colorVal === "object" && typeof colorVal.r === "number" && typeof colorVal.g === "number" && typeof colorVal.b === "number") {
    if (!isFinite(colorVal.r) || !isFinite(colorVal.g) || !isFinite(colorVal.b)) return false
    return (0.299 * colorVal.r + 0.587 * colorVal.g + 0.114 * colorVal.b) > 0.52
  }
  var s = String(colorVal).trim()
  var m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(s)
  if (!m) return false
  var hex = m[1]
  var r, g, b
  if (hex.length === 3) {
    r = parseInt(hex.charAt(0) + hex.charAt(0), 16) / 255
    g = parseInt(hex.charAt(1) + hex.charAt(1), 16) / 255
    b = parseInt(hex.charAt(2) + hex.charAt(2), 16) / 255
  } else if (hex.length === 6) {
    r = parseInt(hex.slice(0, 2), 16) / 255
    g = parseInt(hex.slice(2, 4), 16) / 255
    b = parseInt(hex.slice(4, 6), 16) / 255
  } else {
    r = parseInt(hex.slice(2, 4), 16) / 255
    g = parseInt(hex.slice(4, 6), 16) / 255
    b = parseInt(hex.slice(6, 8), 16) / 255
  }
  return (0.299 * r + 0.587 * g + 0.114 * b) > 0.52
}

// Parse "#rgb", "#rrggbb", "#aarrggbb" or a QML color into {r, g, b} in 0..1.
function toRgb(colorVal) {
  if (colorVal === null || colorVal === undefined) return null
  if (typeof colorVal === "object" && isFinite(colorVal.r) && isFinite(colorVal.g) && isFinite(colorVal.b)) {
    return { r: Number(colorVal.r), g: Number(colorVal.g), b: Number(colorVal.b) }
  }
  var m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(String(colorVal).trim())
  if (!m) return null
  var hex = m[1]
  if (hex.length === 3) hex = hex.replace(/./g, "$&$&")
  if (hex.length === 8) hex = hex.slice(2)
  return {
    r: parseInt(hex.slice(0, 2), 16) / 255,
    g: parseInt(hex.slice(2, 4), 16) / 255,
    b: parseInt(hex.slice(4, 6), 16) / 255
  }
}

function luminance(rgb) {
  function lin(v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b)
}

// WCAG contrast ratio, 1..21 (1 when either color is unknown)
function contrastRatio(a, b) {
  var ca = toRgb(a)
  var cb = toRgb(b)
  if (!ca || !cb) return 1
  var la = luminance(ca)
  var lb = luminance(cb)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

// WCAG minimum for small text
var MIN_TEXT_CONTRAST = 4.5

// The color itself when it is readable on bg, otherwise the nearest readable
// mix with `toward` (the theme's text color), and past that with black or white.
function readableOn(color, bg, toward) {
  var c = toRgb(color)
  var b = toRgb(bg)
  if (!c || !b || contrastRatio(c, b) >= MIN_TEXT_CONTRAST) return color
  var extreme = luminance(b) > 0.18 ? { r: 0, g: 0, b: 0 } : { r: 1, g: 1, b: 1 }
  var targets = [toRgb(toward), extreme]
  for (var t = 0; t < targets.length; t++) {
    var to = targets[t]
    if (!to || contrastRatio(to, b) < MIN_TEXT_CONTRAST) continue
    for (var k = 0.05; k < 1.001; k += 0.05) {
      var mix = { r: c.r + (to.r - c.r) * k, g: c.g + (to.g - c.g) * k, b: c.b + (to.b - c.b) * k }
      if (contrastRatio(mix, b) >= MIN_TEXT_CONTRAST) return rgbToHex(mix)
    }
  }
  return rgbToHex(extreme)
}

function rgbToHex(rgb) {
  function two(v) {
    var h = Math.max(0, Math.min(255, Math.round(v * 255))).toString(16)
    return h.length < 2 ? "0" + h : h
  }
  return "#" + two(rgb.r) + two(rgb.g) + two(rgb.b)
}

// Colors for text and glyphs, every one readable on the theme's background.
function semanticPalette(bgColor, palette) {
  var raw = basePalette(bgColor, palette)
  var bg = (bgColor !== undefined && bgColor !== null && bgColor !== "") ? bgColor
    : (palette && palette.background)
  if (!toRgb(bg)) return raw
  var out = {}
  for (var key in raw) {
    out[key] = key === "isLight" || key === "foreground" ? raw[key] : readableOn(raw[key], bg, raw.foreground)
  }
  return out
}

function basePalette(bgColor, palette) {
  var p = palette && typeof palette === "object" ? palette : {}
  var bg = (bgColor !== undefined && bgColor !== null && bgColor !== "") ? bgColor : p.background
  var hasBg = bg !== undefined && bg !== null && bg !== ""
  var light = hasBg ? isLightColor(bg) : (p.isLight === true)
  var dim = p.muted || (light ? "#5A6070" : "#8B93A1")
  if (light) {
    return {
      isLight: true,
      dim: dim,
      foreground: p.foreground || "#2C303A",
      accent: p.accent || "#0E7490",
      warning: p.warning || "#9A6700",
      urgent: p.urgent || "#C92A2A",
      gold: "#9A6700",
      green: "#2E7D32",
      violet: "#7B3FA0",
      cyan: "#0E7490",
      diamond: "#0284C7",
      prismatic: "#7C3AED"
    }
  }
  return {
    isLight: false,
    dim: dim,
    foreground: p.foreground || "#cacccc",
    accent: p.accent || "#61afef",
    warning: p.warning || "#e5c07b",
    urgent: p.urgent || "#e06c75",
    gold: "#E5C07B",
    green: "#98C379",
    violet: "#C678DD",
    cyan: "#56B6C2",
    diamond: "#7CE8FF",
    prismatic: "#D8A6FF"
  }
}

function rarityColor(rarity, diamondTier, palette) {
  var p = palette && typeof palette === "object" ? palette : {}
  var sem = semanticPalette(p.background, p)
  var light = sem.isLight
  var fg = p.foreground || sem.foreground
  var accent = p.accent || (light ? sem.cyan : "#61afef")
  var warning = p.warning || (light ? sem.gold : "#e5c07b")

  var tier = diamondTier === null || diamondTier === undefined ? "" : String(diamondTier).toLowerCase().trim()
  if (tier !== "") {
    if (tier === "prismatic" || tier === "transcendent") return p.prismatic || (light ? sem.prismatic : sem.prismatic.toLowerCase())
    return p.diamond || (light ? sem.diamond : sem.diamond.toLowerCase())
  }

  var r = String(rarity || "common").toLowerCase().trim()
  if (r === "transcendent" || r === "prismatic") return p.prismatic || (light ? sem.prismatic : sem.prismatic.toLowerCase())
  if (r === "legendary") return warning
  if (r === "epic") return p.epic || (light ? sem.violet : sem.violet.toLowerCase())
  if (r === "rare") return accent
  if (r === "uncommon") return p.uncommon || (light ? sem.green : sem.green.toLowerCase())
  return fg
}

function statColor(value, inverted, palette) {
  var p = palette && typeof palette === "object" ? palette : {}
  var sem = semanticPalette(p.background, p)
  var fg = p.foreground || sem.foreground
  var accent = p.accent || sem.accent
  var warning = p.warning || sem.warning
  var urgent = p.urgent || sem.urgent
  var pct = clampPercent(value)
  var wellness = inverted === true ? (100 - pct) : pct
  if (wellness <= 25) return urgent
  if (wellness <= 50) return warning
  if (wellness >= 80) return accent
  return fg
}

function attentionText(reasons) {
  if (!reasons || typeof reasons.length !== "number" || reasons.length === 0) return ""
  var seen = {}
  var parts = []
  var cap = Math.min(reasons.length, 8)
  for (var i = 0; i < cap; i++) {
    var clean = plainText(reasons[i], 32)
    if (!clean) continue
    var key = clean.toLowerCase()
    var label = ATTENTION_LABELS[key] || clean
    if (!seen[label]) {
      seen[label] = true
      parts.push(label)
    }
  }
  return plainText(parts.join(", "), 120)
}

// "14:05" today, "Dec 26 14:05" before that.
function formatClock(ms, nowMs) {
  var d = new Date(Number(ms) || 0)
  var n = new Date(Number(nowMs) || 0)
  function two(v) { return v < 10 ? "0" + v : String(v) }
  var clock = two(d.getHours()) + ":" + two(d.getMinutes())
  if (d.toDateString() === n.toDateString()) return clock
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  return months[d.getMonth()] + " " + d.getDate() + " " + clock
}

function normalizeAlertLog(raw) {
  if (!Array.isArray(raw)) return []
  var out = []
  for (var i = 0; i < raw.length && out.length < 40; i++) {
    var e = raw[i]
    var text = e && typeof e === "object" ? plainText(e.text, 220) : ""
    if (text === "") continue
    var kind = String(e.kind || "")
    out.push({
      time: Number(e.time) || 0,
      kind: kind === "urgent" || kind === "care" || kind === "system" ? kind : "milestone",
      text: text,
      seen: e.seen === true
    })
  }
  return out
}

function normalizeAwaySummary(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.lines)) return null
  var lines = []
  for (var i = 0; i < raw.lines.length && lines.length < 6; i++) {
    var l = raw.lines[i]
    var text = l && typeof l === "object" ? plainText(l.text, 140) : ""
    if (text === "") continue
    lines.push({ text: text, tone: l.tone === "urgent" || l.tone === "warning" ? l.tone : "good" })
  }
  if (lines.length === 0) return null
  return { awayMs: Math.max(0, Number(raw.awayMs) || 0), lines: lines, morePets: Math.max(0, Math.round(Number(raw.morePets) || 0)) }
}

// Short "2h 14m" / "9m" duration for care timers.
function formatDurationShort(ms) {
  var total = Math.max(0, Math.floor((Number(ms) || 0) / 60000))
  var h = Math.floor(total / 60)
  var m = total % 60
  if (h > 0) return h + "h " + m + "m"
  return Math.max(1, m) + "m"
}

function nextOverlayCorner(corner) {
  var c = String(corner || "").toLowerCase().trim()
  var idx = OVERLAY_CORNERS.indexOf(c)
  if (idx < 0) return OVERLAY_CORNERS[0]
  return OVERLAY_CORNERS[(idx + 1) % OVERLAY_CORNERS.length]
}

function buildTooltip(name, species, hunger, happiness, health, needsAttention, idleFallback, labels) {
  var safeName = plainText(name, 40)
  if (!safeName) {
    return plainText(idleFallback || "ShellBits", 120)
  }
  var l = labels && typeof labels === "object" ? labels : {}
  var hungerLabel = plainText(l.hunger, 24) || "Hunger"
  var moodLabel = plainText(l.mood, 24) || "Mood"
  var hpLabel = plainText(l.hp, 24) || "HP"
  var attnLabel = plainText(l.needsAttention, 40) || "Needs attention"
  var safeSpecies = plainText(species, 28)
  var state = plainText(l.state, 60)
  var header = state ? (safeName + " " + state) : (safeSpecies ? (safeName + " (" + safeSpecies + ")") : safeName)
  var stats = hungerLabel + " " + clampPercent(hunger) + "% \u00B7 " + moodLabel + " " + clampPercent(happiness) + "% \u00B7 " + hpLabel + " " + clampPercent(health) + "%"
  var suffix = needsAttention ? (" \u00B7 " + attnLabel) : ""
  if (l.extra) suffix += " \u00B7 " + plainText(l.extra, 80)
  return plainText(header + " \u2014 " + stats + suffix, 240)
}

// Colour of the pet for its mood; a pet that is fine keeps its own colour
function moodColor(mood, baseColor, sem) {
  if (!sem) return baseColor
  if (mood === "asleep") return sem.dim
  if (mood === "weak") return sem.urgent
  if (mood === "sick") return sem.warning
  return baseColor
}

function moodKey(mood) {
  var keys = {
    asleep: "bar.stateAsleep", sick: "bar.stateSick", weak: "bar.stateWeak", hungry: "bar.stateHungry",
    messy: "bar.stateMessy", lonely: "bar.stateLonely", happy: "bar.stateHappy"
  }
  return keys[mood] || "bar.stateOkay"
}

// Bar icon per state (Material Design robot set)
function moodIcon(mood, offline, anomaly) {
  if (offline) return "\u{F16A7}"
  if (anomaly) return "\u{F16A3}"
  if (mood === "asleep") return "\u{F16A1}"
  if (mood === "sick" || mood === "weak") return "\u{F169F}"
  if (mood === "hungry" || mood === "messy" || mood === "lonely") return "\u{F169D}"
  if (mood === "happy") return "\u{F1719}"
  return "\u{F06A9}"
}

// Glyphs that float up when a care action lands
function careGlyphs(kind) {
  if (kind === "feed") return ["\uD83C\uDF4E", "\uD83C\uDF6A", "\uD83C\uDF4E"]
  if (kind === "pet") return ["\u2665", "\u2665", "\u2665"]
  if (kind === "clean") return ["\u2727", "\u2728", "\u2727"]
  if (kind === "meds") return ["\u271A", "\u271A", "\u271A"]
  if (kind === "refused") return ["\u2026"]
  return []
}

// The vital a care action moved most, as { stat, delta }, or null
function careDelta(before, after) {
  if (!before || !after) return null
  var best = null
  var stats = ["hunger", "health", "happiness"]
  for (var i = 0; i < stats.length; i++) {
    var d = Math.round((Number(after[stats[i]]) || 0) - (Number(before[stats[i]]) || 0))
    if (d !== 0 && (!best || Math.abs(d) > Math.abs(best.delta))) best = { stat: stats[i], delta: d }
  }
  return best
}

function signed(n) {
  return n > 0 ? "+" + n : "\u2212" + Math.abs(n)
}

function buildNotificationArgs(title, body) {
  var safeTitle = plainText(title, 80) || "ShellBits"
  var safeBody = plainText(body, 220)
  return {
    title: safeTitle,
    body: safeBody,
    argv: ["omarchy-notification-send", safeTitle, safeBody]
  }
}

function sanitizeId(value, maxLen) {
  var cap = (typeof maxLen === "number" && isFinite(maxLen) && maxLen > 0) ? Math.floor(maxLen) : 64
  var s = String(value === null || value === undefined ? "" : value).trim()
  s = s.replace(/[^A-Za-z0-9._:-]/g, "")
  return s.slice(0, cap)
}

function dotLeader(label, value, totalWidth) {
  var w = (typeof totalWidth === "number" && isFinite(totalWidth)) ? Math.round(totalWidth) : 22
  if (w < 10) w = 10
  if (w > 60) w = 60
  var safeLabel = plainText(label, 48)
  var safeValue = plainText(value, 24)
  var dots = Math.max(2, w - safeLabel.length - safeValue.length)
  return safeLabel + repeatChar(".", dots) + safeValue
}

function hexIndex(i) {
  var n = Number(i)
  if (!isFinite(n) || n < 0) n = 0
  n = Math.floor(n)
  var hex = n.toString(16).toUpperCase()
  if (hex.length < 2) hex = "0" + hex
  return "[0x" + hex + "]"
}

function blockBar(percent, width) {
  var pct = clampPercent(percent)
  var w = (typeof width === "number" && isFinite(width)) ? Math.round(width) : 16
  if (w < 4) w = 4
  if (w > 40) w = 40
  var filled = Math.round((pct / 100) * w)
  if (filled < 0) filled = 0
  if (filled > w) filled = w
  return repeatChar("\u2588", filled) + repeatChar("\u2591", w - filled)
}

function personalityColor(personality, palette) {
  var p = palette && typeof palette === "object" ? palette : {}
  var sem = semanticPalette(p.background, p)
  var fg = p.foreground || sem.foreground
  var accent = p.accent || sem.cyan
  var warning = p.warning || sem.gold
  var urgent = p.urgent || sem.urgent
  var muted = p.muted || p.dim || (sem.isLight ? sem.dim : fg)

  var raw = String(personality === null || personality === undefined ? "" : personality).toLowerCase().trim()
  if (raw === "") return fg

  if (raw === "aggressive" || raw.indexOf("aggressive") >= 0 || raw.indexOf("grumpy") >= 0 || raw.indexOf("snarky") >= 0) {
    return urgent
  }
  if (raw === "techie" || raw.indexOf("techie") >= 0 || raw.indexOf("intellectual") >= 0) {
    return accent
  }
  if (raw === "curious" || raw.indexOf("curious") >= 0 || raw.indexOf("optimistic") >= 0) {
    return warning
  }
  if (raw === "gentle" || raw.indexOf("gentle") >= 0 || raw.indexOf("lazy") >= 0) {
    return p.gentle || sem.green
  }
  if (raw === "mysterious" || raw.indexOf("mysterious") >= 0) {
    return p.mysterious || sem.violet
  }
  if (raw === "playful" || raw.indexOf("playful") >= 0 || raw.indexOf("energetic") >= 0 || raw.indexOf("hyperactive") >= 0 || raw.indexOf("clumsy") >= 0) {
    return p.playful || (sem.isLight ? sem.diamond : "#61AFEF")
  }
  if (raw === "shy" || raw.indexOf("shy") >= 0) {
    return muted
  }
  if (raw === "bold" || raw.indexOf("bold") >= 0) {
    return fg
  }
  return fg
}

function specialtyIcon(specialty) {
  var s = String(specialty === null || specialty === undefined ? "" : specialty).toLowerCase().trim()
  if (s === "social") return "\uD83D\uDCAC"
  if (s === "play") return "\uD83C\uDFAE"
  if (s === "gourmet") return "\uD83C\uDF4E"
  if (s === "cleaner") return "\uD83E\uDDF9"
  return ""
}

function formatCompactPoints(n) {
  var v = Number(n)
  if (!isFinite(v)) return "0"
  var sign = v < 0 ? "-" : ""
  var abs = Math.abs(v)
  if (abs < 1000) return sign + String(Math.round(abs))
  if (abs >= 999500) {
    var m = (abs / 1000000).toFixed(1).replace(/\.0$/, "")
    return sign + m + "M"
  }
  if (abs >= 10000) {
    return sign + String(Math.round(abs / 1000)) + "k"
  }
  var k = (abs / 1000).toFixed(1).replace(/\.0$/, "")
  return sign + k + "k"
}

// Solve time in ms -> "m:ss.t" (mirrors src/utils/formatTime.ts). Empty for missing/invalid.
function formatSolveTime(ms) {
  var n = Number(ms);
  if (!isFinite(n) || n <= 0) return "";
  var tenths = Math.floor(Math.floor(n) / 100);
  var minutes = Math.floor(tenths / 600);
  var seconds = Math.floor((tenths % 600) / 10);
  return minutes + ":" + (seconds < 10 ? "0" : "") + seconds + "." + (tenths % 10);
}

function formatUptime(days, hours) {
  var d = Number(days)
  if (!isFinite(d) || d < 0) d = 0
  d = Math.floor(d)
  var h = Number(hours)
  if (!isFinite(h) || h < 0) h = 0
  h = Math.floor(h)
  if (h >= 24) {
    d += Math.floor(h / 24)
    h = h % 24
  }
  return d + "d " + h + "h"
}

function hexHash(text) {
  var s = String(text === null || text === undefined ? "" : text)
  var h = 0x811c9dc5
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0
  }
  var folded = (h ^ (h >>> 16)) & 0xffff
  var hex = folded.toString(16).toUpperCase()
  while (hex.length < 4) hex = "0" + hex
  return "[0x" + hex + "]"
}

var CHAT_PROBLEMS = ["offline", "model-missing", "timeout", "empty", "failed", "cancelled"]

// Which explanation to show when a chat fails; "daemon" when ShellBits itself didn't answer
function chatProblem(problem, httpStatus) {
  var id = String(problem || "")
  if (CHAT_PROBLEMS.indexOf(id) >= 0) return id
  return Number(httpStatus) > 0 ? "failed" : "daemon"
}

// The command that fixes a chat problem, or "" when there is none to run
function chatFixCommand(problem, model) {
  if (problem === "offline") return "ollama serve"
  if (problem === "model-missing") return "ollama pull " + String(model || "llama3.2:3b").replace(/[^A-Za-z0-9._:\/-]/g, "")
  return ""
}

// "14:05" today, "12-27" before that, "" when nobody wrote down the time
function logTime(ms, nowMs) {
  var t = Number(ms) || 0
  if (t <= 0) return ""
  var d = new Date(t)
  var now = new Date(Number(nowMs) || Date.now())
  if (d.toDateString() === now.toDateString()) {
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
  }
  return String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
}

function parseMemoryLine(raw) {
  var cleaned = plainText(raw, 800)
  if (!cleaned) {
    return { tag: "", speaker: "", body: "", replySpeaker: "", replyBody: "", isSystem: false }
  }
  var tag = ""
  var rest = cleaned
  var tagMatch = /^\[([^\]]+)\]\s*(.*)$/.exec(rest)
  if (tagMatch) {
    tag = plainText(tagMatch[1], 32)
    rest = tagMatch[2].replace(/^:\s*/, "")
  }

  // Split paired conversation turns ("User: <msg> | You: <reply>" or "| You said: <reply>")
  var replySpeaker = ""
  var replyBody = ""
  var turnMatch = /^(.*?)\s+\|\s+(You(?:\s+said)?|I\s+replied|[A-Za-z][A-Za-z0-9 _.-]{0,23}):\s+(.*)$/i.exec(rest)
  if (turnMatch) {
    var rCand = turnMatch[2].trim()
    var rLower = rCand.toLowerCase()
    if (rLower !== "http" && rLower !== "https") {
      rest = turnMatch[1].trim()
      replySpeaker = plainText(rCand, 32)
      replyBody = plainText(turnMatch[3], 500)
    }
  }

  var speaker = ""
  var body = rest
  var speakerMatch = /^([A-Za-z][A-Za-z0-9 _.-]{0,27}):\s+(.*)$/.exec(rest)
  if (speakerMatch) {
    var candidate = speakerMatch[1].trim()
    var lower = candidate.toLowerCase()
    if (lower !== "http" && lower !== "https") {
      speaker = plainText(candidate, 32)
      body = speakerMatch[2]
    }
  }
  return {
    tag: tag,
    speaker: speaker,
    body: plainText(body, 320),
    replySpeaker: replySpeaker,
    replyBody: replyBody,
    isSystem: speaker === "" && replySpeaker === ""
  }
}

// ── ASCII ART HELPERS (header logo, fill rules, bio-monitor trace, emblems) ──

// Two-row half-block rendering of the GACH()N wordmark. The O keeps the
// brand's "()" glyph so the plaque still reads GACH()N at a glance.
var BRAND_LOGO = [
  "\u2588\u2580\u2580  \u2584\u2580\u2588  \u2588\u2580\u2580  \u2588 \u2588  \u239B \u239E  \u2588\u2584 \u2588",
  "\u2588\u2584\u2588  \u2588\u2580\u2588  \u2588\u2584\u2584  \u2588\u2580\u2588  \u239D \u23A0  \u2588 \u2580\u2588"
]

function brandLogoText() {
  return BRAND_LOGO.join("\n")
}

// Centers `label` inside a `cols`-wide rule: "══╡ LABEL ╞══". Falls back to the
// bare label when there is no room for at least two fill chars per side.
function fillRule(label, cols, fillChar, leftCap, rightCap) {
  var text = plainText(label, 160)
  var w = Math.floor(Number(cols) || 0)
  var ch = typeof fillChar === "string" && fillChar.length > 0 ? fillChar.charAt(0) : "═"
  var lc = typeof leftCap === "string" ? leftCap : "╡ "
  var rc = typeof rightCap === "string" ? rightCap : " ╞"
  var core = lc + text + rc
  var spare = w - core.length
  if (spare < 4) return text
  var left = Math.floor(spare / 2)
  return repeatChar(ch, left) + core + repeatChar(ch, spare - left)
}

// One heartbeat of the bio-monitor ECG, as 0..1 heights.
var ECG_BEAT = [0, 0, 0.14, 0.22, 0.14, 0, 0, 1.0, 0, 0, 0.2, 0.3, 0.2, 0, 0, 0, 0, 0]

// Heights (0..1) for `cols` columns of a scrolling ECG trace. Amplitude follows
// health; deep sleep flattens it into a slow low ripple.
function ecgSamples(cols, phase, health, asleep) {
  var w = Math.max(0, Math.min(400, Math.floor(Number(cols) || 0)))
  var p = Math.floor(Number(phase) || 0)
  var amp = asleep ? 0.18 : Math.max(0.2, clampPercent(health) / 100)
  var out = []
  for (var i = 0; i < w; i++) {
    var idx = ((i + p) % ECG_BEAT.length + ECG_BEAT.length) % ECG_BEAT.length
    var v = asleep ? (idx === 7 ? 1.0 : 0.08) : ECG_BEAT[idx]
    out.push(Math.max(0, Math.min(1, v * amp)))
  }
  return out
}

// Renders 0..1 heights as `rows` lines of half-block bars (top line first),
// with a "▁" baseline so an empty column still draws the trace floor.
function waveRows(samples, rows) {
  var r = Math.max(1, Math.min(40, Math.floor(Number(rows) || 1)))
  var vals = Array.isArray(samples) ? samples : []
  var lines = []
  for (var row = r - 1; row >= 0; row--) {
    var line = ""
    for (var i = 0; i < vals.length; i++) {
      var level = Math.round(Math.max(0, Math.min(1, Number(vals[i]) || 0)) * r * 2)
      if (level >= (row + 1) * 2) line += "█"
      else if (level === row * 2 + 1) line += "▄"
      else if (row === 0) line += "▁"
      else line += " "
    }
    lines.push(line)
  }
  return lines.join("\n")
}

// Registry detail emblem: a trophy once earned, a padlock while locked.
var EMBLEM_TROPHY = [
  "  ___________  ",
  " '._==_==_=_.' ",
  " .-\\:      /-. ",
  "| (|:.     |) |",
  " '-|:.     |-' ",
  "   \\::.    /   ",
  "    '::. .'    ",
  "      ) (      ",
  "    _.' '._    ",
  "   '-------'   "
]
var EMBLEM_LOCK = [
  "     .-----.     ",
  "    / .---. \\    ",
  "   | |     | |   ",
  "   | |     | |   ",
  " .-'-'-----'-'-. ",
  " |  [ LOCKED ] | ",
  " |      _      | ",
  " |     (_)     | ",
  " |     |#|     | ",
  " '-------------' "
]

function registryEmblem(unlocked) {
  return (unlocked ? EMBLEM_TROPHY : EMBLEM_LOCK).join("\n")
}

// Arcade detail emblem: a small cabinet whose screen carries the game title.
function arcadeCabinet(title) {
  var name = plainText(title, 40).toUpperCase()
  if (name.length > 15) name = name.slice(0, 15)
  var padL = Math.floor((15 - name.length) / 2)
  var screen = repeatChar(" ", padL) + name + repeatChar(" ", 15 - name.length - padL)
  return [
    "  .-----------------.  ",
    "  |.---------------.|  ",
    "  ||" + screen + "||  ",
    "  ||    \u2580\u2584 \u2584\u2580 \u2584    ||  ",
    "  |'---------------'|  ",
    "  |  o  [+]   @ @   |  ",
    "  /_________________\\  "
  ].join("\n")
}

// Roster watermark shown under a short list: the GACH()N incubation bay.
var INCUBATOR_ART = [
  " .-===========-. ",
  " | .---------. | ",
  " | |  . o .  | | ",
  " | | (     ) | | ",
  " | |  '---'  | | ",
  " | '---------' | ",
  " '-===========-' "
]

function incubatorArt() {
  return INCUBATOR_ART.join("\n")
}

// Largest monospace pixel size (between minPx and maxPx) at which a multi-line
// ASCII sprite still fits a boxW × boxH stage. Assumes ~0.62em advance and the
// 1.08 line height the sprite stages use, plus a little breathing room.
function spriteFitPx(text, boxW, boxH, minPx, maxPx) {
  var lines = String(text || "").split("\n")
  var cols = 1
  for (var i = 0; i < lines.length; i++) cols = Math.max(cols, lines[i].length)
  var rows = Math.max(1, lines.length)
  var lo = Math.max(1, Math.floor(Number(minPx) || 1))
  var hi = Math.max(lo, Math.floor(Number(maxPx) || lo))
  var byW = (Number(boxW) || 0) / (cols * 0.62)
  var byH = (Number(boxH) || 0) / (rows * 1.08 * 1.22)
  var px = Math.floor(Math.min(byW, byH))
  if (!isFinite(px)) px = lo
  return Math.max(lo, Math.min(hi, px))
}

// Shop inspector art for the selected requisition item.
var EGG_PATTERNS = { mystery: "?", prism: "*", ancient: "#", moth: "~", diamond: "+" }

function shopArt(itemId, kind) {
  var id = sanitizeId(itemId, 32)
  if (id === "sanitation") {
    return [
      "  .--------------.  ",
      "  | [~~] SANITIZE|  ",
      "  |  \\  ||  //   |  ",
      "  |   '-..-'     |  ",
      "  '--------------'  "
    ].join("\n")
  }
  if (id === "hat-box" || kind === "hat-box") {
    return [
      "   .-------------.  ",
      "  /    GACH()N  /|  ",
      " +-------------+ |  ",
      " |  [ MYSTERY ]| |  ",
      " |    HAT_BOX  | +  ",
      " |      ??     |/   ",
      " +-------------+    "
    ].join("\n")
  }
  if (id === "arcade-pack" || kind === "upgrade") {
    return [
      "  .--------------.  ",
      "  | .----------. |  ",
      "  | | ARCADE   | |  ",
      "  | |  PACK_v2 | |  ",
      "  | '----------' |  ",
      "  |  ||||||||||  |  ",
      "  '--------------'  "
    ].join("\n")
  }
  if (kind === "care") {
    return [
      " .------------------. ",
      " | > CRON  */30 * * | ",
      " | [FEED] [CLEAN]   | ",
      " '------------------' ",
      "     |__|    |__|     "
    ].join("\n")
  }
  if (id === "golden-ram" || kind === "consumable") {
    return [
      " .------------------. ",
      " | [##] [##] [##]   | ",
      " | GOLDEN_RAM  4096 | ",
      " '-++-++-++-++-++-+-' ",
      "   '' '' '' '' ''     "
    ].join("\n")
  }
  var c = EGG_PATTERNS[id] || "?"
  return [
    "      .-\"\"\"-.      ",
    "    .' " + c + "   " + c + " '.    ",
    "   / " + c + "   " + c + "   " + c + " \\   ",
    "  ;  " + c + "   " + c + "   " + c + "  ;  ",
    "  |    " + c + "   " + c + "    |  ",
    "   \\ " + c + "   " + c + "   " + c + " /   ",
    "    '.       .'    ",
    "      '-...-'      "
  ].join("\n")
}

// Per-dot heights for one heartbeat (P wave, QRS spike, T wave) on a 48-dot period.
var ECG_BEAT_DOTS = [
  0, 0, 0, 0, 0.04, 0.09, 0.12, 0.09, 0.04, 0, 0, 0, 0, -0.08, 0.55, 1.0,
  0.3, -0.2, -0.08, 0, 0, 0, 0, 0, 0.05, 0.12, 0.18, 0.22, 0.22, 0.18, 0.12, 0.05,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
]

// Scrolling ECG drawn as a continuous braille line (2×4 dots per cell), `cols`
// characters wide and `rows` lines tall. Amplitude follows health; deep sleep
// slows the beat and shrinks it to a faint ripple.
function ecgBraille(cols, rows, phase, health, asleep) {
  var c = Math.max(1, Math.min(200, Math.floor(Number(cols) || 1)))
  var r = Math.max(1, Math.min(30, Math.floor(Number(rows) || 1)))
  var W = c * 2
  var H = r * 4
  var period = asleep ? 96 : ECG_BEAT_DOTS.length
  var amp = asleep ? 0.3 : Math.max(0.25, clampPercent(health) / 100)
  var base = Math.round((H - 1) * 0.74)
  var span = Math.max(1, base - 1)
  var cells = []
  for (var i = 0; i < c * r; i++) cells.push(0)
  var BITS = [[0x01, 0x02, 0x04, 0x40], [0x08, 0x10, 0x20, 0x80]]
  function plot(x, y) {
    if (x < 0 || x >= W || y < 0 || y >= H) return
    var cell = Math.floor(y / 4) * c + Math.floor(x / 2)
    cells[cell] |= BITS[x % 2][y % 4]
  }
  var p = Math.floor(Number(phase) || 0) * 4
  var prevY = -1
  for (var x = 0; x < W; x++) {
    var k = ((x + p) % period + period) % period
    var v = k < ECG_BEAT_DOTS.length ? ECG_BEAT_DOTS[k] : 0
    var y = Math.max(0, Math.min(H - 1, Math.round(base - v * amp * span)))
    if (prevY < 0) prevY = y
    var lo = Math.min(prevY, y)
    var hi = Math.max(prevY, y)
    for (var yy = lo; yy <= hi; yy++) plot(x, yy)
    prevY = y
  }
  var lines = []
  for (var row = 0; row < r; row++) {
    var line = ""
    for (var col = 0; col < c; col++) line += String.fromCharCode(0x2800 + cells[row * c + col])
    lines.push(line)
  }
  return lines.join("\n")
}

// True when a multi-line ASCII block drawn at `px` (with the 1.08 line height
// the art stages use) fits inside boxW × boxH, so stages can hide instead of clip.
function asciiFits(text, boxW, boxH, px) {
  var lines = String(text || "").split("\n")
  var cols = 1
  for (var i = 0; i < lines.length; i++) cols = Math.max(cols, lines[i].length)
  var size = Math.max(1, Number(px) || 1)
  return cols * size * 0.62 <= (Number(boxW) || 0) && lines.length * size * 1.08 * 1.22 <= (Number(boxH) || 0)
}

// ── CARE ACTIONS (shared list from the daemon, src/buddy/careActions.ts) ──

// Used only until the first daemon snapshot arrives, or if an older daemon
// sends no list. The daemon's list always wins.
var DEFAULT_CARE_ACTIONS = [
  { id: "feed", label: "Feed", hotkey: "F", state: "ready", tone: "normal", hint: "Feed companion (F)", memoryTags: ["feed", "feed_full", "feed_messy"], logVerb: "fed" },
  { id: "pet", label: "Pet", hotkey: "P", state: "ready", tone: "normal", hint: "Pet companion (P)", memoryTags: ["pet"], logVerb: "petted" },
  { id: "clean", label: "Clean", hotkey: "X", state: "ready", tone: "normal", hint: "Clean messes (X)", memoryTags: ["clean"], logVerb: "cleaned up after" },
  { id: "meds", label: "Meds", hotkey: "M", state: "ready", tone: "normal", hint: "Give medicine (M)", memoryTags: ["heal", "heal_deep", "no_meds"], logVerb: "gave medicine to" }
]

function normalizeCareActions(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_CARE_ACTIONS.slice()
  var out = []
  var seen = {}
  for (var i = 0; i < raw.length && out.length < 12; i++) {
    var a = raw[i]
    if (!a || typeof a !== "object") continue
    var id = sanitizeId(a.id, 32).toLowerCase().replace(/[^a-z0-9_-]/g, "")
    if (id === "" || seen[id]) continue
    seen[id] = true
    var state = String(a.state || "ready")
    if (state !== "ready" && state !== "needed" && state !== "blocked") state = "ready"
    var tone = String(a.tone || "normal")
    if (tone !== "normal" && tone !== "warning" && tone !== "urgent") tone = "normal"
    var hotkey = plainText(a.hotkey || "", 1).toUpperCase().replace(/[^A-Z]/g, "")
    var tags = []
    if (Array.isArray(a.memoryTags)) {
      for (var t = 0; t < a.memoryTags.length && tags.length < 8; t++) {
        var tag = sanitizeId(a.memoryTags[t], 32).toLowerCase()
        if (tag !== "") tags.push(tag)
      }
    }
    out.push({
      id: id,
      label: plainText(a.label || id, 16) || id,
      hotkey: hotkey,
      state: state,
      tone: tone,
      hint: plainText(a.hint || "", 80),
      memoryTags: tags,
      logVerb: plainText(a.logVerb || "", 24)
    })
  }
  return out.length > 0 ? out : DEFAULT_CARE_ACTIONS.slice()
}

// Button text, e.g. "[F] Feed"
function careActionLabel(action) {
  if (!action) return ""
  return action.hotkey ? "[" + action.hotkey + "] " + action.label : action.label
}

// The care action whose hotkey matches a typed key, or null
function careActionForKey(actions, key) {
  var k = String(key || "").toUpperCase()
  if (k.length !== 1 || !Array.isArray(actions)) return null
  for (var i = 0; i < actions.length; i++) {
    if (actions[i] && actions[i].hotkey === k) return actions[i]
  }
  return null
}

// Chat-log line for a memory tag written after a care action, e.g.
// "ADMIN fed PIXEL", or "" when the tag is not a care action
function careLogText(actions, tag, adminName, petName) {
  var t = String(tag || "").toLowerCase()
  if (t === "" || !Array.isArray(actions)) return ""
  for (var i = 0; i < actions.length; i++) {
    var a = actions[i]
    if (!a || !Array.isArray(a.memoryTags) || a.memoryTags.indexOf(t) < 0) continue
    var verb = a.logVerb || ("used " + a.label + " on")
    return String(adminName || "ADMIN") + " " + verb + " " + String(petName || "SHELLBIT")
  }
  return ""
}

var ROSTER_SORTS = ["newest", "oldest", "care", "bond", "rarity", "name"]

function _rarityRank(pet) {
  if (pet.diamondTier === "transcendent") return 7
  if (pet.diamondTier === "prismatic") return 6
  return ["common", "uncommon", "rare", "epic", "legendary"].indexOf(String(pet.rarity || "").toLowerCase()) + 1
}

// Search and sort for the roster. Ties keep hatch order.
function arrangeRoster(list, options) {
  var opts = options || {}
  var words = String(opts.query || "").toLowerCase().split(/\s+/).filter(function(w) { return w !== "" })
  var out = []
  for (var i = 0; list && i < list.length; i++) {
    var pet = list[i]
    if (!pet) continue
    if (opts.favs && pet.favorite !== true) continue
    var text = [pet.name, pet.species, pet.rarity, pet.diamondTier, pet.specialty, pet.shiny ? "shiny" : ""].join(" ").toLowerCase()
    var matches = words.every(function(w) { return text.indexOf(w) !== -1 })
    if (matches) out.push({ pet: pet, order: i })
  }
  function care(p) { return p.urgent ? 2 : (p.needsAttention ? 1 : 0) }
  var compare = {
    newest: function(a, b) { return b.order - a.order },
    care: function(a, b) { return care(b.pet) - care(a.pet) },
    bond: function(a, b) { return (Number(b.pet.bondLevel) || 1) - (Number(a.pet.bondLevel) || 1) },
    rarity: function(a, b) { return _rarityRank(b.pet) - _rarityRank(a.pet) },
    name: function(a, b) { return String(a.pet.name || "").localeCompare(String(b.pet.name || "")) }
  }[opts.sort]
  if (compare) out.sort(function(a, b) { return compare(a, b) || a.order - b.order })
  return out.map(function(entry) { return entry.pet })
}
