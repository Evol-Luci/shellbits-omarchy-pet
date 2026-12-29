import QtQuick
import QtQuick.Controls
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

FocusScope {
  id: root

  property var service: null
  property var strings: null
  property bool panelOpen: true
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color warning: Commons.Color.warning
  property color urgent: Commons.Color.urgent
  property var semPalette: null
  readonly property var sem: semPalette || Model.semanticPalette(Commons.Color.popups.background, {
    background: Commons.Color.popups.background,
    foreground: root.foreground,
    muted: Commons.Color.muted,
    accent: root.accent,
    warning: root.warning,
    urgent: root.urgent
  })
  property color dim: sem.dim

  // Active mode: "" (inactive) | "sync" | "boot_mini" | "boot_full" | "intro"
  property string mode: ""
  property string hatchEggType: "mystery"
  property bool isFirstHatch: false
  property bool waitingForHatchApi: false

  readonly property bool active: mode !== ""
  readonly property bool textInputActive: active
  readonly property color goodGreen: sem.green
  readonly property color goldColor: sem.gold

  // The intro asks for the Administrator's name on a first hatch (or while the
  // player is still the default ADMIN); later hatches only offer a rename.
  readonly property bool askingAdminName: {
    var existingPlayer = service && service.playerName ? String(service.playerName).trim() : ""
    return isFirstHatch || existingPlayer === "" || existingPlayer.toUpperCase() === "ADMIN"
  }
  readonly property bool canConfirmIntro: !askingAdminName || nameField.text.trim() !== ""

  signal hatchTriggered(string eggType)
  signal sequenceFinished()
  signal closeRequested()

  // Internal stage tracking
  property int syncStep: 0
  property string bootStage: "bios" // bios | awaiting_input | progress | cracking | done
  property int bootIndex: 0
  property int progress: 0
  property int crackFrame: 0
  property bool blink: true

  property string introStage: "name" // name | scan | done
  property int scanStep: 0
  property string enteredAdminName: ""
  property int spriteAnimFrame: 0

  readonly property var logoMainframe: [
    "  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▒▒",
    "  ▓                                                                   ▓▒▒",
    "  ▓       ██████╗  █████╗  ██████╗██╗  ██╗ ██████╗ ███╗   ██╗         ▓▒▒",
    "  ▓      ██╔════╝ ██╔══██╗██╔════╝██║  ██║██╔═══██╗████╗  ██║         ▓▒▒",
    "  ▓      ██║  ███╗███████║██║     ███████║██║   ██║██╔██╗ ██║         ▓▒▒",
    "  ▓      ██║   ██║██╔══██║██║     ██╔══██║██║   ██║██║╚██╗██║         ▓▒▒",
    "  ▓      ╚██████╔╝██║  ██║╚██████╗██║  ██║╚██████╔╝██║ ╚████║         ▓▒▒",
    "  ▓       ╚═════╝ ╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝         ▓▒▒",
    "  ▓                                                                   ▓▒▒",
    "  ▓ ██████╗ ██╗   ██╗███╗   ██╗ █████╗ ███╗   ███╗██╗ ██████╗███████╗ ▓▒▒",
    "  ▓ ██╔══██╗╚██╗ ██╔╝████╗  ██║██╔══██╗████╗ ████║██║██╔════╝██╔════╝ ▓▒▒",
    "  ▓ ██║  ██║ ╚████╔╝ ██╔██╗ ██║███████║██╔████╔██║██║██║     ███████╗ ▓▒▒",
    "  ▓ ██║  ██║  ╚██╔╝  ██║╚██╗██║██╔══██║██║╚██╔╝██║██║██║     ╚════██║ ▓▒▒",
    "  ▓ ██████╔╝   ██║   ██║ ╚████║██║  ██║██║ ╚═╝ ██║██║╚██████╗███████║ ▓▒▒",
    "  ▓ ╚═════╝    ╚═╝   ╚═╝  ╚═══╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝ ╚═════╝╚══════╝ ▓▒▒",
    "  ▓                                                                   ▓▒▒",
    "  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▒▒",
    "   ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒"
  ]

  readonly property var syncLines: [
    root.tr("seq.syncLine1"),
    root.tr("seq.syncLine2"),
    root.tr("seq.syncLine3"),
    root.tr("seq.syncLine4"),
    root.tr("seq.syncLine5")
  ]

  readonly property var bootLines: [
    root.tr("seq.bootLine1"),
    "─────────────────────────────────────",
    root.tr("seq.bootLine2"),
    root.tr("seq.bootLine3"),
    root.tr("seq.bootLine4"),
    root.tr("seq.bootLine5"),
    root.tr("seq.bootLine6")
  ]

  readonly property var eggFrames: [
    "    .--.    \n   /    \\   \n  |      |  \n   \\    /   \n    `--´    ",
    "    .--.    \n   /    \\   \n  |      |  \n   \\    /   \n    `--´~   ",
    "    .--.    \n   /    \\   \n  |      |  \n   \\    /   \n   ~`--´    ",
    "   .--.     \n  / !  \\    \n |  !   |   \n  \\    /    \n   ~`--´    ",
    "  .--.      \n / !! \\     \n|  !!  |    \n \\    /     \n  ~`--´     ",
    " .--.       \n/ !!! \\     \n| !!!  |    \n\\    /      \n ~`--´      ",
    ".--.        \n/!!!\\       \n|!!! |      \n\\   /       \n ~`-´       ",
    "  .--.      \n /    \\     \n|      |    \n \\    /     \n  `--´      "
  ]

  readonly property var scanLines: [
    root.tr("seq.scanLine1"),
    root.tr("seq.scanLine2").arg(enteredAdminName !== "" ? enteredAdminName.toUpperCase() : (service && service.playerName ? String(service.playerName).toUpperCase() : "ADMIN")),
    root.tr("seq.scanLine3").arg("linux"),
    root.tr("seq.scanLine4"),
    root.tr("seq.scanLine5"),
    root.tr("seq.scanLine6")
  ]

  readonly property string hatchedSpecies: service && service.companionSpecies ? service.companionSpecies : "shellbit"
  readonly property string hatchedName: service && service.companionName ? service.companionName : "Buddy"
  readonly property string hatchedRarity: service && service.companionRarity ? service.companionRarity : "common"
  readonly property string hatchedDiamondTier: service && service.companionDiamondTier ? service.companionDiamondTier : ""
  readonly property bool hatchedShiny: !!service && service.companionShiny === true
  readonly property string hatchedPersonality: service && service.companionPersonality ? service.companionPersonality : ""
  readonly property string hatchedReaction: service && service.reactionText ? service.reactionText : ""

  readonly property color hatchedColor: {
    var pal = { foreground: root.foreground, accent: root.accent, warning: root.warning, urgent: root.urgent }
    if (typeof Model.personalityColor === "function" && hatchedPersonality !== "") {
      return Model.personalityColor(hatchedPersonality, pal)
    }
    return Model.rarityColor(hatchedRarity, hatchedDiamondTier, pal)
  }

  readonly property string hatchedSpriteText: {
    if (!service || !Array.isArray(service.spriteFrames) || service.spriteFrames.length === 0) return ""
    var idx = spriteAnimFrame % service.spriteFrames.length
    return Model.formatSprite(service.spriteFrames[idx])
  }

  function tr(key) {
    return strings ? strings.t(key) : key
  }

  function stopAllTimers() {
    syncTimer.stop()
    bootTimer.stop()
    progressTimer.stop()
    crackTimer.stop()
    scanTimer.stop()
  }

  function startSync() {
    stopAllTimers()
    mode = "sync"
    isFirstHatch = true
    hatchEggType = "mystery"
    waitingForHatchApi = false
    syncStep = 0
    syncTimer.restart()
    Qt.callLater(function() { keyCatcher.forceActiveFocus() })
  }

  function startMiniBoot() {
    stopAllTimers()
    if (Style.reduceMotion) {
      // Reduced motion: skip the cosmetic BIOS replay entirely.
      root.finishSequence()
      return
    }
    mode = "boot_mini"
    bootStage = "bios"
    bootIndex = 0
    progress = 0
    crackFrame = 0
    waitingForHatchApi = false
    bootTimer.interval = 115
    bootTimer.restart()
    Qt.callLater(function() { keyCatcher.forceActiveFocus() })
  }

  function startHatchSequence(eggType, firstHatch) {
    stopAllTimers()
    mode = "boot_full"
    hatchEggType = Model.sanitizeId(eggType || "mystery", 32) || "mystery"
    isFirstHatch = firstHatch === true
    bootStage = "bios"
    bootIndex = 0
    progress = 0
    crackFrame = 0
    waitingForHatchApi = false
    bootTimer.interval = 320
    bootTimer.restart()
    Qt.callLater(function() { keyCatcher.forceActiveFocus() })
  }

  function beginIntroduction() {
    stopAllTimers()
    waitingForHatchApi = false
    mode = "intro"
    scanStep = 0
    spriteAnimFrame = 0
    var existingPlayer = service && service.playerName ? String(service.playerName).trim() : ""
    var needsAdminName = askingAdminName
    enteredAdminName = needsAdminName ? "" : existingPlayer
    introStage = "name"
    nameField.text = needsAdminName ? "" : hatchedName
    petField.text = hatchedName
    Qt.callLater(function() { nameField.forceActiveFocus() })
  }

  function submitIntroName() {
    if (introStage !== "name") return
    var typed = Model.plainText(nameField.text, 32).trim()
    var existingPlayer = service && service.playerName ? String(service.playerName).trim() : ""

    if (askingAdminName) {
      if (typed === "") return
      enteredAdminName = typed
      var petName = Model.plainText(petField.text, 32).trim()
      if (petName !== "" && petName !== hatchedName && service) service.renameCompanion(petName)
      if (service) service.introduce(typed)
    } else {
      enteredAdminName = existingPlayer
      if (typed !== "" && typed !== hatchedName && service) {
        service.renameCompanion(typed)
      }
      if (service) service.introduce("")
    }

    introStage = "scan"
    scanStep = 0
    scanTimer.restart()
    Qt.callLater(function() { keyCatcher.forceActiveFocus() })
  }

  function proceedFromAwaitingInput() {
    if (mode !== "boot_full" || bootStage !== "awaiting_input") return
    bootStage = "progress"
    progress = 0
    progressTimer.interval = 85
    progressTimer.restart()
  }

  function finishSequence() {
    stopAllTimers()
    mode = ""
    waitingForHatchApi = false
    root.sequenceFinished()
  }

  // Drop an unfinished sequence without side effects. Nothing has been sent
  // to the daemon yet, so the panel's next open replays it from the start
  // (a paid egg stays in pendingHatchType; an empty roster replays sync).
  function cancelSequence() {
    stopAllTimers()
    mode = ""
    waitingForHatchApi = false
  }

  // Esc never traps the user: it always closes the panel. What happens to the
  // sequence depends on how far it got.
  function handleEscape() {
    if (mode === "boot_mini") {
      finishSequence()
    } else if (mode === "sync") {
      cancelSequence()
    } else if (mode === "boot_full") {
      // Mid-API (hatch request in flight): keep state so the hatch result
      // still advances into the intro, even with the panel closed.
      if (!waitingForHatchApi) cancelSequence()
    } else if (mode === "intro") {
      // The companion exists already. Keep the name form for the next open;
      // past it, the intro has been sent, so just finish.
      if (introStage !== "name") finishSequence()
    }
    root.closeRequested()
  }

  // Called when the panel reopens while a sequence is still active.
  function restoreFocus() {
    if (mode === "intro" && introStage === "name") nameField.forceActiveFocus()
    else keyCatcher.forceActiveFocus()
  }

  Timer {
    id: blinkTimer
    interval: 480
    repeat: true
    running: root.active && root.panelOpen && !Style.reduceMotion
    onTriggered: root.blink = !root.blink
    onRunningChanged: if (!running) root.blink = true
  }

  // Safety net: if the hatch request never comes back (daemon error), drop
  // the frozen "finalizing" screen so the next open can replay the hatch.
  Timer {
    id: hatchWatchdog
    interval: 20000
    repeat: false
    running: root.waitingForHatchApi && root.mode === "boot_full"
    onTriggered: if (root.waitingForHatchApi && root.mode === "boot_full") root.cancelSequence()
  }

  Timer {
    id: spriteTimer
    interval: 620
    repeat: true
    running: root.mode === "intro" && root.panelOpen && !Style.reduceMotion
    onTriggered: root.spriteAnimFrame = (root.spriteAnimFrame + 1) % 3
  }

  Timer {
    id: syncTimer
    interval: 520
    repeat: true
    onTriggered: {
      if (root.syncStep < root.syncLines.length) {
        root.syncStep += 1
      } else {
        stop()
      }
    }
  }

  Timer {
    id: bootTimer
    interval: 320
    repeat: true
    onTriggered: {
      if (root.bootIndex < root.bootLines.length) {
        root.bootIndex += 1
      } else {
        stop()
        if (root.mode === "boot_mini") {
          root.bootStage = "progress"
          root.progress = 0
          progressTimer.interval = 80
          progressTimer.restart()
        } else {
          root.bootStage = "awaiting_input"
        }
      }
    }
  }

  Timer {
    id: progressTimer
    interval: 85
    repeat: true
    onTriggered: {
      var step = root.mode === "boot_mini" ? 20 : 5
      root.progress = Math.min(100, root.progress + step)
      if (root.progress >= 100) {
        stop()
        if (root.mode === "boot_mini") {
          root.finishSequence()
        } else {
          root.bootStage = "cracking"
          root.crackFrame = 0
          crackTimer.restart()
        }
      }
    }
  }

  Timer {
    id: crackTimer
    interval: 280
    repeat: true
    onTriggered: {
      if (root.crackFrame + 1 < root.eggFrames.length) {
        root.crackFrame += 1
      } else {
        stop()
        root.bootStage = "done"
        root.waitingForHatchApi = true
        root.hatchTriggered(root.hatchEggType)
      }
    }
  }

  Timer {
    id: scanTimer
    interval: 340
    repeat: true
    onTriggered: {
      if (root.scanStep < root.scanLines.length) {
        root.scanStep += 1
      } else {
        stop()
        root.introStage = "done"
      }
    }
  }

  // Catch keyboard input across all non-TextField stages
  Item {
    id: keyCatcher
    anchors.fill: parent
    focus: true

    Keys.onPressed: function(event) {
      if (!root.active) return

      if (event.key === Qt.Key_Escape) {
        root.handleEscape()
        event.accepted = true
        return
      }

      if (root.mode === "boot_mini") {
        // Any key skips mini boot immediately
        root.finishSequence()
        event.accepted = true
        return
      }

      if (root.mode === "sync") {
        if (root.syncStep >= root.syncLines.length) {
          if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter || event.key === Qt.Key_H || event.key === Qt.Key_Space) {
            root.startHatchSequence("mystery", true)
            event.accepted = true
            return
          }
        }
        event.accepted = true
        return
      }

      if (root.mode === "boot_full") {
        if (root.bootStage === "awaiting_input") {
          root.proceedFromAwaitingInput()
        }
        event.accepted = true
        return
      }

      if (root.mode === "intro" && root.introStage === "done") {
        root.finishSequence()
        event.accepted = true
        return
      }
    }
  }

  Rectangle {
    anchors.fill: parent
    radius: 0
    color: Util.alpha(Commons.Color.popups.background, 0.94)
    border.width: 1
    border.color: root.mode === "intro" ? root.hatchedColor : root.accent

    // ── STAGE 1: SYNCHRONIZATION SCREEN (FIRST LAUNCH) ─────────────
    Column {
      visible: root.mode === "sync"
      anchors.centerIn: parent
      width: parent.width - Style.space(48)
      spacing: Style.space(12)

      PlainText {
        anchors.horizontalCenter: parent.horizontalCenter
        text: root.tr("seq.syncTitle")
        color: root.accent
        font.pixelSize: Style.font.subtitle
        font.bold: true
      }

      Rectangle {
        anchors.horizontalCenter: parent.horizontalCenter
        width: Math.min(parent.width, Style.space(520))
        implicitHeight: syncLogCol.implicitHeight + Style.space(20)
        radius: 0
        color: Util.alpha(root.accent, 0.05)
        border.width: 1
        border.color: Util.alpha(root.accent, 0.45)

        Column {
          id: syncLogCol
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(12)
          spacing: Style.space(5)

          Repeater {
            model: root.syncStep

            PlainText {
              required property int index
              width: parent.width
              text: root.syncLines[index] || ""
              color: index === root.syncLines.length - 1 ? root.goodGreen : root.dim
              font.pixelSize: Style.font.bodySmall
              font.bold: index === root.syncLines.length - 1
            }
          }

          PlainText {
            visible: root.syncStep < root.syncLines.length
            text: root.blink ? "█" : " "
            color: root.accent
            font.pixelSize: Style.font.bodySmall
          }
        }
      }

      Column {
        visible: root.syncStep >= root.syncLines.length
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: Style.space(10)

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.syncReady")
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
        }

        Button {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.syncHatchBtn")
          foreground: root.accent
          accent: root.accent
          selected: true
          bordered: true
          fontSize: Style.font.bodySmall
          horizontalPadding: Style.space(18)
          verticalPadding: Style.space(7)
          onClicked: root.startHatchSequence("mystery", true)
        }
      }
    }

    // ── STAGE 2: BOOT SEQUENCE (MINI & FULL + EGG CRACKING) ────────
    Column {
      visible: root.mode === "boot_mini" || root.mode === "boot_full"
      anchors.centerIn: parent
      width: parent.width - Style.space(24)
      spacing: Style.space(12)

      // Authentic GACHON DYNAMICS mainframe ASCII logo (left-aligned block centered as a whole)
      PlainText {
        anchors.horizontalCenter: parent.horizontalCenter
        LayoutMirroring.enabled: false
        horizontalAlignment: Text.AlignLeft
        text: root.logoMainframe.join("\n")
        color: root.accent
        font.pixelSize: Math.max(8, Style.font.caption - 2)
        lineHeight: 0.92
      }

      // BIOS Scroll + Awaiting Input
      Column {
        visible: root.bootStage === "bios" || root.bootStage === "awaiting_input"
        anchors.horizontalCenter: parent.horizontalCenter
        width: Math.min(parent.width, Style.space(520))
        spacing: Style.space(3)

        Repeater {
          model: root.bootIndex

          PlainText {
            required property int index
            width: parent.width
            text: root.bootLines[index] || ""
            color: index === root.bootLines.length - 1 ? root.accent : root.dim
            font.pixelSize: Style.font.caption
            font.bold: index === root.bootLines.length - 1
          }
        }

        Item {
          visible: root.bootStage === "awaiting_input"
          width: 1
          height: Style.space(6)
        }

        Button {
          visible: root.bootStage === "awaiting_input"
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.decryptPrompt") + (root.blink ? " █" : "  ")
          foreground: root.goldColor
          accent: root.goldColor
          selected: true
          bordered: true
          fontSize: Style.font.bodySmall
          horizontalPadding: Style.space(16)
          verticalPadding: Style.space(6)
          onClicked: root.proceedFromAwaitingInput()
        }
      }

      // Progress Bar Stage
      Column {
        visible: root.bootStage === "progress"
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: Style.space(6)

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.brandHeader")
          color: root.accent
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.acquisitionTitle")
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
        }

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          LayoutMirroring.enabled: false
          text: "[" + Model.blockBar(root.progress, 36) + "]"
          color: root.accent
          font.pixelSize: Style.font.bodySmall
        }

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: Commons.I18n.formatNumber(root.progress) + "%"
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }
      }

      // Egg Cracking Animation Stage (all 8 authentic wobble/crack frames)
      Column {
        visible: root.bootStage === "cracking" || root.bootStage === "done"
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: Style.space(8)

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.shellCompromised")
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          LayoutMirroring.enabled: false
          horizontalAlignment: Text.AlignLeft
          text: root.eggFrames[Math.min(root.crackFrame, root.eggFrames.length - 1)]
          color: root.goldColor
          font.pixelSize: Style.font.subtitle
          lineHeight: 1.0
        }

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.waitingForHatchApi ? root.tr("seq.finalizingUnit") : root.tr("seq.emerging")
          color: root.accent
          font.pixelSize: Style.font.caption
          font.italic: true
        }
      }

      PlainText {
        visible: root.mode === "boot_mini"
        anchors.horizontalCenter: parent.horizontalCenter
        text: root.tr("seq.skipHint")
        color: root.dim
        font.pixelSize: Style.font.caption
      }
    }

    // ── STAGE 3: INTRODUCTION & SYSTEM SCAN VIEW ───────────────────
    Column {
      visible: root.mode === "intro"
      anchors.centerIn: parent
      width: parent.width - Style.space(48)
      spacing: Style.space(10)

      // Hatched companion ASCII sprite & rarity header
      PlainText {
        anchors.horizontalCenter: parent.horizontalCenter
        text: root.introStage === "scan"
          ? root.tr("seq.scanTitle")
          : (root.introStage === "done" ? root.tr("seq.initializedTitle") : root.tr("seq.hatchedTitle"))
        color: root.hatchedColor
        font.pixelSize: Style.font.subtitle
        font.bold: true
      }

      PlainText {
        visible: root.hatchedSpriteText !== "" && root.introStage !== "scan"
        anchors.horizontalCenter: parent.horizontalCenter
        LayoutMirroring.enabled: false
        horizontalAlignment: Text.AlignLeft
        text: root.hatchedSpriteText
        color: root.hatchedColor
        font.pixelSize: Style.font.body
        lineHeight: 0.96
      }

      PlainText {
        visible: root.introStage !== "scan"
        anchors.horizontalCenter: parent.horizontalCenter
        text: (root.hatchedShiny ? root.tr("seq.shinyPrefix") : "") + root.hatchedRarity.toUpperCase() + " " + root.hatchedSpecies.toUpperCase()
        color: root.goldColor
        font.pixelSize: Style.font.caption
        font.bold: true
      }

      PlainText {
        visible: root.introStage !== "scan" && root.hatchedPersonality !== ""
        anchors.horizontalCenter: parent.horizontalCenter
        width: Math.min(parent.width, Style.space(520))
        horizontalAlignment: Text.AlignHCenter
        text: root.hatchedPersonality
        color: root.dim
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }

      // Intro sub-stage A: Name input (Admin name on first launch, optional Companion name on subsequent hatches)
      Column {
        visible: root.introStage === "name"
        anchors.horizontalCenter: parent.horizontalCenter
        width: Math.min(parent.width, Style.space(460))
        spacing: Style.space(8)

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.askingAdminName
            ? root.tr("seq.introPromptAdmin").arg(root.hatchedSpecies)
            : root.tr("seq.introPromptUnit").arg(root.hatchedSpecies)
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
        }

        // A first hatch names the pet as well as the player
        Row {
          visible: root.askingAdminName
          width: parent.width
          spacing: Style.space(8)

          PlainText {
            id: petFieldLabel
            anchors.verticalCenter: parent.verticalCenter
            text: root.tr("seq.petNameLabel")
            color: root.dim
            font.pixelSize: Style.font.caption
          }

          TextField {
            id: petField
            width: parent.width - petFieldLabel.implicitWidth - Style.space(8)
            foreground: root.foreground
            accent: root.goldColor
            placeholderText: root.tr("seq.unitNamePlaceholder")
            maximumLength: 32
            font.pixelSize: Style.font.bodySmall
            KeyNavigation.tab: nameField
            Keys.onReturnPressed: nameField.forceActiveFocus()
            Keys.onEnterPressed: nameField.forceActiveFocus()
            Keys.onEscapePressed: function(event) {
              root.handleEscape()
              event.accepted = true
            }
          }
        }

        Row {
          width: parent.width
          spacing: Style.space(8)

          TextField {
            id: nameField
            KeyNavigation.tab: petField
            anchors.verticalCenter: parent.verticalCenter
            width: parent.width - introConfirmBtn.implicitWidth - Style.space(8)
            foreground: root.foreground
            accent: root.goldColor
            placeholderText: root.askingAdminName ? root.tr("seq.adminNamePlaceholder") : root.tr("seq.unitNamePlaceholder")
            maximumLength: 32
            font.pixelSize: Style.font.bodySmall
            Keys.onReturnPressed: root.submitIntroName()
            Keys.onEnterPressed: root.submitIntroName()
            Keys.onEscapePressed: function(event) {
              root.handleEscape()
              event.accepted = true
            }
          }

          Button {
            id: introConfirmBtn
            anchors.verticalCenter: nameField.verticalCenter
            text: root.tr("seq.confirmBtn")
            foreground: root.goldColor
            accent: root.goldColor
            selected: root.canConfirmIntro
            bordered: true
            fontSize: Style.font.caption
            horizontalPadding: Style.space(12)
            verticalPadding: Style.space(6)
            enabled: root.canConfirmIntro
            opacity: enabled ? 1.0 : 0.45
            onClicked: root.submitIntroName()
          }
        }
      }

      // Intro sub-stage B: System Scan
      Rectangle {
        visible: root.introStage === "scan"
        anchors.horizontalCenter: parent.horizontalCenter
        width: Math.min(parent.width, Style.space(480))
        implicitHeight: scanCol.implicitHeight + Style.space(20)
        radius: 0
        color: Util.alpha(root.hatchedColor, 0.05)
        border.width: 1
        border.color: Util.alpha(root.hatchedColor, 0.55)

        Column {
          id: scanCol
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(12)
          spacing: Style.space(4)

          Repeater {
            model: root.scanStep

            PlainText {
              required property int index
              width: parent.width
              text: root.scanLines[index] || ""
              color: index === root.scanStep - 1 ? root.hatchedColor : root.dim
              font.pixelSize: Style.font.bodySmall
              font.bold: index === root.scanStep - 1
            }
          }
        }
      }

      // Intro sub-stage C: Ready + AI greeting
      Column {
        visible: root.introStage === "done"
        anchors.horizontalCenter: parent.horizontalCenter
        width: Math.min(parent.width, Style.space(520))
        spacing: Style.space(8)

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.welcomeAdmin").arg(root.enteredAdminName || (root.service ? root.service.playerName : "ADMIN"))
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        PlainText {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.unitOnline").arg(root.hatchedName).arg(root.hatchedSpecies)
          color: root.dim
          font.pixelSize: Style.font.caption
        }

        Rectangle {
          visible: root.hatchedReaction !== ""
          width: parent.width
          implicitHeight: introGreetTxt.implicitHeight + Style.space(12)
          radius: 0
          color: Util.alpha(root.hatchedColor, 0.08)
          border.width: 1
          border.color: Util.alpha(root.hatchedColor, 0.5)

          PlainText {
            id: introGreetTxt
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.margins: Style.space(8)
            text: "\"" + root.hatchedReaction + "\""
            color: root.foreground
            font.pixelSize: Style.font.caption
            font.italic: true
            wrapMode: Text.WordWrap
          }
        }

        Button {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("seq.beginBtn")
          foreground: root.goldColor
          accent: root.goldColor
          selected: true
          bordered: true
          fontSize: Style.font.bodySmall
          horizontalPadding: Style.space(18)
          verticalPadding: Style.space(7)
          onClicked: root.finishSequence()
        }
      }
    }

    PlainText {
      anchors.right: parent.right
      anchors.bottom: parent.bottom
      anchors.margins: Style.space(8)
      visible: root.active
      text: root.tr("seq.escHint")
      color: root.dim
      font.pixelSize: Style.font.caption
    }

    // Click anywhere during mini boot / awaiting input / done to advance cleanly
    MouseArea {
      anchors.fill: parent
      z: -1
      onClicked: {
        if (root.mode === "boot_mini") root.finishSequence()
        else if (root.mode === "boot_full" && root.bootStage === "awaiting_input") root.proceedFromAwaitingInput()
        else if (root.mode === "intro" && root.introStage === "done") root.finishSequence()
      }
    }
  }
}
