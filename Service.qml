import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import "Model.js" as Model

Item {
  id: root

  property var shell: null
  property var settings: ({})

  Commons.Translations {
    id: svcStrings
    directory: Qt.resolvedUrl("i18n")
  }

  readonly property string pluginId: "io.github.evol-luci.shellbits"
  readonly property string scriptDir: String(Qt.resolvedUrl("scripts")).replace(/^file:\/\//, "").replace(/\/+$/, "")
  readonly property string daemonScript: scriptDir + "/run-daemon.sh"
  readonly property string launchArcadeScript: scriptDir + "/launch-arcade.sh"
  readonly property int daemonPort: {
    var envPort = parseInt(Quickshell.env("SHELLBITS_PORT") || "40440", 10)
    return (isFinite(envPort) && envPort >= 1 && envPort <= 65535) ? envPort : 40440
  }
  readonly property string baseUrl: "http://127.0.0.1:" + daemonPort
  readonly property string sseUrl: baseUrl + "/api/events"
  readonly property int maxPayloadBytes: 524288
  // The daemon answers only callers that know its key, kept in a private file
  readonly property string dataDir: Quickshell.env("BUDDY_DATA_DIR") || (Quickshell.env("HOME") + "/.config/buddy-desktop-widget")
  readonly property string apiKeyPath: dataDir + "/api-key.header"
  // Set only while the daemon has shown that it knows the key too
  property string _apiKey: ""
  property string _daemonError: ""

  // Daemon & request lifecycle
  property string daemonState: "starting" // starting | connected | offline | error
  property string lastError: ""
  // Set while the daemon cannot write the save file
  property string saveError: ""
  property string actionStatus: ""
  property bool busy: false
  property bool talkBusy: false
  property string talkPartial: ""   // reply so far, while it streams in
  property string talkMessage: ""   // message being answered, or the one that failed
  property string talkProblem: ""   // offline | model-missing | timeout | empty | failed | cancelled | daemon
  property bool ownsDaemon: false
  property bool destroying: false
  property int reconnectAttempt: 0
  property int _readyChecks: 0

  // Companion snapshot fields
  property bool hasCompanion: false
  property string pendingHatchType: ""
  property var companion: null

  signal eggPurchasedForHatch(string eggType)
  signal companionHatched(var companion)
  signal hatUnboxed(string hatId)
  signal panelTabRequested(int tabIndex, bool focusInput)
  property string companionId: ""
  property int companionIndex: 0
  property string companionName: ""
  property string companionSpecies: ""
  property string companionRarity: "common"
  property string rarityStars: "★"
  property string companionDiamondTier: ""
  property bool companionShiny: false
  property string faceGlyph: ""
  property string companionHat: "none"
  property string companionPersonality: ""
  property string companionSpecialty: ""
  property int hunger: 0
  property int happiness: 100
  property int health: 100
  property int poopCount: 0
  property bool isSick: false
  property bool isDeepSleep: false
  property int recoveries: 0
  property int bondLevel: 1
  property int bondXp: 0
  property int bondXpMax: 100
  property int bondXpPercent: 0
  property string bondTitle: ""
  property int ageDays: 0
  property int ageHours: 0
  property bool favorite: false
  property bool needsAttention: false
  property var attentionReasons: []
  property real selfCareMs: 0
  property real caretakerMs: 0
  // Off-screen pets that need the player: [{ id, index, name, reasons, urgent }]
  property var careAlerts: []
  property string _careAlertsSig: "[]"
  // Recent alerts and milestones, newest first: [{ time, kind, text, seen }]
  property var alertLog: []
  property string _alertLogSig: "[]"
  readonly property int unseenAlerts: alertLog.filter(function(e) { return !e.seen }).length
  // What happened while the computer was off, until dismissed
  property var awaySummary: null
  property string _awaySig: "null"
  property var nextMilestones: []
  property var companionStats: ({})
  property var spriteFrames: []
  property var joyFrames: []
  property string mood: "okay"
  property var _careBefore: null
  // A care action landed or was refused; detail is the vital it moved
  signal careEffect(string kind, string detail)

  // Economy & modes
  property string playerName: "ADMIN"
  property int globalPoints: 0
  property int lifetimePoints: 0
  property int loginStreak: 0
  property bool tamagotchiMode: true
  property bool favoritesOnly: false
  property bool minimalMode: false

  // Ollama status
  property string ollamaModel: ""
  property string ollamaProblem: ""
  property bool ollamaWarm: false

  // Active seasonal event
  property string activeEventId: "none"
  property string activeEventName: ""
  property string activeEventBadge: ""

  // Reaction, milestone, anomaly
  property string reactionText: ""
  property bool reactionProactive: false
  property bool reactionUrgent: false
  property double reactionTimestamp: 0
  property string milestoneText: ""
  property bool hasAnomaly: false
  property var anomaly: null

  // Collections (signature-guarded to avoid resetting inputs/scroll)
  property var roster: []
  property var meadow: []
  property var closestGoals: []
  property var speciesCatalog: []
  property var shop: []
  property var wardrobe: []
  property var games: []
  property var achievements: ({})
  property var stampDetails: []
  property var achievementCategories: []
  property int achievementsDone: 0
  property int achievementsTotal: 0
  property int achievementsPercent: 0
  property var chatLog: []
  property var facts: []
  property var bonds: []
  property var keepsakes: []
  // Shared care-action list from the daemon (src/buddy/careActions.ts)
  property var careActions: Model.normalizeCareActions(null)
  property string _careActionsSig: JSON.stringify(careActions)

  // Preferences
  property bool overlayVisible: false
  property string overlayCorner: "bottom-right"
  property string overlayLayer: "top"
  property int overlayOpacity: 85
  property bool notificationsEnabled: true
  property bool desktopAwareness: true
  property var prefs: ({})
  property var guide: null
  property var settingsInfo: null

  // Internal state
  property string _rosterSig: "[]"
  property string _meadowSig: "[]"
  property string _closestSig: "[]"
  property string _speciesCatalogSig: "[]"
  property string _shopSig: "[]"
  property string _wardrobeSig: "[]"
  property string _gamesSig: "[]"
  property string _chatLogSig: "[]"
  property string _bondsSig: "[]"
  property string _keepsakesSig: "[]"
  property string _nextMilestonesSig: "[]"
  property string _stampDetailsSig: "[]"
  property string _achievementCategoriesSig: "[]"
  property string _sseEventName: ""
  property string _sseData: ""
  property var _actionQueue: []
  property string _lastNotifiedAnomalyId: ""

  // Active native XMLHttpRequest handles & flight flags
  property var _healthXhr: null
  property var _stateXhr: null
  property var _actionXhr: null
  property var _talkXhr: null
  property bool _healthInFlight: false
  property bool _stateInFlight: false
  property bool _actionInFlight: false
  property bool _talkInFlight: false

  readonly property var _backoffMs: [2000, 4000, 8000, 15000, 30000]

  function setStatus(text) {
    var clean = Model.plainText(text, 140)
    actionStatus = clean
    if (clean !== "") actionStatusTimer.restart()
    else actionStatusTimer.stop()
  }

  function sendNotification(title, body) {
    if (!notificationsEnabled) return
    var payload = Model.buildNotificationArgs(title, body)
    if (payload.body === "") return
    Commons.Util.execArgv(payload.argv)
  }

  function openPanel() {
    if (shell && typeof shell.summon === "function")
      shell.summon(pluginId, "{}")
  }

  function openPanelToTab(tabIndex, focusInput) {
    var clamped = Math.max(0, Math.min(5, Math.floor(Number(tabIndex) || 0)))
    root.panelTabRequested(clamped, focusInput === true)
    openPanel()
  }

  function closePanel() {
    if (shell && typeof shell.hide === "function")
      shell.hide(pluginId)
  }

  function togglePanel() {
    if (shell && typeof shell.toggle === "function")
      shell.toggle(pluginId, "{}")
  }

  function _abortXhr(xhr) {
    if (!xhr) return
    try { xhr.onreadystatechange = null } catch (e) {}
    try { xhr.ontimeout = null } catch (e) {}
    try { xhr.onerror = null } catch (e) {}
    try { xhr.abort() } catch (e) {}
  }

  // All localhost GET/POST JSON calls use native QtQuick XMLHttpRequest
  // (replacing Process stdinEnabled curl piping) so payloads stay strictly in
  // the loopback HTTP body with zero subprocess overhead.
  function _sendJsonXhr(method, path, bodyStr, timeoutMs, onDone) {
    if (destroying || typeof path !== "string" || path.charAt(0) !== "/") {
      onDone(false, 0, null, svcStrings.t("service.err.invalidRequest"))
      return null
    }

    var isHealthCheck = path.indexOf("/healthz") === 0
    if (!isHealthCheck && _apiKey === "") {
      onDone(false, 0, null, svcStrings.t("service.err.connectionFailed"))
      return null
    }

    var xhr = new XMLHttpRequest()
    var settled = false

    function finish(ok, status, parsed, rawText) {
      if (settled) return
      settled = true
      onDone(ok, status, parsed, rawText)
    }

    xhr.onreadystatechange = function() {
      if (xhr.readyState === XMLHttpRequest.LOADING && !settled && String(xhr.responseText || "").length > maxPayloadBytes) {
        finish(false, 0, null, svcStrings.t("service.err.responseTooLarge"))
        _abortXhr(xhr)
        return
      }
      if (xhr.readyState !== XMLHttpRequest.DONE) return
      if (destroying || settled) return
      var status = Number(xhr.status) || 0
      var text = String(xhr.responseText || "")
      if (text.length > maxPayloadBytes) {
        finish(false, status, null, svcStrings.t("service.err.responseTooLarge"))
        return
      }
      var parsed = text.length > 0 ? Model.safeParseJson(text, maxPayloadBytes) : null
      var ok = status >= 200 && status < 300
      finish(ok, status, parsed, text)
    }

    xhr.ontimeout = function() {
      if (destroying || settled) return
      finish(false, 0, null, svcStrings.t("service.err.timeout"))
    }

    xhr.onerror = function() {
      if (destroying || settled) return
      finish(false, 0, null, svcStrings.t("service.err.connectionFailed"))
    }

    try {
      xhr.open(method, baseUrl + path, true)
      try { xhr.timeout = timeoutMs } catch (e) {}
      xhr.setRequestHeader("Accept", "application/json")
      if (!isHealthCheck) xhr.setRequestHeader("X-ShellBits-Key", _apiKey)
      if (method === "POST") {
        xhr.setRequestHeader("Content-Type", "application/json")
        xhr.send(bodyStr !== null && bodyStr !== undefined ? bodyStr : "{}")
      } else {
        xhr.send()
      }
    } catch (e) {
      finish(false, 0, null, svcStrings.t("service.err.dispatchError"))
      return null
    }
    return xhr
  }

  function applySnapshot(snap) {
    if (!snap || typeof snap !== "object") return

    daemonState = "connected"
    lastError = ""
    saveError = Model.plainText(snap.saveError || "", 140)
    reconnectAttempt = 0

    hasCompanion = snap.hasCompanion === true && !!snap.companion
    pendingHatchType = snap.pendingHatchType ? Model.sanitizeId(snap.pendingHatchType, 32).toLowerCase() : ""
    if (hasCompanion) {
      let c = snap.companion
      companion = c
      companionId = Model.sanitizeId(c.id || "", 64)
      companionIndex = Number(c.index) || 0
      companionName = Model.plainText(c.name || "", 40)
      companionSpecies = Model.plainText(c.species || "", 32)
      companionRarity = Model.plainText(c.rarity || "common", 24).toLowerCase()
      rarityStars = Model.plainText(c.rarityStars || "★", 12) || "★"
      companionDiamondTier = c.diamondTier ? Model.plainText(c.diamondTier, 24).toLowerCase() : ""
      companionShiny = c.shiny === true
      faceGlyph = Model.plainText(c.faceGlyph || "", 24)
      companionHat = Model.sanitizeId(c.hat || "none", 40) || "none"
      companionPersonality = Model.plainText(c.personality || "", 64)
      companionSpecialty = Model.plainText(c.specialty || "", 32)
      hunger = Model.clampPercent(c.hunger)
      happiness = Model.clampPercent(c.happiness)
      health = Model.clampPercent(c.health)
      poopCount = Math.max(0, Math.min(99, Math.round(Number(c.poopCount) || 0)))
      isSick = c.isSick === true
      isDeepSleep = c.isDeepSleep === true
      recoveries = Math.max(0, Math.round(Number(c.recoveries) || 0))
      bondLevel = Math.max(1, Math.round(Number(c.bondLevel) || 1))
      bondXp = Math.max(0, Math.round(Number(c.bondXp) || 0))
      bondXpMax = Math.max(1, Math.round(Number(c.bondXpMax) || (bondLevel * 100)))
      bondXpPercent = c.bondXpPercent !== undefined
        ? Model.clampPercent(c.bondXpPercent)
        : Model.clampPercent((bondXp / bondXpMax) * 100)
      bondTitle = Model.plainText(c.bondTitle || "", 40)
      ageDays = Math.max(0, Math.round(Number(c.ageDays) || 0))
      ageHours = Math.max(0, Math.min(23, Math.round(Number(c.ageHours) || 0)))
      favorite = c.favorite === true
      needsAttention = c.needsAttention === true
      attentionReasons = Array.isArray(c.attentionReasons) ? c.attentionReasons.slice(0, 8) : []
      selfCareMs = Math.max(0, Number(c.selfCareMs) || 0)
      caretakerMs = Math.max(0, Number(c.caretakerMs) || 0)
      companionStats = (c.stats && typeof c.stats === "object") ? c.stats : ({})
      spriteFrames = Array.isArray(c.spriteFrames) ? c.spriteFrames.slice(0, 6) : []
      joyFrames = Array.isArray(c.joyFrames) ? c.joyFrames.slice(0, 6) : []
      mood = Model.sanitizeId(c.mood || "okay", 16) || "okay"

      let nextMiles = Array.isArray(c.nextMilestones) ? c.nextMilestones.slice(0, 16) : []
      let milesSig = JSON.stringify(nextMiles)
      if (milesSig !== _nextMilestonesSig) {
        _nextMilestonesSig = milesSig
        nextMilestones = nextMiles
      }
    } else {
      companion = null
      companionId = ""
      companionIndex = 0
      companionName = ""
      companionSpecies = ""
      companionRarity = "common"
      rarityStars = "★"
      companionDiamondTier = ""
      companionShiny = false
      faceGlyph = ""
      companionHat = "none"
      companionPersonality = ""
      companionSpecialty = ""
      hunger = 0
      happiness = 100
      health = 100
      poopCount = 0
      isSick = false
      isDeepSleep = false
      recoveries = 0
      bondLevel = 1
      bondXp = 0
      bondXpMax = 100
      bondXpPercent = 0
      bondTitle = ""
      ageDays = 0
      ageHours = 0
      favorite = false
      needsAttention = false
      attentionReasons = []
      selfCareMs = 0
      caretakerMs = 0
      companionStats = ({})
      spriteFrames = []
      joyFrames = []
      mood = "okay"
      if (_nextMilestonesSig !== "[]") {
        _nextMilestonesSig = "[]"
        nextMilestones = []
      }
    }

    var eco = snap.economy && typeof snap.economy === "object" ? snap.economy : ({})
    playerName = Model.plainText(eco.playerName || "ADMIN", 32) || "ADMIN"
    globalPoints = Math.max(0, Math.round(Number(eco.globalPoints) || 0))
    lifetimePoints = Math.max(0, Math.round(Number(eco.lifetimePoints) || 0))
    loginStreak = Math.max(0, Math.round(Number(eco.loginStreak) || 0))
    tamagotchiMode = eco.tamagotchiMode !== false
    favoritesOnly = eco.favoritesOnly === true
    minimalMode = eco.minimalMode === true

    var ol = snap.ollama && typeof snap.ollama === "object" ? snap.ollama : ({})
    ollamaModel = Model.plainText(ol.model || "", 64)
    ollamaProblem = Model.sanitizeId(ol.problem || "", 24)
    ollamaWarm = ol.warm === true

    var ev = snap.activeEvent && typeof snap.activeEvent === "object" ? snap.activeEvent : ({})
    activeEventId = Model.sanitizeId(ev.id || "none", 40) || "none"
    activeEventName = Model.plainText(ev.name || "", 48)
    activeEventBadge = Model.plainText(ev.badge || "", 24)

    if (snap.reaction && typeof snap.reaction === "object") {
      reactionText = Model.plainText(snap.reaction.text || "", 600)
      reactionProactive = snap.reaction.isProactive === true
      reactionUrgent = snap.reaction.urgent === true
      reactionTimestamp = Number(snap.reaction.timestamp) || 0
    } else if (typeof snap.reaction === "string") {
      reactionText = Model.plainText(snap.reaction, 600)
      reactionProactive = false
      reactionUrgent = false
    } else {
      reactionText = ""
      reactionProactive = false
      reactionUrgent = false
    }

    milestoneText = snap.milestone ? Model.plainText(snap.milestone, 180) : ""

    if (snap.anomaly && typeof snap.anomaly === "object" && snap.anomaly.id) {
      hasAnomaly = true
      anomaly = snap.anomaly
    } else {
      hasAnomaly = false
      anomaly = null
    }

    var nextAlerts = Array.isArray(snap.careAlerts) ? snap.careAlerts.slice(0, 512) : []
    var alertsSig = JSON.stringify(nextAlerts)
    if (alertsSig !== _careAlertsSig) {
      _careAlertsSig = alertsSig
      careAlerts = nextAlerts
    }
    var nextLog = Model.normalizeAlertLog(snap.alertLog)
    var logSig = JSON.stringify(nextLog)
    if (logSig !== _alertLogSig) {
      _alertLogSig = logSig
      alertLog = nextLog
    }
    var nextAway = Model.normalizeAwaySummary(snap.awaySummary)
    var awaySig = JSON.stringify(nextAway)
    if (awaySig !== _awaySig) {
      _awaySig = awaySig
      awaySummary = nextAway
    }
    var nextRoster = Array.isArray(snap.roster) ? snap.roster.slice(0, 512) : []
    var rosterSig = JSON.stringify(nextRoster)
    if (rosterSig !== _rosterSig) {
      _rosterSig = rosterSig
      roster = nextRoster
    }

    var nextMeadow = Array.isArray(snap.meadow) ? snap.meadow.slice(0, 512) : []
    var meadowSig = JSON.stringify(nextMeadow)
    if (meadowSig !== _meadowSig) {
      _meadowSig = meadowSig
      meadow = nextMeadow
    }

    var nextSpeciesCatalog = Array.isArray(snap.speciesCatalog) ? snap.speciesCatalog.slice(0, 64) : []
    var speciesSig = JSON.stringify(nextSpeciesCatalog)
    if (speciesSig !== _speciesCatalogSig) {
      _speciesCatalogSig = speciesSig
      speciesCatalog = nextSpeciesCatalog
    }

    var nextShop = Array.isArray(snap.shop) ? snap.shop.slice(0, 32) : []
    var shopSig = JSON.stringify(nextShop)
    if (shopSig !== _shopSig) {
      _shopSig = shopSig
      shop = nextShop
    }

    var nextWardrobe = Array.isArray(snap.wardrobe) ? snap.wardrobe.slice(0, 64) : []
    var wardrobeSig = JSON.stringify(nextWardrobe)
    if (wardrobeSig !== _wardrobeSig) {
      _wardrobeSig = wardrobeSig
      wardrobe = nextWardrobe
    }

    var nextGames = Array.isArray(snap.games) ? snap.games.slice(0, 40) : []
    var gamesSig = JSON.stringify(nextGames)
    if (gamesSig !== _gamesSig) {
      _gamesSig = gamesSig
      games = nextGames
    }

    var ach = (snap.achievements && typeof snap.achievements === "object") ? snap.achievements : ({})
    achievements = ach
    achievementsDone = Math.max(0, Math.round(Number(ach.totalDone) || 0))
    achievementsTotal = Math.max(0, Math.round(Number(ach.totalAll) || 0))
    achievementsPercent = Model.clampPercent(ach.percent)

    var nextStampDetails = Array.isArray(ach.stampDetails) ? ach.stampDetails.slice(0, 64) : []
    var stampDetailsSig = JSON.stringify(nextStampDetails)
    if (stampDetailsSig !== _stampDetailsSig) {
      _stampDetailsSig = stampDetailsSig
      stampDetails = nextStampDetails
    }

    var nextAchCategories = Array.isArray(ach.categories) ? ach.categories.slice(0, 32) : []
    var achCategoriesSig = JSON.stringify(nextAchCategories)
    if (achCategoriesSig !== _achievementCategoriesSig) {
      _achievementCategoriesSig = achCategoriesSig
      achievementCategories = nextAchCategories
    }

    var nextClosest = Array.isArray(ach.closest) ? ach.closest.slice(0, 10) : []
    var closestSig = JSON.stringify(nextClosest)
    if (closestSig !== _closestSig) {
      _closestSig = closestSig
      closestGoals = nextClosest
    }

    var nextChatLog = Array.isArray(snap.chatLog) ? snap.chatLog.slice(-40) : []
    var chatLogSig = JSON.stringify(nextChatLog)
    if (chatLogSig !== _chatLogSig) {
      _chatLogSig = chatLogSig
      chatLog = nextChatLog
    }

    var nextFacts = Array.isArray(snap.facts) ? snap.facts.slice(0, 12) : []
    if (JSON.stringify(nextFacts) !== JSON.stringify(facts)) facts = nextFacts

    var nextBonds = Array.isArray(snap.bonds) ? snap.bonds : []
    var bondsSig = JSON.stringify(nextBonds)
    if (bondsSig !== _bondsSig) {
      _bondsSig = bondsSig
      bonds = nextBonds
    }

    var nextKeepsakes = Array.isArray(snap.keepsakes) ? snap.keepsakes.slice(0, 20) : []
    var keepsakesSig = JSON.stringify(nextKeepsakes)
    if (keepsakesSig !== _keepsakesSig) {
      _keepsakesSig = keepsakesSig
      keepsakes = nextKeepsakes
    }

    var nextCareActions = Model.normalizeCareActions(snap.careActions)
    var careActionsSig = JSON.stringify(nextCareActions)
    if (careActionsSig !== _careActionsSig) {
      _careActionsSig = careActionsSig
      careActions = nextCareActions
    }

    if (snap.prefs && typeof snap.prefs === "object") {
      overlayVisible = snap.prefs.overlayVisible === true
      if (snap.prefs.overlayCorner) {
        let corner = String(snap.prefs.overlayCorner).toLowerCase().trim()
        if (corner === "bottom-right" || corner === "bottom-left" || corner === "top-left" || corner === "top-right")
          overlayCorner = corner
      }
      if (snap.prefs.overlayLayer) {
        let layer = String(snap.prefs.overlayLayer).toLowerCase().trim()
        if (layer === "top" || layer === "bottom")
          overlayLayer = layer
      }
      if (snap.prefs.overlayOpacity !== undefined)
        overlayOpacity = Model.clampPercent(snap.prefs.overlayOpacity)
      if (snap.prefs.notificationsEnabled !== undefined)
        notificationsEnabled = snap.prefs.notificationsEnabled === true
      if (snap.prefs.desktopAwareness !== undefined)
        desktopAwareness = snap.prefs.desktopAwareness === true
      if (JSON.stringify(snap.prefs) !== JSON.stringify(prefs)) prefs = snap.prefs
    }
    var nextGuide = snap.guide && typeof snap.guide === "object" ? snap.guide : null
    if (JSON.stringify(nextGuide) !== JSON.stringify(guide)) guide = nextGuide
  }

  function handleSseBlock(rawBlock) {
    var block = String(rawBlock === null || rawBlock === undefined ? "" : rawBlock)
    if (block === "") return
    var lines = block.split("\n")
    var evName = ""
    var dataBuf = ""

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i]
      if (line.length > 0 && line.charAt(line.length - 1) === "\r")
        line = line.slice(0, -1)
      if (line === "" || line.charAt(0) === ":") continue
      if (line.indexOf("event:") === 0) {
        evName = line.slice(6).trim()
      } else if (line.indexOf("data:") === 0) {
        var chunk = line.slice(5)
        if (chunk.length > 0 && chunk.charAt(0) === " ") chunk = chunk.slice(1)
        if (dataBuf.length + chunk.length <= maxPayloadBytes) {
          dataBuf = dataBuf === "" ? chunk : (dataBuf + "\n" + chunk)
        }
      }
    }

    if (dataBuf !== "") {
      dispatchSseEvent(evName || "message", dataBuf)
    }
  }

  function dispatchSseEvent(eventName, rawData) {
    var parsed = Model.safeParseJson(rawData, maxPayloadBytes)
    if (!parsed || typeof parsed !== "object") return

    if (eventName === "state") {
      applySnapshot(parsed)
    } else if (eventName === "chat") {
      if (_talkInFlight) talkPartial = Model.plainText(parsed.text || "", 1000)
    } else if (eventName === "milestone") {
      let mText = Model.plainText(parsed.text || "", 180)
      if (mText !== "") {
        milestoneText = mText
        setStatus(mText)
        sendNotification(svcStrings.t("service.notify.title"), mText)
      }
    } else if (eventName === "notice") {
      // Routine alerts stay inside the panel: status line and log only
      setStatus(Model.plainText(parsed.text || "", 180))
    } else if (eventName === "anomaly") {
      let aId = Model.sanitizeId(parsed.id || "", 64)
      let aMsg = Model.plainText(parsed.message || "", 200)
      if (aId !== "" && aId !== _lastNotifiedAnomalyId) {
        _lastNotifiedAnomalyId = aId
        sendNotification(
          svcStrings.t("service.notify.anomalyTitle"),
          aMsg || svcStrings.t("service.notify.anomalyFallback")
        )
      }
    }
  }

  function _handleHealthResult(ok) {
    if (destroying) return
    if (ok) {
      _readyChecks = 0
      daemonReadyTimer.stop()
      connectSse()
      fetchState()
    } else if (!daemonProc.running) {
      if (reconnectTimer.running) return // stopped a moment ago; wait before the next try
      _readyChecks = 0
      ownsDaemon = true
      _daemonError = ""
      daemonProc.command = [daemonScript]
      daemonProc.running = true
      daemonReadyTimer.restart()
    } else {
      daemonReadyTimer.restart()
    }
  }

  function _readApiKey() {
    apiKeyView.failed = false
    apiKeyView.reload()
    apiKeyView.waitForJob() // reload() reads in the background
    return apiKeyView.failed ? "" : Model.apiKeyFromHeader(apiKeyView.text())
  }

  // Asks the daemon to prove that it knows the key before the key or anything
  // about the pets is sent, in case another program has taken the port.
  function probeHealth() {
    if (destroying || _healthInFlight) return
    var key = _readApiKey()
    var challenge = Model.randomHex(32)
    _healthInFlight = true
    healthWatchdog.restart()
    _healthXhr = _sendJsonXhr("GET", "/healthz?challenge=" + challenge, null, 5000, function(ok, status, parsed) {
      healthWatchdog.stop()
      _healthInFlight = false
      _healthXhr = null
      var known = ok && key !== "" && !!parsed && parsed.proof === Model.hmacSha256(key, challenge)
      _apiKey = known ? key : ""
      _handleHealthResult(known)
    })
  }

  function ensureDaemonAndConnect() {
    if (destroying) return
    daemonState = "starting"
    reconnectTimer.stop()
    probeHealth()
  }

  // -q and --noproxy: a curl setting or a proxy must never get the key
  function connectSse() {
    if (destroying || sseProc.running) return
    _sseEventName = ""
    _sseData = ""
    sseProc.command = ["curl", "-q", "--noproxy", "*", "-sN", "--no-buffer", "--connect-timeout", "2", "--speed-limit", "1", "--speed-time", "70", "-H", "@" + apiKeyPath, sseUrl]
    sseProc.running = true
  }

  function scheduleReconnect() {
    if (destroying) return
    var idx = Math.min(reconnectAttempt, _backoffMs.length - 1)
    reconnectTimer.interval = _backoffMs[idx]
    reconnectAttempt = reconnectAttempt + 1
    reconnectTimer.restart()
  }

  function fetchState() {
    if (destroying || _stateInFlight) return
    _stateInFlight = true
    stateWatchdog.restart()
    _stateXhr = _sendJsonXhr("GET", "/api/state", null, 15000, function(ok, status, parsed) {
      stateWatchdog.stop()
      _stateInFlight = false
      _stateXhr = null
      if (destroying) return
      if (ok && parsed) applySnapshot(parsed)
    })
  }

  function refresh() {
    if (destroying) return
    if (daemonState !== "connected") {
      reconnectAttempt = 0
      ensureDaemonAndConnect()
    } else {
      fetchState()
    }
  }

  function enqueuePost(path, bodyObj) {
    if (destroying) return
    var payload = JSON.stringify(bodyObj === undefined || bodyObj === null ? ({}) : bodyObj)
    if (payload.length > 16384) {
      lastError = svcStrings.t("service.err.payloadTooLarge")
      return
    }
    if (_actionQueue.length >= 16) _actionQueue.shift()
    _actionQueue.push({ path: path, body: payload })
    pumpActionQueue()
  }

  function _vitals() {
    return { id: companionId, hunger: hunger, health: health, happiness: happiness }
  }

  function _announceCare(path, parsed) {
    var kind = { "/api/action/feed": "feed", "/api/action/pet": "pet", "/api/action/clean": "clean", "/api/action/meds": "meds" }[path]
    if (!kind || !_careBefore || _careBefore.id !== companionId) return
    if (parsed.ok === false || parsed.cooldown === true || parsed.refused === true) {
      careEffect("refused", "")
      return
    }
    var d = Model.careDelta(_careBefore, _vitals())
    careEffect(kind, d ? Model.signed(d.delta) + " " + svcStrings.t("stats." + d.stat) : "")
  }

  function pumpActionQueue() {
    if (destroying || _actionInFlight || _actionQueue.length === 0) return
    var next = _actionQueue.shift()
    _actionInFlight = true
    busy = true
    _careBefore = _vitals()
    actionWatchdog.restart()
    _actionXhr = _sendJsonXhr("POST", next.path, next.body, 15000, function(ok, status, parsed, rawText) {
      actionWatchdog.stop()
      _actionInFlight = false
      _actionXhr = null
      if (destroying) return
      busy = false
      if (parsed && typeof parsed === "object") {
        if (parsed.state) applySnapshot(parsed.state)
        _announceCare(next.path, parsed)
        if (parsed.ok === false || !ok) {
          lastError = Model.plainText(parsed.msg || parsed.error || svcStrings.t("service.err.actionFailed"), 140)
          setStatus(lastError)
        } else {
          lastError = ""
          if (parsed.msg) setStatus(parsed.msg)
          if (parsed.pendingHatchType) {
            var pType = Model.sanitizeId(parsed.pendingHatchType, 32).toLowerCase()
            if (pType !== "") {
              pendingHatchType = pType
              root.eggPurchasedForHatch(pType)
            }
          }
          if (next.path === "/api/shop/buy-hat" && parsed.hat) {
            root.hatUnboxed(Model.sanitizeId(parsed.hat, 40))
          }
          if (next.path === "/api/shop/hatch" && parsed.companion) {
            root.companionHatched(parsed.companion)
          }
        }
      } else if (!ok) {
        lastError = Model.plainText(rawText || svcStrings.t("service.err.requestFailed"), 140)
        setStatus(lastError)
      }
      pumpActionQueue()
    })
  }

  // Public action methods
  function feed() { enqueuePost("/api/action/feed", {}) }
  function pet() { enqueuePost("/api/action/pet", {}) }
  function clean() { enqueuePost("/api/action/clean", {}) }
  function meds() { enqueuePost("/api/action/meds", {}) }
  // Run any care action from the shared list; ids not in the list are ignored
  function careAction(actionId) {
    var id = Model.sanitizeId(actionId || "", 32).toLowerCase()
    if (id === "") return
    for (var i = 0; i < careActions.length; i++) {
      if (careActions[i].id === id) {
        enqueuePost("/api/action/" + id, {})
        return
      }
    }
  }
  function toggleMode() { enqueuePost("/api/action/toggle-mode", {}) }
  function cycle() { enqueuePost("/api/action/cycle", {}) }

  function selectCompanion(idOrIndex) {
    if (typeof idOrIndex === "number") {
      enqueuePost("/api/action/select", { index: Math.max(0, Math.floor(idOrIndex)) })
    } else {
      let cleanId = Model.sanitizeId(idOrIndex, 64)
      if (cleanId !== "") enqueuePost("/api/action/select", { id: cleanId })
    }
  }

  function renameCompanion(name) {
    var clean = Model.plainText(name, 32)
    if (clean === "") return
    enqueuePost("/api/action/rename", { name: clean })
  }

  function reflectOn(memoryId) {
    var clean = Model.plainText(memoryId, 64)
    if (clean !== "") enqueuePost("/api/action/reflect", { id: clean })
  }

  function toggleFavorite(companionId) {
    if (companionId !== undefined && companionId !== null) {
      var cleanId = Model.sanitizeId(companionId, 64)
      if (cleanId !== "") enqueuePost("/api/action/toggle-favorite", { id: cleanId })
      return
    }
    enqueuePost("/api/action/toggle-favorite", {})
  }
  // home: true calls a pet back, false sends it to the meadow
  function moveToMeadow(companionId, home) {
    var cleanId = Model.sanitizeId(companionId, 64)
    if (cleanId !== "") enqueuePost("/api/action/meadow", { id: cleanId, home: home === true })
  }
  function toggleFavsOnly() { enqueuePost("/api/action/toggle-favs-only", {}) }

  function talk(message) {
    if (destroying || _talkInFlight) return
    var clean = Model.plainText(message, 500)
    if (clean === "") return
    _talkInFlight = true
    talkBusy = true
    talkPartial = ""
    talkMessage = clean
    talkProblem = ""
    lastError = ""
    talkWatchdog.restart()
    _talkXhr = _sendJsonXhr("POST", "/api/talk", JSON.stringify({ message: clean }), 88000, function(ok, status, parsed, rawText) {
      if (!_talkInFlight) return
      _finishTalk()
      if (destroying) return
      if (parsed && parsed.state) applySnapshot(parsed.state)
      if (ok && parsed && parsed.ok === true) {
        talkMessage = ""
        if (parsed.reply) reactionText = Model.plainText(parsed.reply, 600)
      } else {
        talkProblem = Model.chatProblem(parsed ? parsed.problem : "", status)
      }
    })
  }

  function _finishTalk() {
    talkWatchdog.stop()
    _talkInFlight = false
    _talkXhr = null
    talkBusy = false
    talkPartial = ""
  }

  // Closing the request tells the daemon to stop the model as well
  function cancelTalk() {
    if (!_talkInFlight) return
    var xhr = _talkXhr
    _finishTalk()
    _abortXhr(xhr)
    talkProblem = "cancelled"
  }

  function dismissTalkProblem() {
    talkProblem = ""
    talkMessage = ""
  }

  function forgetChats() { enqueuePost("/api/chat/forget", {}) }
  function addFact(text) {
    var clean = Model.plainText(text, 120)
    if (clean !== "") enqueuePost("/api/facts", { add: clean })
  }
  function removeFact(text) { enqueuePost("/api/facts", { remove: String(text || "") }) }

  function copyText(text) {
    Commons.Util.execArgv(["wl-copy", "--", String(text || "")])
    setStatus(svcStrings.t("service.copied"))
  }

  function buyEgg(eggType) {
    var cleanType = Model.sanitizeId(eggType || "mystery", 32).toLowerCase()
    if (cleanType === "") return
    var isRealEgg = cleanType === "mystery" || cleanType === "prism" || cleanType === "ancient" || cleanType === "moth" || cleanType === "diamond"
    enqueuePost("/api/shop/buy-egg", isRealEgg ? { type: cleanType, autoHatch: false } : { type: cleanType })
  }

  function hatchEgg(eggType) {
    var cleanType = Model.sanitizeId(eggType || "mystery", 32).toLowerCase()
    enqueuePost("/api/shop/hatch", { type: cleanType || "mystery" })
  }

  function introduce(adminName) {
    var clean = Model.plainText(adminName || "", 32).trim()
    enqueuePost("/api/introduce", clean !== "" ? { name: clean } : {})
  }

  function buyHatBox() { enqueuePost("/api/shop/buy-hat", {}) }

  function equipHat(hatId) {
    var cleanHat = Model.sanitizeId(hatId || "none", 40).toLowerCase()
    enqueuePost("/api/wardrobe/equip", { hat: cleanHat || "none" })
  }

  function dismissAnomaly() { enqueuePost("/api/anomaly/dismiss", {}) }

  function dismissAwaySummary() { enqueuePost("/api/away/dismiss", {}) }
  function markAlertsSeen() { if (unseenAlerts > 0) enqueuePost("/api/alerts/seen", {}) }

  function clearReaction() {
    reactionText = ""
    enqueuePost("/api/reaction/clear", {})
  }

  function toggleOverlay() {
    var nextVal = !overlayVisible
    overlayVisible = nextVal
    enqueuePost("/api/prefs", { overlayVisible: nextVal })
  }

  function cycleOverlayCorner() {
    var nextCorner = Model.nextOverlayCorner(overlayCorner)
    overlayCorner = nextCorner
    enqueuePost("/api/prefs", { overlayCorner: nextCorner })
  }

  function setOverlayLayer(layer) {
    var next = String(layer || "").toLowerCase().trim()
    if (next !== "top" && next !== "bottom") return
    overlayLayer = next
    enqueuePost("/api/prefs", { overlayLayer: next })
  }

  function setOverlayOpacity(opacity) {
    var clamped = Model.clampPercent(opacity)
    overlayOpacity = clamped
    enqueuePost("/api/prefs", { overlayOpacity: clamped })
  }

  function cycleOverlayLayer() {
    setOverlayLayer(overlayLayer === "bottom" ? "top" : "bottom")
  }

  function setOverlayCorner(corner) {
    overlayCorner = corner
    enqueuePost("/api/prefs", { overlayCorner: corner })
  }

  function setPref(key, value) {
    var body = {}
    body[key] = value
    enqueuePost("/api/prefs", body)
  }

  // Turning one sense on also lifts the master switch, without waking the others
  function setSense(key, on) {
    var body = {}
    if (on && !desktopAwareness) {
      body = { desktopAwareness: true, weatherAwareness: false, mediaAwareness: false, appAwareness: false }
    }
    body[key] = on
    enqueuePost("/api/prefs", body)
    settingsReload.restart()
  }

  // Installed models, backups and what the senses see; read when Settings opens
  function loadSettings() {
    _sendJsonXhr("GET", "/api/settings", "", 8000, function(ok, status, parsed) {
      if (!destroying && ok && parsed) settingsInfo = parsed
    })
  }

  // Pairing: "pair", "list" or "remove". The answer goes only to the page that asked
  function askPhone(what, body, onDone) {
    _sendJsonXhr("POST", "/api/phone/" + what, JSON.stringify(body || {}), 12000, function(ok, status, parsed) {
      if (!destroying) onDone(ok && parsed ? parsed : null)
    })
  }

  function restoreBackup(backupId) {
    enqueuePost("/api/save/restore", { id: String(backupId || "") })
    settingsReload.restart()
  }

  Timer {
    id: settingsReload
    interval: 1200
    onTriggered: root.loadSettings()
  }

  function toggleNotifications() {
    var nextVal = !notificationsEnabled
    notificationsEnabled = nextVal
    enqueuePost("/api/prefs", { notificationsEnabled: nextVal })
  }

  function toggleDesktopAwareness() {
    var nextVal = !desktopAwareness
    desktopAwareness = nextVal
    enqueuePost("/api/prefs", { desktopAwareness: nextVal })
  }

  function setOllamaModel(modelName) {
    var clean = Model.plainText(modelName, 64)
    if (clean === "") return
    enqueuePost("/api/prefs", { ollamaModel: clean })
    settingsReload.restart()
  }

  function launchArcade(gameId, guestId) {
    var raw = String(gameId === null || gameId === undefined ? "" : gameId).trim().toLowerCase()
    var safeId = raw.replace(/[^a-z0-9_-]/g, "").slice(0, 32)
    var argv = safeId !== "" ? [launchArcadeScript, safeId] : [launchArcadeScript]
    var guest = String(guestId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64)
    if (safeId !== "" && guest !== "") argv.push(guest)
    Commons.Util.execArgv(argv)
  }

  // Lifecycle
  Component.onCompleted: ensureDaemonAndConnect()

  Component.onDestruction: {
    destroying = true
    reconnectTimer.stop()
    daemonReadyTimer.stop()
    actionStatusTimer.stop()
    healthWatchdog.stop()
    stateWatchdog.stop()
    actionWatchdog.stop()
    talkWatchdog.stop()
    _actionQueue = []
    _abortXhr(_healthXhr)
    _abortXhr(_stateXhr)
    _abortXhr(_actionXhr)
    _abortXhr(_talkXhr)
    _healthXhr = null
    _stateXhr = null
    _actionXhr = null
    _talkXhr = null
    _healthInFlight = false
    _stateInFlight = false
    _actionInFlight = false
    _talkInFlight = false
    if (sseProc.running) sseProc.running = false
    if (ownsDaemon && daemonProc.running) daemonProc.running = false
  }

  // Timers
  Timer {
    id: reconnectTimer
    interval: 2000
    repeat: false
    onTriggered: {
      if (!root.destroying) root.probeHealth()
    }
  }

  Timer {
    id: daemonReadyTimer
    interval: 600
    repeat: false
    onTriggered: {
      if (root.destroying) return
      root._readyChecks = root._readyChecks + 1
      if (root._readyChecks > 15) {
        root.daemonState = "error"
        root.lastError = svcStrings.t("service.err.daemonNotReady")
        root.scheduleReconnect()
      } else {
        root.probeHealth()
      }
    }
  }

  Timer {
    id: actionStatusTimer
    interval: 3500
    repeat: false
    onTriggered: root.actionStatus = ""
  }

  Timer {
    id: healthWatchdog
    interval: 5500
    repeat: false
    onTriggered: {
      if (!root._healthInFlight) return
      root._abortXhr(root._healthXhr)
      root._healthXhr = null
      root._healthInFlight = false
      root._handleHealthResult(false)
    }
  }

  Timer {
    id: stateWatchdog
    interval: 15500
    repeat: false
    onTriggered: {
      if (!root._stateInFlight) return
      root._abortXhr(root._stateXhr)
      root._stateXhr = null
      root._stateInFlight = false
    }
  }

  Timer {
    id: actionWatchdog
    interval: 16000
    repeat: false
    onTriggered: {
      if (!root._actionInFlight) return
      root._abortXhr(root._actionXhr)
      root._actionXhr = null
      root._actionInFlight = false
      root.busy = false
      if (!root.destroying) {
        root.lastError = svcStrings.t("service.err.timeout")
        root.setStatus(root.lastError)
        root.pumpActionQueue()
      }
    }
  }

  Timer {
    id: talkWatchdog
    interval: 90000
    repeat: false
    onTriggered: {
      if (!root._talkInFlight) return
      var xhr = root._talkXhr
      root._finishTalk()
      root._abortXhr(xhr)
      root.talkProblem = "timeout"
    }
  }

  // Processes (daemon supervision + SSE stream only)
  Process {
    id: daemonProc
    running: false
    command: []
    // Only the last thing it reported is kept, however long it runs
    stderr: SplitParser {
      onRead: function(line) { if (root._daemonError === "" || line.indexOf("[Daemon]") === 0) root._daemonError = Model.plainText(line, 140) }
    }
    onExited: function(exitCode) {
      if (root.destroying) return
      root.ownsDaemon = false
      root._apiKey = ""
      root._readyChecks = 0
      daemonReadyTimer.stop() // reconnectTimer decides when to try again
      if (root.daemonState !== "connected") {
        root.daemonState = "error"
        if (exitCode === 3) root.lastError = svcStrings.t("service.err.portTaken").arg(root.daemonPort)
        else root.lastError = root._daemonError !== "" ? root._daemonError : svcStrings.t("service.err.daemonExited").arg(exitCode)
      } else {
        root.daemonState = "offline"
      }
      root.scheduleReconnect()
    }
  }

  FileView {
    id: apiKeyView
    property bool failed: false
    path: root.apiKeyPath
    blockLoading: true
    printErrors: false
    onLoadFailed: failed = true
  }

  Process {
    id: sseProc
    running: false
    command: []
    stdout: SplitParser {
      splitMarker: "\n\n"
      onRead: function(block) { root.handleSseBlock(block) }
    }
    onExited: {
      if (root.destroying) return
      root._apiKey = ""
      if (root.daemonState === "connected") root.daemonState = "offline"
      root.scheduleReconnect()
    }
  }

  // Lazy desktop overlay (only constructed when toggled on and companion exists)
  Loader {
    id: overlayLoader
    active: root.overlayVisible && root.hasCompanion
    sourceComponent: Component {
      DesktopOverlay {
        service: root
        shell: root.shell
      }
    }
  }

  // IPC surface for Hyprland keybindings and omarchy-shell / qs ipc
  ShellIpc {
    target: "io.github.evol-luci.shellbits"

    function togglePanel(): void { root.togglePanel() }
    function openPanel(): void { root.openPanel() }
    function openTab(tabIndex: int): void { root.openPanelToTab(tabIndex, false) }
    function closePanel(): void { root.closePanel() }
    function toggleOverlay(): string { root.toggleOverlay(); return "ok" }
    function cycleCorner(): string { root.cycleOverlayCorner(); return "ok" }
    function cycleLayer(): string { root.cycleOverlayLayer(); return "ok" }
    function feed(): string { root.feed(); return "ok" }
    function pet(): string { root.pet(); return "ok" }
    function clean(): string { root.clean(); return "ok" }
    function meds(): string { root.meds(); return "ok" }
    function cycle(): string { root.cycle(); return "ok" }
    function toggleMode(): string { root.toggleMode(); return "ok" }
    function talk(message: string): string { root.talk(message); return "ok" }
    function launchArcade(gameId: string): string { root.launchArcade(gameId); return "ok" }
    function refresh(): string { root.refresh(); return "ok" }
  }
}
