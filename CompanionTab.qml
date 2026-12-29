import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Column {
  id: root

  property var service: null
  property var strings: null
  property bool panelOpen: false

  property string daemonState: "starting"
  property string lastError: ""
  property string actionStatus: ""
  property bool hasCompanion: false
  property int companionIndex: 0
  property string companionName: ""
  property string companionSpecies: ""
  property string companionRarity: "common"
  property string companionDiamondTier: ""
  property bool companionShiny: false
  property string companionPersonality: ""
  property string companionSpecialty: ""
  property int hunger: 0
  property int happiness: 100
  property int health: 100
  property int poopCount: 0
  property bool isSick: false
  property bool isDeepSleep: false
  property int bondLevel: 1
  property int bondXp: 0
  property int bondXpMax: 100
  property int bondXpPercent: 0
  property string bondTitle: ""
  property int ageDays: 0
  property int ageHours: 0
  property int recoveries: 0
  property string rarityStars: "★"
  property var nextMilestones: []
  property bool favorite: false
  property bool needsAttention: false
  property var attentionReasons: []
  property var careAlerts: []
  property var awaySummary: null
  property real selfCareMs: 0
  property real caretakerMs: 0
  property var companionStats: ({})
  property var spriteFrames: []
  property var joyFrames: []
  property string mood: "okay"
  property string reactionText: ""
  property bool hasAnomaly: false
  property var anomaly: null
  property int globalPoints: 0
  property int lifetimePoints: 0
  property int loginStreak: 0
  property bool tamagotchiMode: true
  property bool overlayVisible: false
  property bool notificationsEnabled: true
  property string activeEventName: ""
  property string activeEventBadge: ""

  property var semPalette: null
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color warning: Commons.Color.warning
  property color urgent: Commons.Color.urgent
  readonly property var sem: semPalette || Model.semanticPalette(Commons.Color.popups.background, {
    background: Commons.Color.popups.background,
    foreground: root.foreground,
    muted: Commons.Color.muted,
    accent: root.accent,
    warning: root.warning,
    urgent: root.urgent
  })
  property color dim: sem.dim

  readonly property color goldColor: sem.gold
  readonly property color healthGreen: sem.green
  readonly property color happyViolet: sem.violet

  signal requestTalkTab()

  spacing: Style.space(6)

  property int animFrame: 0
  // Height of the tab viewport; panes stretch so the frame is never half-empty
  property real fillHeight: 0
  readonly property real availHeight: Math.max(0, fillHeight
    - (offlineBanner.visible ? offlineBanner.height + root.spacing : 0)
    - (awayStrip.visible ? awayStrip.height + root.spacing : 0)
    - (careStrip.visible ? careStrip.height + root.spacing : 0))
  property int tracePhase: 0

  readonly property var themePalette: ({
    background: Commons.Color.popups.background,
    foreground: root.foreground,
    muted: root.dim,
    accent: root.accent,
    warning: root.warning,
    urgent: root.urgent
  })

  readonly property color spriteColor: {
    if (typeof Model.personalityColor === "function" && root.companionPersonality !== "") {
      return Model.personalityColor(root.companionPersonality, root.themePalette)
    }
    return Model.rarityColor(root.companionRarity, root.companionDiamondTier, root.themePalette)
  }

  readonly property color rarityBadgeColor: Model.rarityColor(root.companionRarity, root.companionDiamondTier, root.themePalette)

  readonly property string currentSpriteText: {
    if (!Array.isArray(spriteFrames) || spriteFrames.length === 0) return ""
    var idx = animFrame % spriteFrames.length
    return Model.formatSprite(spriteFrames[idx])
  }

  readonly property string poopFloorText: {
    if (poopCount <= 0) return ""
    var shown = Math.min(poopCount, 5)
    var s = ""
    for (var i = 0; i < shown; i++) s += (i > 0 ? " " : "") + "💩"
    if (poopCount > 5) s += " +" + (poopCount - 5)
    return s
  }

  function tr(key) {
    return strings ? strings.t(key) : key
  }

  function trn(key, count) {
    return strings ? strings.tn(key, count) : key
  }

  function fmtHexIndex(idx) {
    if (typeof Model.hexIndex === "function") return Model.hexIndex(idx)
    var n = Math.max(0, Math.floor(Number(idx) || 0))
    var h = n.toString(16).toUpperCase()
    return "[0x" + (h.length < 2 ? "0" + h : h) + "]"
  }

  function fmtDotLeader(label, value, width) {
    if (typeof Model.dotLeader === "function") return Model.dotLeader(label, value, width)
    var l = String(label || "")
    var v = String(value === null || value === undefined ? "" : value)
    var dots = Math.max(2, width - l.length - v.length)
    return l + ".".repeat(dots) + v
  }

  function fmtBlockBar(pct, width) {
    if (typeof Model.blockBar === "function") return Model.blockBar(pct, width)
    var p = Model.clampPercent(pct)
    var w = Math.max(1, Math.floor(Number(width) || 20))
    var filled = Math.round((p / 100.0) * w)
    return "█".repeat(filled) + "░".repeat(Math.max(0, w - filled))
  }

  function fmtCompact(n) {
    if (typeof Model.formatCompactPoints === "function") return Model.formatCompactPoints(n)
    var num = Math.max(0, Math.round(Number(n) || 0))
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "m"
    if (num >= 1000) return Math.floor(num / 1000) + "k"
    return String(num)
  }

  function fmtUptime(days, hours) {
    if (typeof Model.formatUptime === "function") return Model.formatUptime(days, hours)
    return Math.max(0, Math.floor(Number(days) || 0)) + "d " + Math.max(0, Math.floor(Number(hours) || 0)) + "h"
  }

  function fmtSpecIcon(spec) {
    if (typeof Model.specialtyIcon === "function") return Model.specialtyIcon(spec)
    return ""
  }

  function traitVal(field) {
    return Commons.I18n.formatNumber(Model.clampPercent(root.companionStats ? root.companionStats[field] : 0))
  }

  readonly property string bondBarStr: fmtBlockBar(root.bondXpPercent, 20)

  Timer {
    id: animTimer
    interval: 650
    repeat: true
    running: root.panelOpen && root.hasCompanion && !Style.reduceMotion
    onTriggered: root.animFrame = (root.animFrame + 1) % 3
  }

  Timer {
    id: traceAnimTimer
    interval: 90
    repeat: true
    running: root.panelOpen && root.hasCompanion && !Style.reduceMotion
    onTriggered: root.tracePhase = (root.tracePhase + 1) % 1000
  }

  // Daemon error / offline banner
  Rectangle {
    id: offlineBanner
    visible: root.daemonState === "error" || root.daemonState === "offline"
    width: parent.width
    implicitHeight: offlineCol.implicitHeight + Style.space(14)
    radius: 0
    color: Util.alpha(root.urgent, 0.14)
    border.width: 1
    border.color: root.urgent

    Column {
      id: offlineCol
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.margins: Style.space(8)
      spacing: Style.space(5)

      PlainText {
        width: parent.width
        text: root.daemonState === "error" ? root.tr("daemon.errorTitle") : root.tr("daemon.offlineTitle")
        color: root.urgent
        font.pixelSize: Style.font.bodySmall
        font.bold: true
        wrapMode: Text.WordWrap
      }

      PlainText {
        visible: root.lastError !== ""
        width: parent.width
        text: root.lastError
        color: root.dim
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }

      Button {
        text: root.tr("daemon.reconnect")
        foreground: root.foreground
        accent: root.urgent
        bordered: true
        fontSize: Style.font.caption
        onClicked: if (root.service) root.service.refresh()
      }
    }
  }

  GuideCard {
    service: root.service
    strings: root.strings
    foreground: root.foreground
    accent: root.accent
    goodGreen: root.healthGreen
    dim: root.dim
    onTalkRequested: root.requestTalkTab()
  }

  // What happened while the computer was off, until acknowledged
  Rectangle {
    id: awayStrip
    visible: root.hasCompanion && !!root.awaySummary
    width: parent.width
    implicitHeight: awayCol.implicitHeight + Style.space(12)
    radius: 0
    color: Util.alpha(root.accent, 0.08)
    border.width: 1
    border.color: Util.alpha(root.accent, 0.7)

    Column {
      id: awayCol
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.margins: Style.space(8)
      spacing: Style.space(3)

      Row {
        width: parent.width
        spacing: Style.space(8)

        PlainText {
          anchors.verticalCenter: parent.verticalCenter
          width: parent.width - awayOk.implicitWidth - Style.space(8)
          text: root.awaySummary ? root.tr("away.title").arg(Model.formatDurationShort(root.awaySummary.awayMs)) : ""
          color: root.accent
          font.pixelSize: Style.font.bodySmall
          font.bold: true
          elide: Text.ElideRight
        }

        Button {
          id: awayOk
          text: root.tr("away.dismiss")
          foreground: root.foreground
          accent: root.accent
          bordered: true
          fontSize: Style.font.caption
          verticalPadding: Style.space(2)
          onClicked: if (root.service) root.service.dismissAwaySummary()
        }
      }

      Repeater {
        model: root.awaySummary ? root.awaySummary.lines : []
        delegate: PlainText {
          required property var modelData
          width: awayCol.width
          text: modelData.text
          color: modelData.tone === "urgent" ? root.urgent : (modelData.tone === "warning" ? root.warning : root.foreground)
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }
      }

      PlainText {
        visible: !!root.awaySummary && root.awaySummary.morePets > 0
        text: root.awaySummary ? root.trn("away.more", root.awaySummary.morePets).arg(root.awaySummary.morePets) : ""
        color: root.dim
        font.pixelSize: Style.font.caption
      }
    }
  }

  // Care strip: off-screen pets that need attention (click to switch) and
  // how long the on-screen pet is looked after on its own.
  Rectangle {
    id: careStrip
    readonly property bool anyUrgent: Array.isArray(root.careAlerts) && root.careAlerts.some(function(a) { return a && a.urgent === true })
    readonly property bool hasAlerts: Array.isArray(root.careAlerts) && root.careAlerts.length > 0
    readonly property bool hasCover: root.selfCareMs > 0 || root.caretakerMs > 0
    readonly property color tone: anyUrgent ? root.urgent : (hasAlerts ? root.warning : root.accent)
    visible: root.hasCompanion && root.tamagotchiMode && (hasAlerts || hasCover) && !awayStrip.visible
    width: parent.width
    implicitHeight: careCol.implicitHeight + Style.space(10)
    radius: 0
    color: Util.alpha(tone, 0.10)
    border.width: 1
    border.color: Util.alpha(tone, 0.7)

    Column {
      id: careCol
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.margins: Style.space(6)
      spacing: Style.space(4)

      PlainText {
        visible: careStrip.hasCover
        width: parent.width
        text: root.caretakerMs > 0
          ? root.tr("care.caretakerLeft").arg(Model.formatDurationShort(root.caretakerMs))
          : root.tr("care.selfCareLeft").arg(Model.formatDurationShort(root.selfCareMs))
        color: root.accent
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }

      Flow {
        visible: careStrip.hasAlerts
        width: parent.width
        spacing: Style.space(4)

        PlainText {
          text: root.tr("care.othersNeedYou")
          color: careStrip.tone
          font.pixelSize: Style.font.caption
          font.bold: true
        }

        Repeater {
          model: careStrip.hasAlerts ? root.careAlerts.slice(0, 6) : []
          delegate: Button {
            required property var modelData
            text: (modelData.urgent ? "🚨 " : "⚠ ") + Model.plainText(modelData.name, 24)
              + " · " + Model.attentionText(modelData.reasons)
            foreground: root.foreground
            accent: modelData.urgent ? root.urgent : root.warning
            bordered: true
            fontSize: Style.font.caption
            onClicked: if (root.service) root.service.selectCompanion(modelData.index)
          }
        }

        PlainText {
          visible: careStrip.hasAlerts && root.careAlerts.length > 6
          text: root.tr("care.more").arg(root.careAlerts.length - 6)
          color: root.dim
          font.pixelSize: Style.font.caption
        }
      }
    }
  }

  // First-launch Gachon Hatch Terminal when no companion exists yet
  Rectangle {
    visible: !root.hasCompanion
    width: parent.width
    implicitHeight: hatchCol.implicitHeight + Style.space(32)
    radius: 0
    color: Util.alpha(root.accent, 0.05)
    border.width: 1
    border.color: Util.alpha(root.accent, 0.6)

    Column {
      id: hatchCol
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.margins: Style.space(18)
      spacing: Style.space(10)

      PlainText {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        text: root.tr("hatch.banner")
        color: root.accent
        font.pixelSize: Style.font.bodySmall
        font.bold: true
      }

      PlainText {
        anchors.horizontalCenter: parent.horizontalCenter
        LayoutMirroring.enabled: false
        horizontalAlignment: Text.AlignLeft
        color: root.goldColor
        font.pixelSize: Style.font.body
        text: "    .-----.\n  .'  o o  '.\n /     ~     \\\n|   GACHON    |\n \\___________/"
      }

      PlainText {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        text: root.daemonState === "starting" ? root.tr("daemon.starting") : root.tr("hatch.subtitle")
        color: root.dim
        font.pixelSize: Style.font.bodySmall
        wrapMode: Text.WordWrap
      }

      Button {
        anchors.horizontalCenter: parent.horizontalCenter
        text: root.tr("hatch.cta")
        foreground: root.foreground
        accent: root.accent
        selected: true
        bordered: true
        enabled: !!root.service && root.daemonState === "connected"
        opacity: enabled ? 1.0 : 0.5
        onClicked: if (root.service) root.service.hatchEgg("mystery")
      }
    }
  }

  // ── 2-PANE SYSTEM DIAGNOSTICS STAGE ─────────────────────────────
  Row {
    id: diagRow
    visible: root.hasCompanion
    width: parent.width
    spacing: Style.space(12)

    // LEFT STAGE COLUMN (Sprite + Bond Bar + Next Milestones)
    Column {
      id: leftCol
      width: Style.space(236)
      spacing: Style.space(8)

      // Retro-framed ASCII sprite box (stretches to fill the left column)
      Rectangle {
        id: spriteStage
        width: parent.width
        height: Math.max(Style.space(184), root.availHeight - bondBlock.implicitHeight
          - milestonesBlock.implicitHeight - leftCol.spacing * 2)
        radius: 0
        color: Util.alpha(Commons.Color.popups.background, 0.65)
        border.width: 1
        border.color: root.isDeepSleep || root.isSick
          ? root.urgent
          : Util.alpha(root.accent, 0.55)

        Column {
          anchors.centerIn: parent
          width: parent.width - Style.space(12)
          spacing: Style.space(4)

          PlainText {
            visible: root.isDeepSleep
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            text: root.tr("companion.sleepZzz")
            color: root.dim
            font.pixelSize: Style.font.bodySmall
            font.bold: true
          }

          PetSprite {
            anchors.horizontalCenter: parent.horizontalCenter
            service: root.service
            frames: root.spriteFrames
            joyFrames: root.joyFrames
            animFrame: root.animFrame
            mood: root.mood
            baseColor: root.spriteColor
            sem: root.sem
            pixelSize: Model.spriteFitPx(root.currentSpriteText,
              spriteStage.width - Style.space(24), spriteStage.height - Style.space(56),
              Style.font.subtitle, Style.font.subtitle * 2)
            lineHeight: 1.08
          }

          PlainText {
            visible: root.poopCount > 0
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            text: root.poopFloorText
            color: root.warning
            font.pixelSize: Style.font.bodySmall
          }
        }
      }

      // Segmented 20-block Bond XP bar + LVL readout
      Column {
        id: bondBlock
        width: parent.width
        spacing: Style.space(3)

        Row {
          anchors.horizontalCenter: parent.horizontalCenter
          spacing: 0

          PlainText {
            text: root.bondBarStr.replace(/░/g, "")
            color: root.accent
            font.pixelSize: Style.font.bodySmall
          }

          PlainText {
            text: root.bondBarStr.replace(/█/g, "")
            color: Util.alpha(root.foreground, 0.22)
            font.pixelSize: Style.font.bodySmall
          }
        }

        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          color: root.dim
          font.pixelSize: Style.font.caption
          font.bold: true
          text: root.tr("companion.bondReadout")
            .arg(Commons.I18n.formatNumber(root.bondLevel))
            .arg(Commons.I18n.formatNumber(root.bondXpPercent))
        }
      }

      // NEXT MILESTONES section (or Deep Sleep Emergency directive)
      Column {
        id: milestonesBlock
        width: parent.width
        spacing: Style.space(4)

        Column {
          width: parent.width
          spacing: Style.space(2)

          PlainText {
            id: milestonesHeaderLbl
            text: root.tr("companion.milestonesTitle")
            color: root.isDeepSleep ? root.urgent : root.accent
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          Rectangle {
            width: milestonesHeaderLbl.implicitWidth
            height: 1
            color: root.isDeepSleep ? root.urgent : root.accent
          }
        }

        // Deep sleep emergency override
        PlainText {
          visible: root.isDeepSleep
          width: parent.width
          text: root.tr("companion.deepSleepHint")
          color: root.urgent
          font.pixelSize: Style.font.caption
          font.bold: true
          wrapMode: Text.WordWrap
        }

        // Regular milestones list (up to 4)
        PlainText {
          visible: !root.isDeepSleep && (!Array.isArray(root.nextMilestones) || root.nextMilestones.length === 0)
          width: parent.width
          text: root.tr("companion.milestonesEmpty")
          color: root.dim
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }

        Repeater {
          model: !root.isDeepSleep && Array.isArray(root.nextMilestones)
            ? root.nextMilestones.slice(0, 4)
            : []

          PlainText {
            required property var modelData
            width: leftCol.width
            text: "• " + Model.plainText(modelData, 88)
            color: root.foreground
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
            maximumLineCount: 2
            elide: Text.ElideRight
          }
        }
      }
    }

    // RIGHT TELEMETRY COLUMN
    Column {
      id: rightCol
      width: diagRow.width - leftCol.width - diagRow.spacing
      spacing: Style.space(5)

      // Main Telemetry Box (matching INFO.png right card)
      Rectangle {
        width: parent.width
        implicitHeight: teleCol.implicitHeight + Style.space(12)
        radius: 0
        color: Util.alpha(Commons.Color.popups.background, 0.5)
        border.width: 1
        border.color: root.isDeepSleep || root.isSick
          ? root.urgent
          : Util.alpha(root.foreground, 0.25)

        Column {
          id: teleCol
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.top: parent.top
          anchors.margins: Style.space(6)
          spacing: Style.space(5)

          // Top bar: [0xNN] BANK: 💰 pts | life: Xk ★
          Row {
            width: parent.width
            spacing: Style.space(6)

            PlainText {
              anchors.verticalCenter: parent.verticalCenter
              width: parent.width - lifeText.implicitWidth - favBtn.implicitWidth - Style.space(12)
              text: root.isDeepSleep
                ? root.tr("companion.emergencySleep")
                : root.tr("companion.bankLine")
                    .arg(root.fmtHexIndex(root.companionIndex))
                    .arg(Commons.I18n.formatNumber(root.globalPoints))
              color: root.isDeepSleep ? root.urgent : root.goldColor
              font.pixelSize: Style.font.bodySmall
              font.bold: true
              elide: Text.ElideRight
            }

            PlainText {
              id: lifeText
              anchors.verticalCenter: parent.verticalCenter
              text: root.tr("companion.lifetime").arg(root.fmtCompact(root.lifetimePoints))
              color: root.dim
              font.pixelSize: Style.font.caption
            }

            Button {
              id: favBtn
              text: root.favorite ? "★" : "☆"
              tooltipText: root.tr("companion.toggleFavorite")
              foreground: root.favorite ? root.goldColor : root.dim
              horizontalPadding: Style.space(6)
              verticalPadding: Style.space(2)
              fontSize: Style.font.caption
              onClicked: if (root.service) root.service.toggleFavorite()
            }
          }

          // Event / Streak strip
          Row {
            visible: root.activeEventName !== "" || root.loginStreak > 0
            width: parent.width
            spacing: Style.space(10)

            PlainText {
              visible: root.activeEventName !== ""
              text: (root.activeEventBadge !== "" ? (root.activeEventBadge + " ") : "✦ ") + root.activeEventName
              color: root.accent
              font.pixelSize: Style.font.caption
              font.bold: true
            }

            PlainText {
              visible: root.loginStreak > 0
              text: root.tr("companion.streak").arg(Commons.I18n.formatNumber(root.loginStreak))
              color: root.goldColor
              font.pixelSize: Style.font.caption
            }
          }

          // Companion Header: <TITLE> <NAME> (Lvl N species) + shiny + diamond tier
          Row {
            width: parent.width
            spacing: Style.space(6)

            PlainText {
              text: {
                var prefix = root.bondTitle !== "" ? (root.bondTitle + " ") : ""
                var namePart = prefix + root.companionName.toUpperCase()
                var base = root.tr("companion.unitHeader")
                  .arg(namePart)
                  .arg(Commons.I18n.formatNumber(root.bondLevel))
                  .arg(root.companionSpecies)
                if (root.companionShiny) base += " ✦"
                return base
              }
              color: root.spriteColor
              font.pixelSize: Style.font.bodySmall
              font.bold: true
              elide: Text.ElideRight
              width: Math.min(implicitWidth, parent.width - (diamondBadge.visible ? diamondBadge.implicitWidth + Style.space(6) : 0))
            }

            PlainText {
              id: diamondBadge
              visible: root.companionDiamondTier !== ""
              anchors.verticalCenter: parent.verticalCenter
              text: "[" + root.companionDiamondTier.toUpperCase() + "]"
              color: root.rarityBadgeColor
              font.pixelSize: Style.font.caption
              font.bold: true
            }
          }

          // Vitals come first: they are what a glance at this tab is for
          Column {
            width: parent.width
            spacing: Style.space(2)

            VitalBar {
              label: root.tr("stats.hunger")
              value: root.hunger
              bad: root.hunger >= 70
              tone: root.goldColor
              badTone: root.urgent
              foreground: root.foreground
            }
            VitalBar {
              label: root.tr("stats.health")
              value: root.health
              bad: root.health < 50 || root.isSick
              tone: root.healthGreen
              badTone: root.urgent
              foreground: root.foreground
            }
            VitalBar {
              label: root.tr("stats.happiness")
              value: root.happiness
              bad: root.happiness < 40
              tone: root.happyViolet
              badTone: root.urgent
              foreground: root.foreground
            }
          }

          // Condition flags strip (poop / sick / sleep)
          Row {
            visible: root.poopCount > 0 || root.isSick || root.isDeepSleep
            width: parent.width
            spacing: Style.space(10)

            PlainText {
              visible: root.poopCount > 0
              text: root.trn("companion.poopCount", root.poopCount).arg(Commons.I18n.formatNumber(root.poopCount))
              color: root.warning
              font.pixelSize: Style.font.caption
              font.bold: true
            }

            PlainText {
              visible: root.isSick
              text: root.tr("companion.sickBadge")
              color: root.urgent
              font.pixelSize: Style.font.caption
              font.bold: true
            }

            PlainText {
              visible: root.isDeepSleep
              text: root.tr("companion.sleepBadge")
              color: root.urgent
              font.pixelSize: Style.font.caption
              font.bold: true
            }
          }

          // 2-Column Dotted-Leader Trait Table
          Grid {
            width: parent.width
            columns: 2
            columnSpacing: Style.space(12)
            rowSpacing: Style.space(2)
            property real colW: Math.floor((width - columnSpacing) / 2)

            PlainText {
              width: parent.colW
              color: root.foreground
              font.pixelSize: Style.font.caption
              text: root.fmtDotLeader(root.tr("trait.snark"), root.traitVal("snark"), 18)
            }
            PlainText {
              width: parent.colW
              color: root.foreground
              font.pixelSize: Style.font.caption
              text: root.fmtDotLeader(root.tr("trait.tech"), root.traitVal("tech"), 18)
            }
            PlainText {
              width: parent.colW
              color: root.foreground
              font.pixelSize: Style.font.caption
              text: root.fmtDotLeader(root.tr("trait.bravery"), root.traitVal("bravery"), 18)
            }
            PlainText {
              width: parent.colW
              color: root.foreground
              font.pixelSize: Style.font.caption
              text: root.fmtDotLeader(root.tr("trait.intelligence"), root.traitVal("intelligence"), 18)
            }
            PlainText {
              width: parent.colW
              color: root.foreground
              font.pixelSize: Style.font.caption
              text: root.fmtDotLeader(root.tr("trait.clumsiness"), root.traitVal("clumsiness"), 18)
            }
            PlainText {
              width: parent.colW
              color: root.foreground
              font.pixelSize: Style.font.caption
              text: root.fmtDotLeader(root.tr("trait.optimism"), root.traitVal("optimism"), 18)
            }
          }

          // Dotted-leader metadata rows: SPECIALTY, RARITY, UPTIME | RECOVERIES
          Column {
            width: parent.width
            spacing: Style.space(2)

            PlainText {
              width: parent.width
              color: root.accent
              font.pixelSize: Style.font.caption
              font.italic: true
              elide: Text.ElideRight
              text: {
                var specLabel = root.companionSpecialty !== "" ? root.companionSpecialty.toUpperCase() : "GENERALIST"
                var icon = root.fmtSpecIcon(root.companionSpecialty)
                return root.fmtDotLeader(root.tr("companion.metaSpecialty"), specLabel + (icon !== "" ? (" " + icon) : ""), 32)
              }
            }

            PlainText {
              width: parent.width
              color: root.rarityBadgeColor
              font.pixelSize: Style.font.caption
              elide: Text.ElideRight
              text: root.fmtDotLeader(
                root.tr("companion.metaRarity"),
                root.companionRarity.toUpperCase() + " " + root.rarityStars,
                32
              )
            }

            PlainText {
              width: parent.width
              color: root.dim
              font.pixelSize: Style.font.caption
              elide: Text.ElideRight
              text: root.fmtDotLeader(root.tr("companion.metaUptime"), root.fmtUptime(root.ageDays, root.ageHours), 18)
                + " | "
                + root.fmtDotLeader(root.tr("companion.metaRecoveries"), Commons.I18n.formatNumber(root.recoveries), 16)
            }
          }
        }
      }

      // Inline Anomaly Detect Card
      Rectangle {
        visible: root.hasAnomaly && !!root.anomaly
        width: parent.width
        implicitHeight: anomCol.implicitHeight + Style.space(12)
        radius: 0
        color: Util.alpha(root.goldColor, 0.1)
        border.width: 1
        border.color: root.goldColor

        Column {
          id: anomCol
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(7)
          spacing: Style.space(4)

          Row {
            width: parent.width
            spacing: Style.space(6)

            Column {
              width: parent.width - anomBtn.implicitWidth - Style.space(6)
              anchors.verticalCenter: parent.verticalCenter
              spacing: 0

              PlainText {
                width: parent.width
                text: root.tr("anomaly.detectGlyph")
                color: root.goldColor
                font.pixelSize: Style.font.caption
                font.bold: true
                elide: Text.ElideRight
              }

              PlainText {
                width: parent.width
                text: root.tr("anomaly.title").arg(Model.plainText(root.anomaly ? (root.anomaly.rarity || "") : "", 20).toUpperCase())
                color: root.goldColor
                font.pixelSize: Style.font.caption
                font.bold: true
                elide: Text.ElideRight
              }
            }

            Button {
              id: anomBtn
              text: root.tr("anomaly.dismiss")
              foreground: root.goldColor
              accent: root.goldColor
              selected: true
              bordered: true
              fontSize: Style.font.caption
              horizontalPadding: Style.space(8)
              verticalPadding: Style.space(3)
              onClicked: if (root.service) root.service.dismissAnomaly()
            }
          }

          PlainText {
            width: parent.width
            text: Model.plainText(root.anomaly ? (root.anomaly.message || "") : "", 180)
            color: root.foreground
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
          }

          PlainText {
            visible: !!root.anomaly && Array.isArray(root.anomaly.previewLines) && root.anomaly.previewLines.length > 0
            width: parent.width
            text: root.anomaly && Array.isArray(root.anomaly.previewLines)
              ? Model.plainText(root.anomaly.previewLines.join(" · "), 140)
              : ""
            color: root.accent
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
          }
        }
      }

      // Speech / Reaction Bubble
      Rectangle {
        visible: root.reactionText !== ""
        width: parent.width
        implicitHeight: reactLabel.implicitHeight + Style.space(10)
        radius: 0
        color: Util.alpha(root.accent, 0.06)
        border.width: 1
        border.color: Util.alpha(root.accent, 0.4)

        PlainText {
          id: reactLabel
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(6)
          text: "\"" + root.reactionText + "\""
          color: root.foreground
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }
      }

      // BIO_MONITOR: scrolling half-block ECG that fills the column's spare height
      Rectangle {
        id: bioMonitor
        readonly property real fitHeight: root.availHeight - y - actionStrip.implicitHeight - rightCol.spacing
        readonly property color traceColor: root.isDeepSleep || root.isSick ? root.urgent
          : (root.health < 50 ? root.warning : root.healthGreen)
        readonly property int bpm: root.isDeepSleep ? 38 : Math.round(58 + root.happiness * 0.3 + root.hunger * 0.12)
        visible: fitHeight >= Style.space(46)
        width: parent.width
        height: Math.max(0, fitHeight)
        radius: 0
        color: Util.alpha(Commons.Color.popups.background, 0.5)
        border.width: 1
        border.color: Util.alpha(traceColor, 0.45)

        FontMetrics {
          id: traceMetrics
          font.family: Style.font.family
          font.pixelSize: Style.font.caption
        }

        Row {
          id: bioHeader
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.top: parent.top
          anchors.margins: Style.space(6)
          spacing: Style.space(8)

          PlainText {
            text: root.tr("companion.bioMonitor")
            color: bioMonitor.traceColor
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            text: root.isDeepSleep ? root.tr("companion.bioLowPower")
              : root.tr("companion.bioRate").arg(Commons.I18n.formatNumber(bioMonitor.bpm))
            color: root.dim
            font.pixelSize: Style.font.caption
          }
        }

        PlainText {
          id: bioTrace
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.bottom: parent.bottom
          anchors.margins: Style.space(6)
          LayoutMirroring.enabled: false
          horizontalAlignment: Text.AlignLeft
          readonly property int cols: Math.max(4, Math.floor(width / Math.max(1, traceMetrics.advanceWidth("M"))))
          readonly property int rows: Math.max(1, Math.floor((bioMonitor.height - bioHeader.height - Style.space(16))
            / Math.max(1, traceMetrics.height)))
          text: Model.ecgBraille(cols, rows, root.tracePhase, root.health, root.isDeepSleep)
          color: bioMonitor.traceColor
          font.pixelSize: Style.font.caption
          lineHeight: 1.0
          clip: true
        }
      }

      // 2-Row Retro-Bordered Action Strip
      Column {
        id: actionStrip
        width: parent.width
        spacing: Style.space(5)

        // Row 1: Care actions, drawn from the shared list (src/buddy/careActions.ts)
        Row {
          id: careRow
          width: parent.width
          spacing: Style.space(5)
          readonly property var actions: root.service && Array.isArray(root.service.careActions)
            && root.service.careActions.length > 0 ? root.service.careActions : Model.normalizeCareActions(null)
          property real btnW: Math.floor((width - spacing * (actions.length - 1)) / Math.max(1, actions.length))

          Repeater {
            model: careRow.actions

            Button {
              required property var modelData
              readonly property bool needed: modelData.state === "needed"
              readonly property bool blocked: modelData.state === "blocked"
              readonly property color toneColor: modelData.tone === "urgent"
                ? root.urgent
                : (modelData.tone === "warning" ? root.warning : root.accent)
              // Feed keeps its plain look when hungry; only clean/meds-style alerts glow
              readonly property bool glow: needed && modelData.tone !== "normal" && modelData.id !== "feed"
              width: careRow.btnW
              text: Model.careActionLabel(modelData)
              tooltipText: modelData.hint
              foreground: glow ? toneColor : root.foreground
              accent: glow ? toneColor : root.accent
              selected: glow
              bordered: true
              opacity: blocked ? 0.65 : 1.0
              fontSize: Style.font.caption
              verticalPadding: Style.space(4)
              onClicked: if (root.service) root.service.careAction(modelData.id)

              Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }

              Rectangle {
                visible: parent.glow
                anchors.fill: parent
                radius: parent.radius
                color: "transparent"
                border.width: 1
                border.color: parent.toneColor
              }
            }
          }
        }

        // Row 2: Cycle, Bio Mode, Talk, Alerts
        Row {
          width: parent.width
          spacing: Style.space(5)
          property real btnW: Math.floor((width - spacing * 3) / 4)

          Button {
            width: parent.btnW
            text: root.tr("action.cycleKey")
            tooltipText: root.tr("shortcut.cycle")
            foreground: root.foreground
            accent: root.accent
            bordered: true
            fontSize: Style.font.caption
            verticalPadding: Style.space(4)
            onClicked: if (root.service) root.service.cycle()
          }

          Button {
            width: parent.btnW
            text: root.tamagotchiMode ? root.tr("mode.bioOn") : root.tr("mode.bioOff")
            tooltipText: root.tr("shortcut.mode")
            foreground: root.foreground
            accent: root.accent
            selected: root.tamagotchiMode
            bordered: true
            fontSize: Style.font.caption
            verticalPadding: Style.space(4)
            onClicked: if (root.service) root.service.toggleMode()
          }

          Button {
            width: parent.btnW
            text: root.tr("action.talkKey")
            tooltipText: root.tr("shortcut.talk")
            foreground: root.foreground
            accent: root.accent
            bordered: true
            fontSize: Style.font.caption
            verticalPadding: Style.space(4)
            onClicked: root.requestTalkTab()
          }

          Button {
            width: parent.btnW
            text: root.notificationsEnabled ? root.tr("alerts.on") : root.tr("alerts.off")
            tooltipText: root.tr("alerts.tooltip")
            foreground: root.foreground
            accent: root.accent
            selected: root.notificationsEnabled
            bordered: true
            fontSize: Style.font.caption
            verticalPadding: Style.space(4)
            onClicked: if (root.service) root.service.toggleNotifications()
          }
        }
      }
    }
  }
}
