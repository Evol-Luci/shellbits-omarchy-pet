import QtQuick
import Quickshell
import Quickshell.Wayland
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

PanelWindow {
  id: root

  property var service: null
  property var shell: null

  Commons.Translations {
    id: overlayStrings
    directory: Qt.resolvedUrl("i18n")
  }

  readonly property string corner: service ? service.overlayCorner : "bottom-right"
  readonly property string overlayLayer: service ? service.overlayLayer : "top"
  readonly property int overlayOpacity: service ? service.overlayOpacity : 85
  readonly property bool isTop: corner === "top-left" || corner === "top-right"
  readonly property bool isLeft: corner === "top-left" || corner === "bottom-left"
  readonly property var barObj: shell && shell.bar ? shell.bar : null
  readonly property int barThickness: barObj && barObj.barHidden !== true ? Math.max(0, Number(barObj.barSize) || 0) : 0
  readonly property string barPos: barObj && barObj.position ? String(barObj.position) : "top"
  readonly property int edgeMargin: Style.gapsOut + Style.space(8)

  readonly property real bgAlpha: Math.max(0.18, overlayOpacity / 100.0)
  readonly property color cardFill: Util.alpha(Commons.Color.popups.background, bgAlpha)
  readonly property color fg: Commons.Color.popups.text
  readonly property var semPalette: Model.semanticPalette(Commons.Color.popups.background, {
    background: Commons.Color.popups.background,
    foreground: fg,
    muted: Commons.Color.muted,
    accent: Commons.Color.accent,
    warning: Commons.Color.warning,
    urgent: Commons.Color.urgent
  })
  readonly property color accent: semPalette.accent
  readonly property color warning: semPalette.warning
  readonly property color urgent: semPalette.urgent
  readonly property color dim: semPalette.dim
  readonly property color bubbleBorderColor: semPalette.violet

  readonly property bool isDeepSleep: !!service && service.isDeepSleep
  readonly property bool isSick: !!service && service.isSick
  readonly property bool hasAnomaly: !!service && service.hasAnomaly
  readonly property string reactionMessageText: service ? service.reactionText : ""
  readonly property bool hasReaction: reactionMessageText !== ""
  readonly property bool showCallout: hasAnomaly || hasReaction
  readonly property bool hasUrgentCare: !!service && (service.poopCount > 0 || service.isSick || service.isDeepSleep)

  readonly property string activeCalloutMode: hasAnomaly ? "anomaly" : (hasReaction ? "reaction" : "")
  property string _lastCalloutMode: ""
  property string _cachedReactionText: ""
  property string _cachedAnomalyMessage: ""
  property string _cachedAnomalyReward: ""
  readonly property bool calloutIsAnomaly: hasAnomaly || (!showCallout && _lastCalloutMode === "anomaly")
  readonly property bool calloutIsReaction: (!hasAnomaly && hasReaction) || (!showCallout && _lastCalloutMode === "reaction")

  onActiveCalloutModeChanged: {
    if (activeCalloutMode !== "") _lastCalloutMode = activeCalloutMode
  }
  onReactionMessageTextChanged: {
    if (reactionMessageText !== "") _cachedReactionText = reactionMessageText
  }
  onAnomalyMessageTextChanged: {
    if (hasAnomaly && anomalyMessageText !== "") _cachedAnomalyMessage = anomalyMessageText
  }
  onAnomalyRewardTextChanged: {
    if (hasAnomaly && anomalyRewardText !== "") _cachedAnomalyReward = anomalyRewardText
  }

  Component.onCompleted: {
    if (activeCalloutMode !== "") _lastCalloutMode = activeCalloutMode
    if (reactionMessageText !== "") _cachedReactionText = reactionMessageText
    if (hasAnomaly && anomalyMessageText !== "") _cachedAnomalyMessage = anomalyMessageText
    if (hasAnomaly && anomalyRewardText !== "") _cachedAnomalyReward = anomalyRewardText
  }

  readonly property color personalityColor: service
    ? Model.personalityColor(service.companionPersonality, {
        background: Commons.Color.popups.background,
        foreground: fg,
        accent: accent,
        warning: warning,
        urgent: urgent,
        muted: dim
      })
    : accent

  readonly property string mood: service && service.mood ? service.mood : "okay"
  readonly property color spriteColor: Model.moodColor(mood, personalityColor, semPalette)

  readonly property color cardBorderColor: (isDeepSleep || isSick || hasAnomaly) ? urgent : personalityColor
  readonly property int cardBorderWidth: (isDeepSleep || isSick || hasAnomaly)
    ? Math.max(2, Style.space(2))
    : Math.max(1, Style.space(1))

  property int animFrame: 0
  property bool hovered: false

  readonly property string currentSpriteText: {
    if (!service || !Array.isArray(service.spriteFrames) || service.spriteFrames.length === 0) return ""
    var idx = animFrame % service.spriteFrames.length
    return Model.formatSprite(service.spriteFrames[idx])
  }

  readonly property int spriteLineCount: currentSpriteText !== "" ? currentSpriteText.split("\n").length : 0

  readonly property string poopRowText: {
    if (!service || service.poopCount <= 0) return ""
    var count = Math.min(3, service.poopCount)
    var icons = []
    for (let i = 0; i < count; i++) icons.push("\uD83D\uDCA9")
    return icons.join(" ")
  }

  readonly property string identityLineText: {
    if (!service) return overlayStrings.t("app.title", "ShellBits").toUpperCase()
    var parts = []
    var upperName = (service.companionName || overlayStrings.t("app.title", "ShellBits")).toUpperCase()
    parts.push(upperName)
    var spec = Model.specialtyIcon(service.companionSpecialty)
    if (spec !== "") parts.push(spec)
    if (service.tamagotchiMode) parts.push("\uD83E\uDDEC")
    if (service.activeEventBadge !== "") parts.push(service.activeEventBadge)
    if (service.favorite) parts.push("\u2605")
    return parts.join(" ")
  }

  readonly property string anomalyMessageText: {
    if (!service || !service.anomaly) return ""
    return Model.plainText(service.anomaly.message || "", 200)
  }

  readonly property string anomalyRewardText: {
    if (!service || !service.anomaly || !Array.isArray(service.anomaly.previewLines)) return ""
    var items = []
    var cap = Math.min(service.anomaly.previewLines.length, 4)
    for (let i = 0; i < cap; i++) {
      let clean = Model.plainText(service.anomaly.previewLines[i], 48)
      if (clean !== "") items.push(clean)
    }
    return items.join(" \u00B7 ")
  }

  WlrLayershell.layer: root.overlayLayer === "bottom" ? WlrLayer.Bottom : WlrLayer.Top
  WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
  WlrLayershell.namespace: "shellbits-desktop-pet"
  exclusionMode: ExclusionMode.Ignore
  color: "transparent"

  mask: Region {
    item: petCard
    Region { item: leftCallout.opacity > 0.01 ? leftCallout : null }
  }

  anchors {
    top: root.isTop
    bottom: !root.isTop
    left: root.isLeft
    right: !root.isLeft
  }

  margins {
    top: root.isTop ? (root.edgeMargin + (root.barPos === "top" ? root.barThickness : 0)) : 0
    bottom: !root.isTop ? (root.edgeMargin + (root.barPos === "bottom" ? root.barThickness : 0)) : 0
    left: root.isLeft ? (root.edgeMargin + (root.barPos === "left" ? root.barThickness : 0)) : 0
    right: !root.isLeft ? (root.edgeMargin + (root.barPos === "right" ? root.barThickness : 0)) : 0
  }

  implicitWidth: Math.max(Style.space(228), overlayRow.implicitWidth)
  implicitHeight: Math.max(Style.space(132), overlayRow.implicitHeight)

  Timer {
    id: spriteTimer
    interval: 700
    repeat: true
    running: root.visible && !!root.service && root.service.hasCompanion && !Style.reduceMotion
    onTriggered: root.animFrame = (root.animFrame + 1) % 3
  }

  component RetroHint: Item {
    id: hintItem
    property string label: ""
    property color textColor: root.dim
    property color hoverColor: root.accent
    property bool emphasized: false
    signal activated()

    implicitWidth: hintText.implicitWidth + Style.space(2)
    implicitHeight: hintText.implicitHeight + Style.space(2)

    PlainText {
      id: hintText
      anchors.centerIn: parent
      text: hintItem.label
      color: hintMouse.containsMouse ? hintItem.hoverColor : hintItem.textColor
      font.pixelSize: Style.font.caption
      font.bold: hintItem.emphasized || hintMouse.containsMouse
    }

    MouseArea {
      id: hintMouse
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onClicked: hintItem.activated()
    }
  }

  Row {
    id: overlayRow
    spacing: Style.space(8)
    layoutDirection: root.isLeft ? Qt.RightToLeft : Qt.LeftToRight

    // Inward callout: Anomaly Card OR Speech Bubble with connector tail facing petCard
    Row {
      id: leftCallout
      visible: opacity > 0.01
      enabled: root.showCallout
      anchors.verticalCenter: parent.verticalCenter
      spacing: Style.space(2)
      layoutDirection: root.isLeft ? Qt.RightToLeft : Qt.LeftToRight
      opacity: root.showCallout ? 1.0 : 0.0
      Behavior on opacity {
        NumberAnimation {
          duration: Style.duration(root.showCallout ? 180 : 120)
          easing.type: Easing.OutCubic
        }
      }

      // Gachon Anomaly Card
      Rectangle {
        id: anomalyCard
        visible: root.calloutIsAnomaly
        width: Style.space(260)
        implicitHeight: anomalyCol.implicitHeight + Style.space(16)
        height: implicitHeight
        radius: Style.cornerRadius
        color: root.cardFill
        border.color: root.urgent
        border.width: Math.max(2, Style.space(2))

        Column {
          id: anomalyCol
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(8)
          spacing: Style.space(6)

          Column {
            width: parent.width
            spacing: 0

            PlainText {
              width: parent.width
              text: overlayStrings.t("anomaly.detectGlyph", "( ( ( ! ) ) )")
              color: root.urgent
              font.pixelSize: Style.font.caption
              font.bold: true
              elide: Text.ElideRight
            }

            PlainText {
              width: parent.width
              text: overlayStrings.t("anomaly.detectHeader", "ANOMALY_DETECT")
              color: root.urgent
              font.pixelSize: Style.font.caption
              font.bold: true
              elide: Text.ElideRight
            }
          }

          PlainText {
            readonly property string displayMsg: root.hasAnomaly ? root.anomalyMessageText : root._cachedAnomalyMessage
            visible: displayMsg !== ""
            width: parent.width
            text: displayMsg
            color: root.fg
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
            maximumLineCount: 5
            elide: Text.ElideRight
          }

          PlainText {
            readonly property string displayReward: root.hasAnomaly ? root.anomalyRewardText : root._cachedAnomalyReward
            visible: displayReward !== ""
            width: parent.width
            text: displayReward
            color: root.warning
            font.pixelSize: Style.font.caption
            font.bold: true
            wrapMode: Text.WordWrap
            maximumLineCount: 2
            elide: Text.ElideRight
          }

          Button {
            anchors.horizontalCenter: parent.horizontalCenter
            text: overlayStrings.t("anomaly.dismiss", "[ DISMISS & CLAIM ]")
            tooltipText: overlayStrings.t("anomaly.dismissTooltip", "Investigate & Collect")
            foreground: root.fg
            accent: root.urgent
            selected: true
            bordered: true
            fontSize: Style.font.caption
            horizontalPadding: Style.space(8)
            verticalPadding: Style.space(3)
            onClicked: if (root.service) root.service.dismissAnomaly()
          }
        }
      }

      // Bordered Speech Bubble (IDLE-CHAT aesthetic)
      Rectangle {
        id: speechBubble
        visible: root.calloutIsReaction
        width: Style.space(260)
        implicitHeight: bubbleText.implicitHeight + Style.space(16)
        height: implicitHeight
        radius: Style.cornerRadius
        color: root.cardFill
        border.color: root.bubbleBorderColor
        border.width: Math.max(1, Style.space(1))

        PlainText {
          id: bubbleText
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(8)
          text: root.hasReaction ? root.reactionMessageText : root._cachedReactionText
          color: root.fg
          font.pixelSize: Style.font.caption
          font.italic: true
          wrapMode: Text.WordWrap
          maximumLineCount: 8
          elide: Text.ElideRight
        }

        MouseArea {
          anchors.fill: parent
          cursorShape: Qt.PointingHandCursor
          onClicked: if (root.service && typeof root.service.clearReaction === "function") root.service.clearReaction()
        }
      }

      // Crisp horizontal connector tail matching active callout border color
      PlainText {
        anchors.verticalCenter: parent.verticalCenter
        text: "\u2500"
        color: root.calloutIsAnomaly ? root.urgent : root.bubbleBorderColor
        font.pixelSize: Style.font.body
        font.bold: true
      }
    }

    // Corner-pinned Companion Terminal Card
    Rectangle {
      id: petCard
      width: Style.space(228)
      implicitHeight: petInner.implicitHeight + Style.space(16)
      height: implicitHeight
      anchors.verticalCenter: parent.verticalCenter
      radius: Style.cornerRadius
      color: root.cardFill
      border.color: root.cardBorderColor
      border.width: root.cardBorderWidth

      HoverHandler {
        onHoveredChanged: root.hovered = hovered
      }

      Column {
        id: petInner
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.margins: Style.space(8)
        spacing: Style.space(5)

        // Top header row: global points (or Deep Sleep alert) + SICK badge + login streak
        Row {
          width: parent.width
          spacing: Style.space(6)

          PlainText {
            id: headerLeft
            anchors.verticalCenter: parent.verticalCenter
            width: Math.max(0, parent.width
              - (sickBadge.visible ? sickBadge.implicitWidth + Style.space(6) : 0)
              - (streakBadge.visible ? streakBadge.implicitWidth + Style.space(6) : 0))
            text: root.isDeepSleep
              ? overlayStrings.t("overlay.deepSleepHeader", "\uD83C\uDD98 0% HP \u00B7 DEEP SLEEP")
              : ("\uD83D\uDCB0 " + Commons.I18n.formatNumber(root.service ? root.service.globalPoints : 0))
            color: root.isDeepSleep ? root.urgent : root.warning
            font.pixelSize: Style.font.caption
            font.bold: true
            elide: Text.ElideRight
          }

          Rectangle {
            id: sickBadge
            visible: root.isSick && !root.isDeepSleep
            anchors.verticalCenter: parent.verticalCenter
            implicitWidth: sickBadgeText.implicitWidth + Style.space(8)
            implicitHeight: sickBadgeText.implicitHeight + Style.space(2)
            width: implicitWidth
            height: implicitHeight
            radius: Math.max(2, Math.min(Style.cornerRadius, Style.space(3)))
            color: Util.alpha(root.urgent, 0.22)
            border.color: root.urgent
            border.width: 1

            PlainText {
              id: sickBadgeText
              anchors.centerIn: parent
              text: overlayStrings.t("overlay.sickBadge", "SICK")
              color: root.urgent
              font.pixelSize: Style.font.caption
              font.bold: true
            }
          }

          PlainText {
            id: streakBadge
            visible: !!root.service && root.service.loginStreak >= 3
            anchors.verticalCenter: parent.verticalCenter
            text: root.service
              ? overlayStrings.t("overlay.streakBadge", "\uD83D\uDD25 %1d").arg(Commons.I18n.formatNumber(root.service.loginStreak))
              : ""
            color: root.warning
            font.pixelSize: Style.font.caption
            font.bold: true
          }
        }

        // Collision-safe sprite stage (accommodates 7-row sprites + Z z z + poop icons without jitter)
        Item {
          id: spriteStage
          width: parent.width
          implicitHeight: Math.max(Style.space(132), spriteColumn.implicitHeight + Style.space(6))
          height: implicitHeight
          clip: true

          MouseArea {
            anchors.fill: parent
            cursorShape: Qt.PointingHandCursor
            onClicked: if (root.service) root.service.pet()
            onDoubleClicked: if (root.service) root.service.openPanel()
          }

          Column {
            id: spriteColumn
            anchors.centerIn: parent
            width: parent.width
            spacing: Style.space(2)

            PlainText {
              visible: root.isDeepSleep
              width: parent.width
              horizontalAlignment: Text.AlignHCenter
              text: overlayStrings.t("companion.sleepZzz", "Z  z  z")
              color: root.semPalette.cyan
              font.pixelSize: Style.font.caption
              font.bold: true
            }

            PetSprite {
              anchors.horizontalCenter: parent.horizontalCenter
              service: root.service
              frames: root.service ? root.service.spriteFrames : []
              joyFrames: root.service && root.service.joyFrames ? root.service.joyFrames : []
              animFrame: root.animFrame
              mood: root.mood
              baseColor: root.personalityColor
              sem: root.semPalette
              pixelSize: root.spriteLineCount > 6 ? Style.font.bodySmall : Style.font.body
              lineHeight: 1.05
            }

            PlainText {
              visible: root.poopRowText !== ""
              width: parent.width
              horizontalAlignment: Text.AlignHCenter
              text: root.poopRowText
              color: root.warning
              font.pixelSize: Style.font.caption
            }
          }
        }

        // Identity row: uppercase name + specialty + bio + event badge + favorite star
        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          text: root.identityLineText
          color: root.spriteColor
          font.pixelSize: Style.font.bodySmall
          font.bold: true
          elide: Text.ElideRight
        }

        // Segmented 20-block Bond XP bar
        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          text: Model.blockBar(root.service ? root.service.bondXpPercent : 0, 20)
          color: root.isDeepSleep ? root.urgent : root.accent
          font.pixelSize: Style.font.caption
        }

        // Mini vitals: thin bars that turn red when a vital needs care
        Row {
          id: miniVitals
          visible: !!root.service && root.service.tamagotchiMode && !root.isDeepSleep
          width: parent.width
          spacing: Style.space(6)

          Repeater {
            model: root.service ? [
              { label: overlayStrings.t("stats.hunger", "HUNGER"), value: root.service.hunger, bad: root.service.hunger >= 70, tone: root.semPalette.gold },
              { label: overlayStrings.t("stats.health", "HEALTH"), value: root.service.health, bad: root.service.health < 50 || root.service.isSick, tone: root.semPalette.green },
              { label: overlayStrings.t("stats.happinessShort", "HAPPY"), value: root.service.happiness, bad: root.service.happiness < 40, tone: root.semPalette.violet }
            ] : []

            delegate: Column {
              id: vital
              required property var modelData
              width: (miniVitals.width - miniVitals.spacing * 2) / 3
              spacing: Style.space(2)

              PlainText {
                width: parent.width
                horizontalAlignment: Text.AlignHCenter
                text: vital.modelData.label
                color: vital.modelData.bad ? root.urgent : root.dim
                font.pixelSize: Style.font.caption
                elide: Text.ElideRight
              }

              Rectangle {
                width: parent.width
                height: Math.max(3, Style.space(4))
                color: Util.alpha(root.fg, 0.18)

                Rectangle {
                  width: parent.width * vital.modelData.value / 100
                  height: parent.height
                  color: vital.modelData.bad ? root.urgent : vital.modelData.tone
                }
              }
            }
          }
        }

        // Interactive action strip (clickable labels; no misleading hotkeys on non-focusable overlay)
        Row {
          anchors.horizontalCenter: parent.horizontalCenter
          spacing: Style.space(6)

          RetroHint {
            label: overlayStrings.t("overlay.action.pet", "Pet")
            onActivated: if (root.service) root.service.pet()
          }

          PlainText {
            text: "\u00B7"
            color: root.dim
            font.pixelSize: Style.font.caption
          }

          RetroHint {
            label: overlayStrings.t("overlay.action.feed", "Feed")
            onActivated: if (root.service) root.service.feed()
          }

          PlainText {
            text: "\u00B7"
            color: root.dim
            font.pixelSize: Style.font.caption
          }

          RetroHint {
            label: overlayStrings.t("overlay.action.talk", "Talk")
            onActivated: if (root.service) root.service.openPanelToTab(1, true)
          }

          PlainText {
            text: "\u00B7"
            color: root.dim
            font.pixelSize: Style.font.caption
          }

          RetroHint {
            label: overlayStrings.t("overlay.action.panel", "Panel")
            onActivated: if (root.service) root.service.openPanelToTab(0, false)
          }
        }

        // Urgent care action row when companion needs cleaning or healing
        Row {
          visible: root.hasUrgentCare
          anchors.horizontalCenter: parent.horizontalCenter
          spacing: Style.space(10)

          RetroHint {
            visible: !!root.service && root.service.poopCount > 0
            label: overlayStrings.t("overlay.action.clean", "Clean")
            textColor: root.warning
            hoverColor: root.fg
            emphasized: true
            onActivated: if (root.service) root.service.clean()
          }

          RetroHint {
            visible: root.isSick || root.isDeepSleep
            label: overlayStrings.t("overlay.action.meds", "Meds")
            textColor: root.urgent
            hoverColor: root.fg
            emphasized: true
            onActivated: if (root.service) root.service.meds()
          }
        }

        // Reserved fixed-height hover utility strip: Corner · Layer · Hide (zero layout jump)
        Item {
          id: utilitySlot
          width: parent.width
          implicitHeight: Math.max(Style.space(22), utilityRow.implicitHeight)
          height: implicitHeight

          Row {
            id: utilityRow
            anchors.centerIn: parent
            spacing: Style.space(4)
            opacity: root.hovered ? 1.0 : 0.0
            enabled: root.hovered
            Behavior on opacity {
              NumberAnimation {
                duration: Style.duration(root.hovered ? 160 : 120)
                easing.type: Easing.OutCubic
              }
            }

            Button {
              text: overlayStrings.t("overlay.btn.cornerShort", "Corner")
              tooltipText: overlayStrings.t("overlay.cycleCorner", "Move desktop pet to next corner")
              foreground: root.fg
              fontSize: Style.font.caption
              horizontalPadding: Style.space(6)
              verticalPadding: Style.space(2)
              bordered: true
              onClicked: if (root.service) root.service.cycleOverlayCorner()
            }

            Button {
              text: root.overlayLayer === "bottom"
                ? overlayStrings.t("overlay.layerBottomShort", "Layer:Bot")
                : overlayStrings.t("overlay.layerTopShort", "Layer:Top")
              tooltipText: root.overlayLayer === "bottom"
                ? overlayStrings.t("overlay.layerToTop", "Move overlay above windows")
                : overlayStrings.t("overlay.layerToBottom", "Send overlay behind windows")
              foreground: root.fg
              fontSize: Style.font.caption
              horizontalPadding: Style.space(6)
              verticalPadding: Style.space(2)
              bordered: true
              onClicked: if (root.service) root.service.cycleOverlayLayer()
            }

            Button {
              text: overlayStrings.t("overlay.btn.hide", "Hide")
              tooltipText: overlayStrings.t("overlay.hide", "Hide desktop pet overlay")
              foreground: root.fg
              fontSize: Style.font.caption
              horizontalPadding: Style.space(6)
              verticalPadding: Style.space(2)
              bordered: true
              onClicked: if (root.service) root.service.toggleOverlay()
            }
          }
        }
      }
    }
  }
}
