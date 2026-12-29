import QtQuick
import QtQuick.Controls
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Panel {
  id: root

  moduleName: "io.github.evol-luci.shellbits"
  ipcTarget: "io.github.evol-luci.shellbits"
  manageIpc: false

  readonly property var service: root.bar && root.bar.shell && typeof root.bar.shell.serviceFor === "function"
    ? root.bar.shell.serviceFor("io.github.evol-luci.shellbits")
    : null

  // Preview override properties for `omarchy agent look plugin --set ...`
  property string previewName: ""
  property string previewSpecies: ""
  property bool previewNeedsAttention: false
  property bool previewHasAnomaly: false
  property int previewPoints: -1
  property int previewHunger: -1
  property int previewHappiness: -1
  property int previewHealth: -1
  property string previewReaction: ""
  property var previewSprite: null
  property bool previewPanelOpen: false

  property int activeTab: 0 // 0=INFO, 1=NEURAL, 2=COLLECT, 3=SHOP, 4=REGISTRY, 5=ARCADE
  property string shopSubSection: "shop"
  // Full-panel page drawn over the tabs: "", "log", "settings", "phone", "help" or "thanks"
  property string page: ""
  onActiveTabChanged: page = ""
  onPageChanged: if (page === "log" && service) service.markAlertsSeen()
  property bool startupBootPlayed: false

  readonly property bool usePreview: !service && (
    previewName !== ""
    || previewNeedsAttention
    || previewHasAnomaly
    || previewPoints >= 0
    || previewPanelOpen
  )

  readonly property bool panelOpen: root.opened || root.previewPanelOpen
  readonly property bool hasCompanion: service ? service.hasCompanion : (previewName !== "")
  readonly property string daemonState: service ? service.daemonState : (usePreview ? "connected" : "starting")
  readonly property string lastError: service ? (service.lastError || service.saveError || "") : ""
  readonly property string actionStatus: service ? service.actionStatus : ""

  readonly property string playerName: service && service.playerName ? service.playerName : "ADMIN"
  readonly property int companionIndex: service ? (Number(service.companionIndex) || 0) : 0
  readonly property string companionName: service ? service.companionName : Model.plainText(previewName, 40)
  readonly property string companionSpecies: service ? service.companionSpecies : Model.plainText(previewSpecies, 32)
  readonly property string companionRarity: service ? service.companionRarity : "common"
  readonly property string companionDiamondTier: service ? service.companionDiamondTier : ""
  readonly property bool companionShiny: service ? service.companionShiny : false
  readonly property string companionPersonality: service ? service.companionPersonality : ""
  readonly property string companionSpecialty: service ? service.companionSpecialty : ""
  readonly property int hunger: service ? service.hunger : (previewHunger >= 0 ? Model.clampPercent(previewHunger) : 20)
  readonly property int happiness: service ? service.happiness : (previewHappiness >= 0 ? Model.clampPercent(previewHappiness) : 85)
  readonly property int health: service ? service.health : (previewHealth >= 0 ? Model.clampPercent(previewHealth) : 100)
  readonly property int poopCount: service ? service.poopCount : 0
  readonly property bool isSick: service ? service.isSick : false
  readonly property bool isDeepSleep: service ? service.isDeepSleep : false
  readonly property int bondLevel: service ? service.bondLevel : 1
  readonly property int bondXp: service ? service.bondXp : 0
  readonly property int bondXpMax: service && service.bondXpMax !== undefined ? (Number(service.bondXpMax) || 100) : 100
  readonly property int bondXpPercent: service && service.bondXpPercent !== undefined ? Model.clampPercent(service.bondXpPercent) : 0
  readonly property string bondTitle: service ? service.bondTitle : ""
  readonly property int ageDays: service ? service.ageDays : 0
  readonly property int ageHours: service && service.ageHours !== undefined ? (Number(service.ageHours) || 0) : 0
  readonly property int recoveries: service && service.recoveries !== undefined ? (Number(service.recoveries) || 0) : 0
  readonly property string rarityStars: service && service.rarityStars ? service.rarityStars : "★"
  readonly property var nextMilestones: service && Array.isArray(service.nextMilestones) ? service.nextMilestones : []
  readonly property bool favorite: service ? service.favorite : false
  readonly property bool needsAttention: service ? service.needsAttention : previewNeedsAttention
  readonly property var attentionReasons: service ? service.attentionReasons : (previewNeedsAttention ? ["hungry"] : [])
  property int previewCareAlertCount: 0
  readonly property var careAlerts: service && Array.isArray(service.careAlerts) ? service.careAlerts : []
  readonly property int careAlertCount: service ? careAlerts.length : Math.max(0, previewCareAlertCount)
  readonly property bool careAlertUrgent: careAlerts.some(function(a) { return a && a.urgent === true })
  readonly property real selfCareMs: service ? (Number(service.selfCareMs) || 0) : 0
  readonly property real caretakerMs: service ? (Number(service.caretakerMs) || 0) : 0
  readonly property var companionStats: service ? service.companionStats : ({})
  readonly property var spriteFrames: {
    if (service) return service.spriteFrames
    if (Array.isArray(previewSprite)) return [previewSprite]
    if (typeof previewSprite === "string" && previewSprite !== "") return [previewSprite.split("\n")]
    return [["   /\\_/\\   ", "  ( o.o )  ", "   > ^ <   "]]
  }
  readonly property string mood: service && service.mood ? service.mood : "okay"
  readonly property var joyFrames: service && service.joyFrames ? service.joyFrames : []
  readonly property string reactionText: service ? service.reactionText : Model.plainText(previewReaction, 240)
  readonly property bool hasAnomaly: service ? service.hasAnomaly : previewHasAnomaly
  readonly property var anomaly: service ? service.anomaly : (previewHasAnomaly ? ({
    id: "preview-anomaly",
    rarity: "rare",
    message: "A shimmering data packet drifts nearby.",
    previewLines: ["+75 pts", "+15 Bond XP"]
  }) : null)
  readonly property int globalPoints: service ? service.globalPoints : Math.max(0, previewPoints)
  readonly property int lifetimePoints: service ? (Number(service.lifetimePoints) || 0) : Math.max(0, previewPoints)
  readonly property int loginStreak: service ? service.loginStreak : 1
  readonly property bool tamagotchiMode: service ? service.tamagotchiMode : true
  readonly property bool overlayVisible: service ? service.overlayVisible : false
  readonly property bool notificationsEnabled: service ? service.notificationsEnabled : true
  readonly property string activeEventName: service ? service.activeEventName : ""
  readonly property string activeEventBadge: service ? service.activeEventBadge : ""
  readonly property bool ollamaWarm: service ? service.ollamaWarm : false

  readonly property color foreground: bar ? bar.foreground : Commons.Color.popups.text
  readonly property var semPalette: Model.semanticPalette(Commons.Color.popups.background, {
    background: Commons.Color.popups.background,
    foreground: foreground,
    muted: Commons.Color.muted,
    accent: Commons.Color.accent,
    warning: Commons.Color.warning,
    urgent: bar ? bar.urgent : Commons.Color.urgent
  })
  // Theme colors, nudged only where they would be unreadable as text
  readonly property color accent: semPalette.accent
  readonly property color warning: semPalette.warning
  readonly property color urgent: semPalette.urgent
  readonly property color dim: semPalette.dim

  readonly property color shopAmber: semPalette.gold
  readonly property color registryViolet: semPalette.violet
  readonly property color terminalGreen: semPalette.green
  readonly property bool isEmergency: root.hasCompanion && (root.isDeepSleep || root.isSick)

  readonly property color sectionAccent: {
    if (root.activeTab === 0 && root.isEmergency) return root.urgent
    if (root.activeTab === 3) return root.shopSubSection === "wardrobe" ? root.registryViolet : root.shopAmber
    if (root.activeTab === 4) return root.registryViolet
    return root.accent
  }

  readonly property string activeSectionTitle: {
    if (root.page === "log") return i18nStrings.t("header.sectionLog")
    if (root.page === "settings") return i18nStrings.t("header.sectionSettings")
    if (root.page === "help") return i18nStrings.t("header.sectionHelp")
    if (root.page === "thanks") return i18nStrings.t("header.sectionThanks")
    if (root.page === "phone") return i18nStrings.t("header.sectionPhone")
    if (root.activeTab === 0) return i18nStrings.t(root.isEmergency ? "header.sectionEmergency" : "header.sectionDiagnostics")
    if (root.activeTab === 1) return i18nStrings.t("header.sectionNeural")
    if (root.activeTab === 2) return i18nStrings.t("header.sectionCollection")
    if (root.activeTab === 3) return i18nStrings.t(root.shopSubSection === "wardrobe" ? "header.sectionMods" : "header.sectionRequisition")
    if (root.activeTab === 4) return i18nStrings.t("header.sectionRegistry")
    return i18nStrings.t("header.sectionArcade")
  }

  function togglePage(name) {
    root.page = root.page === name ? "" : name
  }

  readonly property bool linkLost: root.daemonState === "offline" || root.daemonState === "error"

  // Also closes an open page when the tab is already the active one
  function openTab(idx) {
    root.page = ""
    root.activeTab = idx
  }

  property bool textInputActive: false
  property bool _pendingFocusTalkInput: false
  // Tab asked for by openPanelToTab (e.g. the pet window's Talk button),
  // kept until the panel closes so the startup mini boot can hand back to
  // it instead of snapping to Info when it finishes.
  property int _requestedTab: -1
  property bool _requestedTalkFocus: false
  property bool _miniBootRunning: false

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  Commons.Translations {
    id: i18nStrings
    directory: Qt.resolvedUrl("i18n")
  }

  Connections {
    target: root.service
    function onPanelTabRequested(tabIndex, focusInput) {
      var clamped = Math.max(0, Math.min(5, Math.floor(Number(tabIndex) || 0)))
      root.activeTab = clamped
      root._requestedTab = clamped
      root._requestedTalkFocus = focusInput === true && clamped === 1
      if (focusInput === true && clamped === 1) {
        root._pendingFocusTalkInput = true
        if (root.panelOpen) {
          Qt.callLater(function() {
            if (root.panelOpen && root._pendingFocusTalkInput && root.activeTab === 1 && panel.loadedContent && typeof panel.loadedContent.focusTalkInput === "function") {
              root._pendingFocusTalkInput = false
              panel.loadedContent.focusTalkInput()
            }
          })
        }
      } else {
        root._pendingFocusTalkInput = false
      }
    }
  }

  onOpenedChanged: {
    if (opened) {
      if (service && service.daemonState !== "connected") service.refresh()
      Qt.callLater(function() {
        if (root._pendingFocusTalkInput && root.activeTab === 1) {
          Qt.callLater(function() {
            if (root.panelOpen && root._pendingFocusTalkInput && root.activeTab === 1 && panel.loadedContent && typeof panel.loadedContent.focusTalkInput === "function") {
              root._pendingFocusTalkInput = false
              panel.loadedContent.focusTalkInput()
            }
          })
        } else if (panel.loadedContent) {
          if (typeof panel.loadedContent.restoreFocus === "function") panel.loadedContent.restoreFocus()
          else panel.loadedContent.forceActiveFocus()
        }
      })
    } else {
      root._pendingFocusTalkInput = false
      root.page = ""
      root._requestedTab = -1
      root._requestedTalkFocus = false
      root._miniBootRunning = false
    }
  }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: Model.moodIcon(root.mood, root.daemonState === "error" || root.daemonState === "offline", root.hasAnomaly)
    active: root.needsAttention || root.hasAnomaly || root.careAlertCount > 0
    tooltipText: root.daemonState === "error" || root.daemonState === "offline" ? i18nStrings.t("bar.offline") : Model.buildTooltip(
      root.companionName,
      root.companionSpecies,
      root.hunger,
      root.happiness,
      root.health,
      false,
      i18nStrings.t("bar.tooltipIdle"),
      {
        hunger: i18nStrings.t("bar.tooltipHunger"),
        mood: i18nStrings.t("bar.tooltipMood"),
        hp: i18nStrings.t("bar.tooltipHp"),
        state: i18nStrings.t(Model.moodKey(root.mood)),
        extra: [
          root.hasAnomaly ? i18nStrings.t("bar.anomaly") : "",
          root.careAlertCount > 0 ? i18nStrings.tn("bar.others", root.careAlertCount).arg(root.careAlertCount) : ""
        ].filter(function(s) { return s !== "" }).join(" · ")
      }
    )
    onPressed: function(mouseButton) {
      if (mouseButton === Qt.RightButton) {
        if (root.service) root.service.toggleOverlay()
      } else if (mouseButton === Qt.MiddleButton) {
        if (root.service) root.service.pet()
      } else {
        root.toggle()
      }
    }
  }

  // Badge: how many off-screen pets need attention
  Rectangle {
    id: careBadge
    visible: root.careAlertCount > 0
    anchors.top: button.top
    anchors.right: button.right
    width: Math.max(height, careBadgeText.implicitWidth + Style.space(4))
    height: careBadgeText.implicitHeight
    radius: height / 2
    color: root.careAlertUrgent ? root.urgent : root.warning
    z: 2

    PlainText {
      id: careBadgeText
      anchors.centerIn: parent
      text: root.careAlertCount > 9 ? "9+" : String(root.careAlertCount)
      color: Commons.Color.popups.background
      font.pixelSize: Style.font.caption
      font.bold: true
    }
  }

  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.panelOpen
    focusTarget: panel.loadedContent
    contentWidth: panel.fittedContentWidth(Style.space(760))
    contentHeight: panel.fittedContentHeight(panel.loadedContentHeight, Style.space(696))

    content: PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      implicitHeight: mainColumn.implicitHeight

      blocked: root.textInputActive

      Binding {
        target: root
        property: "textInputActive"
        value: talkTab.textInputActive || rosterTab.textInputActive || settingsView.textInputActive || sequenceOverlay.textInputActive
      }

      function evaluateSequenceTrigger() {
        if (!root.panelOpen || sequenceOverlay.active) return
        if (root.daemonState !== "connected") return
        if (root.service && root.service.pendingHatchType !== "") {
          sequenceOverlay.startHatchSequence(root.service.pendingHatchType, false)
          return
        }
        if (!root.hasCompanion) {
          sequenceOverlay.startSync()
          return
        }
        if (!root.startupBootPlayed && root.service && root.service.prefs.bootAnimation === false) root.startupBootPlayed = true
        if (!root.startupBootPlayed) {
          root.startupBootPlayed = true
          root._miniBootRunning = true
          sequenceOverlay.startMiniBoot()
        }
      }

      Connections {
        target: root
        function onPanelOpenChanged() {
          if (root.panelOpen) Qt.callLater(keyCatcher.evaluateSequenceTrigger)
        }
        function onDaemonStateChanged() {
          if (root.panelOpen && root.daemonState === "connected") Qt.callLater(keyCatcher.evaluateSequenceTrigger)
        }
        function onHasCompanionChanged() {
          if (root.panelOpen && !root.hasCompanion && root.daemonState === "connected" && !sequenceOverlay.active) {
            Qt.callLater(keyCatcher.evaluateSequenceTrigger)
          }
        }
      }

      Connections {
        target: root.service
        function onEggPurchasedForHatch(eggType) {
          root.activeTab = 0
          sequenceOverlay.startHatchSequence(eggType, false)
        }
        function onCompanionHatched(comp) {
          if (sequenceOverlay.mode === "boot_full") {
            sequenceOverlay.beginIntroduction()
          }
        }
      }

      // Reopening mid-sequence (e.g. after Esc on the intro name form) must
      // hand focus back to the overlay: this catcher is blocked while a
      // sequence is active, so focusing it would leave the keyboard dead.
      function restoreFocus() {
        if (sequenceOverlay.active) sequenceOverlay.restoreFocus()
        else keyCatcher.forceActiveFocus()
      }

      function focusTalkInput() {
        if (!sequenceOverlay.active && typeof talkTab.focusInput === "function") talkTab.focusInput()
      }

      onActiveFocusChanged: {
        if (activeFocus && root._pendingFocusTalkInput && root.activeTab === 1) {
          root._pendingFocusTalkInput = false
          Qt.callLater(keyCatcher.focusTalkInput)
        }
      }

      Component.onCompleted: {
        Qt.callLater(keyCatcher.evaluateSequenceTrigger)
        if (root._pendingFocusTalkInput && root.activeTab === 1) {
          Qt.callLater(function() {
            Qt.callLater(function() {
              if (root.panelOpen && root._pendingFocusTalkInput && root.activeTab === 1) {
                root._pendingFocusTalkInput = false
                keyCatcher.focusTalkInput()
              }
            })
          })
        }
      }

      Binding {
        target: root
        property: "shopSubSection"
        value: shopTab.section
      }

      onCloseRequested: if (root.page !== "") root.page = ""; else root.close()
      onTabRequested: function(direction) { root.switchPanel(direction) }
      onMoveRequested: function(dx, dy) {
        if (root.page !== "") {
          tabFlick.contentY = Math.max(0, Math.min(Math.max(0, tabFlick.contentHeight - tabFlick.height),
            tabFlick.contentY + dy * Style.space(40)))
          return
        }
        if (root.activeTab === 2) {
          if (dx !== 0) rosterTab.switchSection(dx)
          else if (dy !== 0 && typeof rosterTab.moveSelection === "function") rosterTab.moveSelection(dy)
        } else if (root.activeTab === 3) {
          if (dx !== 0 && typeof shopTab.switchSection === "function") shopTab.switchSection(dx)
          else if (dy !== 0 && typeof shopTab.moveSelection === "function") shopTab.moveSelection(dy)
        } else if (root.activeTab === 4) {
          if (dx !== 0 && typeof registryTab.switchCategory === "function") registryTab.switchCategory(dx)
          else if (dy !== 0 && typeof registryTab.moveSelection === "function") registryTab.moveSelection(dy)
        } else if (root.activeTab === 5) {
          if (dy !== 0 && typeof arcadeTab.moveSelection === "function") arcadeTab.moveSelection(dy)
        }
      }
      onActivateRequested: function() {
        if (root.page !== "") return
        if (root.activeTab === 1) {
          keyCatcher.focusTalkInput()
        } else if (root.activeTab === 2) {
          if (typeof rosterTab.activateSelected === "function") rosterTab.activateSelected()
        } else if (root.activeTab === 3) {
          if (typeof shopTab.activateSelected === "function") shopTab.activateSelected()
        } else if (root.activeTab === 5) {
          if (typeof arcadeTab.launchSelected === "function") arcadeTab.launchSelected()
        }
      }
      onDeleteRequested: {
        if (root.service && root.hasCompanion) {
          root.service.clean()
        }
      }
      onTextKey: function(t) {
        if (t >= "1" && t <= "6") { root.openTab(Number(t) - 1); return }
        if (t === "l" || t === "L") { root.togglePage("log"); return }
        if (t === "s" || t === "S") { root.togglePage("settings"); return }
        if (t === "?") { root.togglePage("help"); return }
        if (t === "/" && root.activeTab === 1) {
          keyCatcher.focusTalkInput()
          return
        }
        if (t === "a" || t === "A") { root.openTab(5); return }
        if (!root.service) return
        // Care hotkeys come from the shared care-action list (F/P/X/M today)
        var care = Model.careActionForKey(root.service.careActions, t)
        if (care) { root.service.careAction(care.id); return }
        if (t === "c" || t === "C") root.service.cycle()
        else if (t === "g" || t === "G") root.service.toggleMode()
        else if (t === "o" || t === "O") root.service.toggleOverlay()
        else if (t === "r" || t === "R") root.service.refresh()
      }

      Column {
        id: mainColumn
        width: parent.width
        spacing: Style.space(8)

        // ── GACHON DYNAMICS R&D HEADER ─────────────────────────────
        Row {
          id: headerRow
          width: parent.width
          spacing: Style.space(10)

          // Retro-bordered GACH()N DYNAMICS logo plaque with offset tinted shadow
          Item {
            id: logoPlaque
            width: Style.space(180)
            height: Style.space(48)

            // Offset retro shadow strip
            Rectangle {
              x: LayoutMirroring.enabled ? 0 : Style.space(4)
              y: Style.space(4)
              width: parent.width - Style.space(4)
              height: parent.height - Style.space(4)
              radius: 0
              color: Util.alpha(root.sectionAccent, 0.22)
            }

            Rectangle {
              x: LayoutMirroring.enabled ? Style.space(4) : 0
              y: 0
              width: parent.width - Style.space(4)
              height: parent.height - Style.space(4)
              radius: 0
              color: Util.alpha(Commons.Color.popups.background, 0.96)
              border.width: 1
              border.color: Util.alpha(root.sectionAccent, 0.85)

              Column {
                anchors.centerIn: parent
                spacing: Style.space(1)

                // Half-block GACH()N wordmark (art, not copy: never translated)
                PlainText {
                  anchors.horizontalCenter: parent.horizontalCenter
                  LayoutMirroring.enabled: false
                  horizontalAlignment: Text.AlignLeft
                  text: Model.brandLogoText()
                  color: root.sectionAccent
                  font.pixelSize: Math.round(Style.font.caption * 0.9)
                  lineHeight: 1.0
                  Accessible.name: i18nStrings.t("header.brandLine1")
                }

                PlainText {
                  anchors.horizontalCenter: parent.horizontalCenter
                  text: i18nStrings.t("header.brandLine2")
                  color: Util.alpha(root.sectionAccent, 0.85)
                  font.pixelSize: Style.font.caption
                  font.bold: true
                }
              }
            }
          }

          // Center terminal telemetry box
          Rectangle {
            id: telemetryBox
            width: parent.width - logoPlaque.width - headerControls.width - Style.space(20)
            height: Style.space(48)
            radius: 0
            color: Util.alpha(root.sectionAccent, 0.05)
            border.width: 1
            border.color: Util.alpha(root.sectionAccent, 0.5)

            Column {
              anchors.fill: parent
              anchors.margins: Style.space(6)
              spacing: Style.space(3)

              Row {
                width: parent.width
                spacing: Style.space(10)

                PlainText {
                  text: i18nStrings.t("header.secCert")
                  color: root.dim
                  font.pixelSize: Style.font.caption
                }

                PlainText {
                  text: i18nStrings.t(root.linkLost ? "header.linkLost"
                    : (root.ollamaWarm ? "header.ollamaOnline" : "header.ollamaStandby"))
                  color: root.linkLost ? root.urgent : (root.ollamaWarm ? root.terminalGreen : root.dim)
                  font.pixelSize: Style.font.caption
                  font.bold: root.ollamaWarm
                  elide: Text.ElideRight
                }
              }

              PlainText {
                width: parent.width
                text: i18nStrings.t("header.sectionBanner").arg(root.activeSectionTitle)
                color: root.sectionAccent
                font.pixelSize: Style.font.bodySmall
                font.bold: true
                elide: Text.ElideRight
              }
            }
          }

          // Right quick utility buttons: Desktop Pet + Refresh
          Row {
            id: headerControls
            anchors.verticalCenter: parent.verticalCenter
            spacing: Style.space(4)

            Button {
              text: i18nStrings.t("header.overlayBtn")
              tooltipText: i18nStrings.t("shortcut.overlay")
              foreground: root.overlayVisible ? root.sectionAccent : root.foreground
              accent: root.sectionAccent
              selected: root.overlayVisible
              bordered: true
              fontSize: Style.font.caption
              horizontalPadding: Style.space(8)
              verticalPadding: Style.space(5)
              onClicked: if (root.service) root.service.toggleOverlay()
            }

            Button {
              readonly property int unseen: root.service ? (root.service.unseenAlerts || 0) : 0
              text: unseen > 0 ? i18nStrings.t("header.logBtnCount").arg(unseen > 9 ? "9+" : unseen) : i18nStrings.t("header.logBtn")
              tooltipText: i18nStrings.t("shortcut.log")
              foreground: unseen > 0 ? root.warning : root.foreground
              accent: root.sectionAccent
              selected: root.page === "log"
              bordered: true
              fontSize: Style.font.caption
              horizontalPadding: Style.space(8)
              verticalPadding: Style.space(5)
              onClicked: root.togglePage("log")
            }

            Button {
              text: i18nStrings.t("header.settingsBtn")
              tooltipText: i18nStrings.t("shortcut.settings")
              selected: root.page === "settings"
              foreground: root.foreground
              accent: root.sectionAccent
              bordered: true
              fontSize: Style.font.caption
              horizontalPadding: Style.space(8)
              verticalPadding: Style.space(5)
              onClicked: root.togglePage("settings")
            }
          }
        }

        // ── DOUBLE-BORDERED RETRO TERMINAL OUTER FRAME ─────────────
        Rectangle {
          id: outerFrame
          width: parent.width
          implicitHeight: frameColumn.implicitHeight + Style.space(16)
          radius: 0
          color: Util.alpha(root.foreground, 0.02)
          border.width: 1
          border.color: Util.alpha(root.sectionAccent, 0.78)

          // Inner line of double border
          Rectangle {
            anchors.fill: parent
            anchors.margins: 2
            radius: 0
            color: "transparent"
            border.width: 1
            border.color: Util.alpha(root.sectionAccent, 0.34)
          }

          Column {
            id: frameColumn
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.margins: Style.space(8)
            spacing: Style.space(8)

            // 6 Retro-Bordered Tabs
            Row {
              id: tabStrip
              width: parent.width
              spacing: Style.space(5)
              property real tabW: Math.floor((width - spacing * 5) / 6)

              Repeater {
                model: [
                  { idx: 0, key: "tab.companion" },
                  { idx: 1, key: "tab.talk" },
                  { idx: 2, key: "tab.roster" },
                  { idx: 3, key: "tab.shop" },
                  { idx: 4, key: "tab.registry" },
                  { idx: 5, key: "tab.arcade" }
                ]

                Rectangle {
                  id: tabBox
                  required property var modelData
                  readonly property bool isActive: root.activeTab === modelData.idx
                  readonly property bool isHovered: tabMouse.containsMouse
                  readonly property color tabAccent: {
                    if (modelData.idx === 3) return root.shopSubSection === "wardrobe" ? root.registryViolet : root.shopAmber
                    if (modelData.idx === 4) return root.registryViolet
                    if (modelData.idx === 0 && root.isEmergency) return root.urgent
                    return root.accent
                  }

                  width: tabStrip.tabW
                  height: Style.space(28)
                  radius: 0
                  color: isActive
                    ? Util.alpha(tabAccent, 0.16)
                    : (isHovered ? Util.alpha(tabAccent, 0.09) : Util.alpha(root.foreground, 0.03))
                  border.width: 1
                  border.color: isActive
                    ? tabAccent
                    : (isHovered ? Util.alpha(tabAccent, 0.65) : Util.alpha(root.foreground, 0.22))

                  Behavior on color { ColorAnimation { duration: Style.duration(120) } }
                  Behavior on border.color { ColorAnimation { duration: Style.duration(120) } }

                  PlainText {
                    anchors.centerIn: parent
                    width: parent.width - Style.space(6)
                    horizontalAlignment: Text.AlignHCenter
                    text: i18nStrings.t(tabBox.modelData.key)
                    color: tabBox.isActive ? tabBox.tabAccent : (tabBox.isHovered ? root.foreground : root.dim)
                    font.pixelSize: Style.font.caption
                    font.bold: tabBox.isActive
                    elide: Text.ElideRight

                    Behavior on color { ColorAnimation { duration: Style.duration(120) } }
                  }

                  MouseArea {
                    id: tabMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.openTab(tabBox.modelData.idx)
                  }
                }
              }
            }

            // Inner terminal frame wrapping active tab content
            Rectangle {
              id: innerFrame
              width: parent.width
              height: Style.space(482)
              radius: Style.space(2)
              color: Util.alpha(Commons.Color.popups.background, 0.45)
              border.width: 1
              border.color: Util.alpha(root.sectionAccent, 0.52)

              SequenceOverlay {
                id: sequenceOverlay
                anchors.fill: parent
                anchors.margins: Style.space(2)
                visible: active
                z: 5
                service: root.service
                strings: i18nStrings
                panelOpen: root.panelOpen
                foreground: root.foreground
                accent: root.accent
                warning: root.warning
                urgent: root.urgent
                semPalette: root.semPalette
                dim: root.dim
                onCloseRequested: root.close()
                onHatchTriggered: function(eggType) {
                  if (root.service) root.service.hatchEgg(eggType)
                }
                onSequenceFinished: {
                  root.startupBootPlayed = true
                  var wasMiniBoot = root._miniBootRunning
                  root._miniBootRunning = false
                  // The startup boot is cosmetic: return to the tab the
                  // panel was opened for (Talk -> Neural). Hatch/sync/intro
                  // sequences still land on Info to show the new companion.
                  if (wasMiniBoot && root._requestedTab >= 0) {
                    root.activeTab = root._requestedTab
                  } else {
                    root.activeTab = 0
                  }
                  keyCatcher.forceActiveFocus()
                  if (wasMiniBoot && root._requestedTalkFocus && root.activeTab === 1) {
                    root._requestedTalkFocus = false
                    Qt.callLater(keyCatcher.focusTalkInput)
                  }
                  // Another paid egg may be waiting its turn
                  if (root.service && root.service.pendingHatchType !== "") Qt.callLater(keyCatcher.evaluateSequenceTrigger)
                }
              }

              Flickable {
                id: tabFlick
                visible: !sequenceOverlay.active
                anchors.fill: parent
                anchors.margins: Style.space(8)
                contentWidth: width
                contentHeight: tabContent.implicitHeight
                clip: true
                boundsBehavior: Flickable.StopAtBounds
                flickableDirection: Flickable.VerticalFlick
                interactive: contentHeight > height
                ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

                Item {
                  id: tabContent
                  width: tabFlick.width
                  implicitHeight: root.page === "log" ? logView.implicitHeight
                    : root.page === "settings" ? settingsView.implicitHeight
                    : root.page === "help" ? helpView.implicitHeight
                    : root.page === "thanks" ? thanksView.implicitHeight
                    : root.page === "phone" ? phoneView.implicitHeight
                    : root.activeTab === 0 ? companionTab.implicitHeight
                    : (root.activeTab === 1 ? talkTab.implicitHeight
                    : (root.activeTab === 2 ? rosterTab.implicitHeight
                    : (root.activeTab === 3 ? shopTab.implicitHeight
                    : (root.activeTab === 4 ? registryTab.implicitHeight : arcadeTab.implicitHeight))))

                  LogView {
                    id: logView
                    visible: root.page === "log"
                    width: parent.width
                    service: root.service
                    strings: i18nStrings
                    entries: root.service ? root.service.alertLog : []
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    dim: root.dim
                    goldColor: root.shopAmber
                    onCloseRequested: root.page = ""
                  }

                  SettingsView {
                    id: settingsView
                    visible: root.page === "settings"
                    width: parent.width
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    dim: root.dim
                    goodGreen: root.terminalGreen
                    onCloseRequested: root.page = ""
                    onReleaseInputFocus: keyCatcher.forceActiveFocus()
                    onThanksRequested: root.page = "thanks"
                    onPhoneRequested: root.page = "phone"
                  }

                  PhoneView {
                    id: phoneView
                    visible: root.page === "phone"
                    panelOpen: root.panelOpen
                    width: parent.width
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    dim: root.dim
                    goodGreen: root.terminalGreen
                    onCloseRequested: root.page = "settings"
                  }

                  HelpView {
                    id: helpView
                    visible: root.page === "help"
                    width: parent.width
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    dim: root.dim
                    onCloseRequested: root.page = ""
                    onThanksRequested: root.page = "thanks"
                  }

                  ThanksView {
                    id: thanksView
                    visible: root.page === "thanks"
                    width: parent.width
                    service: root.service
                    strings: i18nStrings
                    frames: root.hasCompanion ? root.spriteFrames : []
                    joyFrames: root.joyFrames
                    mood: companionTab.mood
                    sem: root.semPalette
                    foreground: root.foreground
                    accent: root.sectionAccent
                    dim: root.dim
                    onCloseRequested: root.page = ""
                  }

                  CompanionTab {
                    id: companionTab
                    visible: root.page === "" && root.activeTab === 0
                    width: parent.width
                    fillHeight: tabFlick.height
                    service: root.service
                    strings: i18nStrings
                    panelOpen: root.panelOpen
                    daemonState: root.daemonState
                    lastError: root.lastError
                    actionStatus: root.actionStatus
                    hasCompanion: root.hasCompanion
                    companionIndex: root.companionIndex
                    companionName: root.companionName
                    companionSpecies: root.companionSpecies
                    companionRarity: root.companionRarity
                    companionDiamondTier: root.companionDiamondTier
                    companionShiny: root.companionShiny
                    companionPersonality: root.companionPersonality
                    companionSpecialty: root.companionSpecialty
                    hunger: root.hunger
                    happiness: root.happiness
                    health: root.health
                    poopCount: root.poopCount
                    isSick: root.isSick
                    isDeepSleep: root.isDeepSleep
                    bondLevel: root.bondLevel
                    bondXp: root.bondXp
                    bondXpMax: root.bondXpMax
                    bondXpPercent: root.bondXpPercent
                    bondTitle: root.bondTitle
                    ageDays: root.ageDays
                    ageHours: root.ageHours
                    recoveries: root.recoveries
                    rarityStars: root.rarityStars
                    nextMilestones: root.nextMilestones
                    favorite: root.favorite
                    needsAttention: root.needsAttention
                    attentionReasons: root.attentionReasons
                    careAlerts: root.careAlerts
                    awaySummary: root.service ? root.service.awaySummary : null
                    selfCareMs: root.selfCareMs
                    caretakerMs: root.caretakerMs
                    companionStats: root.companionStats
                    spriteFrames: root.spriteFrames
                    joyFrames: root.joyFrames
                    mood: root.mood
                    reactionText: root.reactionText
                    hasAnomaly: root.hasAnomaly
                    anomaly: root.anomaly
                    globalPoints: root.globalPoints
                    lifetimePoints: root.lifetimePoints
                    loginStreak: root.loginStreak
                    tamagotchiMode: root.tamagotchiMode
                    overlayVisible: root.overlayVisible
                    notificationsEnabled: root.notificationsEnabled
                    activeEventName: root.activeEventName
                    activeEventBadge: root.activeEventBadge
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    semPalette: root.semPalette
                    dim: root.dim
                    onRequestTalkTab: {
                      root.activeTab = 1
                      Qt.callLater(keyCatcher.focusTalkInput)
                    }
                  }

                  TalkTab {
                    id: talkTab
                    visible: root.page === "" && root.activeTab === 1
                    width: parent.width
                    fillHeight: tabFlick.height
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    semPalette: root.semPalette
                    dim: root.dim
                    onReleaseInputFocus: keyCatcher.forceActiveFocus()
                  }

                  RosterTab {
                    id: rosterTab
                    visible: root.page === "" && root.activeTab === 2
                    width: parent.width
                    fillHeight: tabFlick.height
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    semPalette: root.semPalette
                    dim: root.dim
                    onReleaseInputFocus: keyCatcher.forceActiveFocus()
                  }

                  ShopWardrobeTab {
                    id: shopTab
                    visible: root.page === "" && root.activeTab === 3
                    width: parent.width
                    fillHeight: tabFlick.height
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    semPalette: root.semPalette
                    dim: root.dim
                  }

                  RegistryTab {
                    id: registryTab
                    visible: root.page === "" && root.activeTab === 4
                    width: parent.width
                    fillHeight: tabFlick.height
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    semPalette: root.semPalette
                    dim: root.dim
                  }

                  ArcadeTab {
                    id: arcadeTab
                    visible: root.page === "" && root.activeTab === 5
                    width: parent.width
                    fillHeight: tabFlick.height
                    service: root.service
                    strings: i18nStrings
                    foreground: root.foreground
                    accent: root.sectionAccent
                    warning: root.warning
                    urgent: root.urgent
                    semPalette: root.semPalette
                    dim: root.dim
                    onLaunchGameRequested: function(gameId) {
                      root.close()
                      if (root.service) root.service.launchArcade(gameId)
                    }
                  }
                }
              }
            }
          }
        }

        // ── GACHON DYNAMICS OS FOOTER ──────────────────────────────
        Column {
          width: parent.width
          spacing: Style.space(3)

          // Fixed-height transient status / error row (always present to prevent panel bounce)
          Item {
            id: statusRow
            width: parent.width
            height: Style.space(18)

            readonly property bool hasStatus: root.actionStatus !== "" || root.lastError !== ""
            readonly property string liveText: root.actionStatus !== "" ? root.actionStatus : root.lastError
            readonly property bool liveIsError: root.lastError !== "" && root.actionStatus === ""
            property string _cachedText: ""
            property bool _cachedIsError: false

            onLiveTextChanged: {
              if (liveText !== "") {
                _cachedText = liveText
                _cachedIsError = liveIsError
              }
            }

            Component.onCompleted: {
              if (liveText !== "") {
                _cachedText = liveText
                _cachedIsError = liveIsError
              }
            }

            PlainText {
              anchors.verticalCenter: parent.verticalCenter
              width: parent.width
              text: statusRow.hasStatus ? statusRow.liveText : statusRow._cachedText
              color: (statusRow.hasStatus ? statusRow.liveIsError : statusRow._cachedIsError)
                ? root.urgent
                : root.sectionAccent
              font.pixelSize: Style.font.caption
              font.bold: true
              elide: Text.ElideRight
              opacity: statusRow.hasStatus ? 1.0 : 0.0

              Behavior on opacity {
                NumberAnimation { duration: Style.duration(150); easing.type: Easing.OutCubic }
              }
            }
          }

          Rectangle {
            width: parent.width
            height: Style.space(20)
            radius: 0
            color: Util.alpha(root.isEmergency || root.linkLost ? root.urgent : root.sectionAccent, 0.08)
            border.width: 1
            border.color: Util.alpha(root.isEmergency || root.linkLost ? root.urgent : root.sectionAccent, 0.35)

            FontMetrics {
              id: footerMetrics
              font.family: Style.font.family
              font.pixelSize: Style.font.caption
              font.bold: true
            }

            PlainText {
              anchors.centerIn: parent
              width: parent.width - Style.space(12)
              horizontalAlignment: Text.AlignHCenter
              // Full-width ══╡ status ╞══ rule so the footer spans the frame
              text: Model.fillRule(
                i18nStrings.t(root.linkLost ? "footer.statusLost" : (root.isEmergency ? "footer.statusEmergency" : "footer.statusStable"))
                  .arg(Model.plainText(root.playerName, 24).toUpperCase()),
                Math.floor(width / Math.max(1, footerMetrics.advanceWidth("M"))) - 1)
              color: root.isEmergency || root.linkLost ? root.urgent : root.sectionAccent
              font.pixelSize: Style.font.caption
              font.bold: true
              elide: Text.ElideRight
            }
          }

          Button {
            visible: root.linkLost
            anchors.horizontalCenter: parent.horizontalCenter
            text: i18nStrings.t("footer.reconnect")
            foreground: root.foreground
            accent: root.urgent
            selected: true
            bordered: true
            fontSize: Style.font.caption
            verticalPadding: Style.space(1)
            onClicked: if (root.service) root.service.refresh()
          }

          PlainText {
            visible: !root.linkLost
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            // The keys that do something on the page being shown
            text: i18nStrings.t(root.page !== "" ? "footer.hints.page" : "footer.hints." + root.activeTab)
            color: root.dim
            font.pixelSize: Style.font.caption
            elide: Text.ElideRight
          }
        }
      }
    }
  }
}
