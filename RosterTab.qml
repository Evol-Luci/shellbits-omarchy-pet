import QtQuick
import QtQuick.Controls
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Row {
  id: root

  // Height of the tab viewport; panes stretch so the frame never ends half-empty
  property real fillHeight: 0

  property var service: null
  property var strings: null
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

  property string previewMode: "active" // active | species | stamp
  property string section: "units" // units | catalog | bonds
  readonly property var sectionIds: ["units", "catalog", "bonds"]
  property string sortMode: "newest"
  property bool meadowOpen: false
  property string confirmMeadowId: ""
  property int selectedSpeciesIdx: -1
  property int selectedStampIdx: -1
  property int cursorIdx: 0

  readonly property color goldColor: sem.gold
  readonly property color goodGreen: sem.green
  readonly property bool textInputActive: renameInput.activeFocus || searchInput.activeFocus
  readonly property var rosterList: service && Array.isArray(service.roster) ? service.roster : []
  readonly property var meadowList: service && Array.isArray(service.meadow) ? service.meadow : []
  readonly property string searchText: searchInput.text.trim()
  readonly property bool favsOnly: !!service && service.favoritesOnly === true
  readonly property int favoriteCount: {
    var count = 0
    for (var i = 0; i < rosterList.length; i++) {
      if (rosterList[i] && rosterList[i].favorite === true) count++
    }
    return count
  }
  readonly property var displayedRoster: Model.arrangeRoster(meadowOpen ? meadowList : rosterList, {
    favs: favsOnly && favoriteCount > 0 && !meadowOpen,
    sort: sortMode,
    query: searchText
  })
  readonly property var speciesList: service && Array.isArray(service.speciesCatalog) ? service.speciesCatalog : []
  readonly property var stampsList: {
    if (service && Array.isArray(service.stampDetails) && service.stampDetails.length > 0) return service.stampDetails
    if (service && service.achievements && Array.isArray(service.achievements.eventStamps)) {
      var out = []
      for (var i = 0; i < service.achievements.eventStamps.length; i++) {
        var s = Model.plainText(service.achievements.eventStamps[i], 32)
        if (s !== "") out.push({ name: s, icon: "✦", desc: s, how: "" })
      }
      return out
    }
    return []
  }

  readonly property int discoveredSpeciesCount: {
    var count = 0
    for (var i = 0; i < speciesList.length; i++) {
      if (speciesList[i] && speciesList[i].discovered === true) count++
    }
    if (count === 0 && service && service.achievements) {
      return Number(service.achievements.uniqueSpeciesCount) || 0
    }
    return count
  }

  readonly property int totalSpeciesCount: service && service.achievements
    ? (Number(service.achievements.totalSpeciesCount) || speciesList.length) : speciesList.length
  readonly property var lockedSpecies: service && service.achievements && service.achievements.lockedSpecies
    ? service.achievements.lockedSpecies : []
  readonly property int earnedStampCount: {
    var count = 0
    for (var i = 0; i < stampsList.length; i++) if (stampsList[i] && stampsList[i].earned !== false) count++
    return count
  }

  readonly property var selectedSpecies: (selectedSpeciesIdx >= 0 && selectedSpeciesIdx < speciesList.length)
    ? speciesList[selectedSpeciesIdx]
    : null

  readonly property var selectedStamp: (selectedStampIdx >= 0 && selectedStampIdx < stampsList.length)
    ? stampsList[selectedStampIdx]
    : null

  readonly property var themePalette: ({
    background: Commons.Color.popups.background,
    foreground: root.foreground,
    muted: root.dim,
    accent: root.accent,
    warning: root.warning,
    urgent: root.urgent
  })

  readonly property string activeSpriteText: {
    if (!service || !Array.isArray(service.spriteFrames) || service.spriteFrames.length === 0) return ""
    return Model.formatSprite(service.spriteFrames[0])
  }

  readonly property color activeSpriteColor: {
    if (service && typeof Model.personalityColor === "function" && service.companionPersonality !== "") {
      return Model.personalityColor(service.companionPersonality, root.themePalette)
    }
    return Model.rarityColor(service ? service.companionRarity : "common", service ? service.companionDiamondTier : "", root.themePalette)
  }

  readonly property int activeBondPct: service && service.bondXpPercent !== undefined
    ? Model.clampPercent(service.bondXpPercent)
    : 0
  readonly property string activeBondBar: fmtBlockBar(activeBondPct, 20)

  signal releaseInputFocus()

  spacing: Style.space(12)

  onVisibleChanged: {
    if (visible) syncCursorToActive()
  }
  onSectionChanged: showActive()
  onMeadowListChanged: if (meadowList.length === 0) meadowOpen = false
  onSortModeChanged: Qt.callLater(syncCursorToActive)

  Timer {
    interval: 5000
    running: root.confirmMeadowId !== ""
    onTriggered: root.confirmMeadowId = ""
  }

  onDisplayedRosterChanged: {
    if (displayedRoster.length === 0) {
      cursorIdx = 0
    } else if (cursorIdx >= displayedRoster.length) {
      cursorIdx = displayedRoster.length - 1
    }
  }

  function syncCursorToActive() {
    if (displayedRoster.length === 0) {
      cursorIdx = 0
      return
    }
    for (var i = 0; i < displayedRoster.length; i++) {
      if (displayedRoster[i] && displayedRoster[i].isActive === true) {
        cursorIdx = i
        Qt.callLater(ensureRosterCursorVisible)
        return
      }
    }
    cursorIdx = Math.max(0, Math.min(cursorIdx, displayedRoster.length - 1))
  }

  function ensureRosterCursorVisible() {
    if (!rosterFlick || displayedRoster.length === 0) return
    var idx = Math.max(0, Math.min(cursorIdx, displayedRoster.length - 1))
    var rowItem = rosterRepeater.itemAt(idx)
    var step = Style.space(26) + Style.space(3)
    var topY = rowItem ? rowItem.y : (idx * step)
    var botY = rowItem ? (rowItem.y + rowItem.height) : (topY + Style.space(26))
    if (topY < rosterFlick.contentY) {
      rosterFlick.contentY = Math.max(0, topY)
    } else if (botY > rosterFlick.contentY + rosterFlick.height) {
      rosterFlick.contentY = Math.max(0, botY - rosterFlick.height)
    }
  }

  function switchSection(dx) {
    if (dx === 0) return
    var total = sectionIds.length
    section = sectionIds[(sectionIds.indexOf(section) + (dx > 0 ? 1 : -1) + total) % total]
  }

  function showActive() {
    previewMode = "active"
    selectedSpeciesIdx = -1
    selectedStampIdx = -1
  }

  function cycleSort() {
    var modes = Model.ROSTER_SORTS
    sortMode = modes[(modes.indexOf(sortMode) + 1) % modes.length]
  }

  function sendActiveToMeadow() {
    if (!service || !service.hasCompanion) return
    if (confirmMeadowId !== service.companionId) {
      confirmMeadowId = service.companionId
      return
    }
    confirmMeadowId = ""
    service.moveToMeadow(service.companionId, false)
  }

  function moveSelection(dy) {
    if (section === "bonds") { bondsView.moveSelection(dy); return }
    if (section === "catalog") {
      if (speciesList.length === 0 || dy === 0) return
      selectedStampIdx = -1
      previewMode = "species"
      selectedSpeciesIdx = selectedSpeciesIdx < 0
        ? (dy > 0 ? 0 : speciesList.length - 1)
        : (selectedSpeciesIdx + (dy > 0 ? 1 : -1) + speciesList.length) % speciesList.length
      return
    }
    if (displayedRoster.length === 0 || dy === 0) return
    var total = displayedRoster.length
    var cur = Math.max(0, Math.min(cursorIdx, total - 1))
    cursorIdx = (cur + (dy > 0 ? 1 : -1) + total) % total
    Qt.callLater(ensureRosterCursorVisible)
  }

  function activateSelected() {
    if (section === "bonds") { bondsView.invite(); return }
    if (section === "catalog") { showActive(); return }
    if (!root.service || displayedRoster.length === 0) return
    var idx = Math.max(0, Math.min(cursorIdx, displayedRoster.length - 1))
    var item = displayedRoster[idx]
    if (!item) return
    if (meadowOpen) { root.service.moveToMeadow(item.id, true); return }
    root.showActive()
    if (item.id) root.service.selectCompanion(item.id)
    else root.service.selectCompanion(item.index !== undefined ? item.index : idx)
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

  function fmtBlockBar(pct, width) {
    if (typeof Model.blockBar === "function") return Model.blockBar(pct, width)
    var p = Model.clampPercent(pct)
    var w = Math.max(1, Math.floor(Number(width) || 20))
    var filled = Math.round((p / 100.0) * w)
    return "█".repeat(filled) + "░".repeat(Math.max(0, w - filled))
  }

  function submitRename() {
    if (!service || !service.hasCompanion) return
    var nextName = renameInput.text.trim()
    if (nextName === "") return
    service.renameCompanion(nextName)
    renameInput.text = ""
    renameInput.focus = false
    root.releaseInputFocus()
  }

  // ── LEFT LIVE INSPECTOR COLUMN ───────────────────────────────────
  Column {
    id: leftInspector
    width: Style.space(236)
    spacing: Style.space(8)

    // Species Inspector Card
    Rectangle {
      visible: root.previewMode === "species" && !!root.selectedSpecies
      width: parent.width
      implicitHeight: Math.max(Style.space(340), root.fillHeight, speciesInspectCol.implicitHeight + Style.space(20))
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.65)
      border.width: 1
      border.color: Util.alpha(root.accent, 0.6)

      Column {
        id: speciesInspectCol
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.margins: Style.space(10)
        spacing: Style.space(8)

        Rectangle {
          width: parent.width
          height: Style.space(156)
          radius: 0
          color: Util.alpha(root.foreground, 0.03)
          border.width: 1
          border.color: Util.alpha(root.accent, 0.35)

          PlainText {
            anchors.centerIn: parent
            LayoutMirroring.enabled: false
            horizontalAlignment: Text.AlignLeft
            font.pixelSize: Style.font.subtitle
            lineHeight: 1.05
            color: root.selectedSpecies && root.selectedSpecies.discovered ? root.accent : root.dim
            text: root.selectedSpecies && root.selectedSpecies.discovered
              ? Model.formatSprite(Array.isArray(root.selectedSpecies.spritePreview) ? root.selectedSpecies.spritePreview : [root.selectedSpecies.faceGlyph || ""])
              : "  .---.\n /  ?  \\\n|  ???  |\n \\_____/"
          }
        }

        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          font.pixelSize: Style.font.bodySmall
          font.bold: true
          color: root.selectedSpecies && root.selectedSpecies.discovered ? root.foreground : root.dim
          text: root.selectedSpecies && root.selectedSpecies.discovered
            ? Model.plainText(root.selectedSpecies.id || "", 32).toUpperCase()
            : root.tr("roster.uncharted")
        }

        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          font.pixelSize: Style.font.caption
          color: root.goldColor
          text: root.tr("roster.poolLabel").arg(Model.plainText(root.selectedSpecies ? (root.selectedSpecies.pool || "Mystery") : "Mystery", 24))
        }

        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          font.pixelSize: Style.font.caption
          font.bold: true
          color: root.selectedSpecies && root.selectedSpecies.discovered ? root.goodGreen : root.dim
          text: root.tr(root.selectedSpecies && root.selectedSpecies.discovered ? "roster.discoveredBadge" : "roster.undiscoveredBadge")
        }

        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          wrapMode: Text.WordWrap
          font.pixelSize: Style.font.caption
          color: root.accent
          text: Model.plainText(root.selectedSpecies ? (root.selectedSpecies.hint || "") : "", 80)
        }

        Button {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("roster.backToActive")
          foreground: root.foreground
          accent: root.accent
          bordered: true
          fontSize: Style.font.caption
          onClicked: {
            root.previewMode = "active"
            root.selectedSpeciesIdx = -1
          }
        }
      }
    }

    // Stamp Inspector Card
    Rectangle {
      visible: root.previewMode === "stamp" && !!root.selectedStamp
      width: parent.width
      implicitHeight: Math.max(Style.space(340), root.fillHeight, stampInspectCol.implicitHeight + Style.space(20))
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.65)
      border.width: 1
      border.color: Util.alpha(root.goldColor, 0.65)

      Column {
        id: stampInspectCol
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.margins: Style.space(10)
        spacing: Style.space(8)

        Rectangle {
          width: parent.width
          height: Style.space(116)
          radius: 0
          color: Util.alpha(root.goldColor, 0.06)
          border.width: 1
          border.color: Util.alpha(root.goldColor, 0.35)

          PlainText {
            anchors.centerIn: parent
            font.pixelSize: Style.font.subtitle * 2
            color: root.goldColor
            text: Model.plainText(root.selectedStamp ? (root.selectedStamp.icon || "✦") : "✦", 8)
          }
        }

        PlainText {
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          font.pixelSize: Style.font.bodySmall
          font.bold: true
          color: root.goldColor
          text: Model.plainText(root.selectedStamp ? (root.selectedStamp.name || "") : "", 40)
          wrapMode: Text.WordWrap
        }

        PlainText {
          readonly property bool earned: !!root.selectedStamp && root.selectedStamp.earned !== false
          width: parent.width
          horizontalAlignment: Text.AlignHCenter
          font.pixelSize: Style.font.caption
          font.bold: true
          color: earned ? root.goodGreen : root.dim
          text: root.tr(earned ? "roster.stampEarned" : "roster.stampOpen")
        }

        PlainText {
          width: parent.width
          font.pixelSize: Style.font.caption
          color: root.foreground
          wrapMode: Text.WordWrap
          text: Model.plainText(root.selectedStamp ? (root.selectedStamp.desc || "") : "", 160)
        }

        PlainText {
          visible: !!root.selectedStamp && Model.plainText(root.selectedStamp.how || "", 120) !== ""
          width: parent.width
          font.pixelSize: Style.font.caption
          color: root.accent
          wrapMode: Text.WordWrap
          text: root.tr("roster.howToEarn").arg(Model.plainText(root.selectedStamp ? (root.selectedStamp.how || "") : "", 120))
        }

        Button {
          anchors.horizontalCenter: parent.horizontalCenter
          text: root.tr("roster.backToActive")
          foreground: root.foreground
          accent: root.accent
          bordered: true
          fontSize: Style.font.caption
          onClicked: {
            root.previewMode = "active"
            root.selectedStampIdx = -1
          }
        }
      }
    }

    // Active Companion Inspector + Inline Rename
    Column {
      visible: root.previewMode === "active" || (!root.selectedSpecies && !root.selectedStamp)
      width: parent.width
      spacing: Style.space(8)

      Rectangle {
        id: activeStage
        width: parent.width
        // Sprite stage takes whatever the bond bar and rename box leave free
        height: Math.max(Style.space(180), root.fillHeight - activeBondBlock.height
          - renameBox.height - Style.space(8) * 2)
        radius: 0
        color: Util.alpha(Commons.Color.popups.background, 0.65)
        border.width: 1
        border.color: Util.alpha(root.accent, 0.55)

        PlainText {
          anchors.centerIn: parent
          LayoutMirroring.enabled: false
          horizontalAlignment: Text.AlignLeft
          text: root.activeSpriteText
          color: root.activeSpriteColor
          font.pixelSize: Model.spriteFitPx(root.activeSpriteText,
            activeStage.width - Style.space(24), activeStage.height - Style.space(28),
            Style.font.subtitle, Style.font.subtitle * 2)
          lineHeight: 1.08
        }
      }

      // Bond XP bar + LVL readout
      Column {
        id: activeBondBlock
        visible: !!root.service && root.service.hasCompanion
        width: parent.width
        spacing: Style.space(3)

        Row {
          anchors.horizontalCenter: parent.horizontalCenter
          spacing: 0
          PlainText {
            text: root.activeBondBar.replace(/░/g, "")
            color: root.accent
            font.pixelSize: Style.font.bodySmall
          }
          PlainText {
            text: root.activeBondBar.replace(/█/g, "")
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
            .arg(Commons.I18n.formatNumber(root.service ? root.service.bondLevel : 1))
            .arg(Commons.I18n.formatNumber(root.activeBondPct))
        }
      }

      // Inline Rename ShellBit box
      Rectangle {
        id: renameBox
        visible: !!root.service && root.service.hasCompanion
        width: parent.width
        implicitHeight: renameCol.implicitHeight + Style.space(14)
        radius: 0
        color: Util.alpha(root.foreground, 0.03)
        border.width: 1
        border.color: Util.alpha(root.foreground, 0.25)

        Column {
          id: renameCol
          anchors.left: parent.left
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          anchors.margins: Style.space(7)
          spacing: Style.space(5)

          PlainText {
            text: root.tr("roster.renameLabel")
            color: root.accent
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          Row {
            width: parent.width
            spacing: Style.space(4)

            TextField {
              id: renameInput
              width: parent.width - renameBtn.implicitWidth - Style.space(4)
              foreground: root.foreground
              accent: root.accent
              maximumLength: 32
              placeholderText: root.service && root.service.companionName !== ""
                ? root.tr("roster.renamePlaceholder").arg(root.service.companionName)
                : root.tr("roster.renameFallback")
              onAccepted: root.submitRename()
              Keys.onEscapePressed: function(event) {
                renameInput.focus = false
                root.releaseInputFocus()
                event.accepted = true
              }
            }

            Button {
              id: renameBtn
              anchors.verticalCenter: renameInput.verticalCenter
              text: root.tr("roster.renameBtn")
              foreground: root.foreground
              accent: root.accent
              bordered: true
              fontSize: Style.font.caption
              horizontalPadding: Style.space(8)
              verticalPadding: Style.space(4)
              enabled: renameInput.text.trim() !== ""
              opacity: enabled ? 1.0 : 0.45
              onClicked: root.submitRename()
            }
          }

          Button {
            readonly property bool confirming: !!root.service && root.confirmMeadowId !== ""
              && root.confirmMeadowId === root.service.companionId
            visible: root.rosterList.length > 1
            text: root.tr(confirming ? "roster.meadowConfirm" : "roster.meadowSend")
            foreground: confirming ? root.warning : root.dim
            accent: confirming ? root.warning : root.accent
            selected: confirming
            bordered: true
            fontSize: Style.font.caption
            horizontalPadding: Style.space(8)
            verticalPadding: Style.space(3)
            onClicked: root.sendActiveToMeadow()
          }

          PlainText {
            visible: root.confirmMeadowId !== ""
            width: parent.width
            wrapMode: Text.WordWrap
            text: root.tr("roster.meadowNote")
            color: root.dim
            font.pixelSize: Style.font.caption
          }
        }
      }
    }
  }

  // ── RIGHT COLLECTION & ROSTER COLUMN ─────────────────────────────
  Rectangle {
    width: root.width - leftInspector.width - root.spacing
    height: Math.max(Style.space(462), root.fillHeight)
    radius: 0
    color: Util.alpha(Commons.Color.popups.background, 0.5)
    border.width: 1
    border.color: Util.alpha(root.foreground, 0.25)

    Row {
      id: sectionTabs
      x: Style.space(8)
      y: Style.space(8)
      spacing: Style.space(6)

      Repeater {
        model: [{ id: "units", label: "roster.sectionUnits" }, { id: "catalog", label: "roster.sectionCatalog" }, { id: "bonds", label: "roster.sectionBonds" }]

        Button {
          required property var modelData
          text: root.tr(modelData.label)
          foreground: root.section === modelData.id ? root.accent : root.dim
          accent: root.accent
          selected: root.section === modelData.id
          bordered: true
          fontSize: Style.font.caption
          horizontalPadding: Style.space(10)
          verticalPadding: Style.space(3)
          onClicked: root.section = modelData.id
        }
      }

      PlainText {
        anchors.verticalCenter: parent.verticalCenter
        text: root.tr("shop.navHint")
        color: root.dim
        font.pixelSize: Style.font.caption
      }
    }

    BondsView {
      id: bondsView
      visible: root.section === "bonds"
      anchors.fill: parent
      anchors.margins: Style.space(8)
      anchors.topMargin: sectionTabs.height + Style.space(16)
      service: root.service
      strings: root.strings
      foreground: root.foreground
      accent: root.accent
      goldColor: root.goldColor
      goodGreen: root.goodGreen
      dim: root.dim
    }

    Column {
      id: catalogCol
      visible: root.section === "catalog"
      anchors.fill: parent
      anchors.margins: Style.space(8)
      anchors.topMargin: sectionTabs.height + Style.space(16)
      spacing: Style.space(16)

      // SPECIES DISCOVERED (X/N)
      Column {
        id: speciesSection
        width: parent.width
        spacing: Style.space(5)

        SectionHeader {
          title: root.tr("roster.speciesHeader")
            .arg(Commons.I18n.formatNumber(root.discoveredSpeciesCount))
            .arg(Commons.I18n.formatNumber(root.totalSpeciesCount))
          note: root.tr("roster.inspectHint")
          tone: root.accent
          dim: root.dim
        }

        Flow {
          width: parent.width
          spacing: Style.space(4)

          Repeater {
            model: root.speciesList

            Rectangle {
              id: spCell
              required property var modelData
              required property int index
              readonly property bool isDisc: modelData && modelData.discovered === true
              readonly property bool isSel: root.previewMode === "species" && root.selectedSpeciesIdx === index
              readonly property bool isHov: spMouse.containsMouse

              width: spGlyph.implicitWidth + Style.space(10)
              height: Style.space(22)
              radius: 0
              color: isSel
                ? Util.alpha(root.accent, 0.2)
                : (isHov ? Util.alpha(root.accent, 0.08) : "transparent")
              border.width: isSel || isHov ? 1 : 0
              border.color: isSel ? root.accent : Util.alpha(root.accent, 0.45)

              Behavior on color { ColorAnimation { duration: Style.duration(100) } }

              PlainText {
                id: spGlyph
                anchors.centerIn: parent
                font.pixelSize: Style.font.caption
                font.bold: spCell.isDisc || spCell.isSel
                color: spCell.isSel
                  ? root.accent
                  : (spCell.isDisc ? root.accent : (spCell.isHov ? root.foreground : root.dim))
                text: spCell.isSel
                  ? "[" + Model.plainText(spCell.modelData ? (spCell.modelData.faceGlyph || "(??)") : "(??)", 12) + "]"
                  : Model.plainText(spCell.modelData ? (spCell.modelData.faceGlyph || "(??)") : "(??)", 12)
              }

              MouseArea {
                id: spMouse
                anchors.fill: parent
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: {
                  if (spCell.isSel) {
                    root.previewMode = "active"
                    root.selectedSpeciesIdx = -1
                  } else {
                    root.previewMode = "species"
                    root.selectedSpeciesIdx = spCell.index
                    root.selectedStampIdx = -1
                  }
                }
              }
            }
          }
        }
      }

      Column {
        visible: root.lockedSpecies.length > 0
        width: parent.width
        spacing: Style.space(2)

        PlainText {
          text: root.tr("roster.lockedHeader")
          color: root.dim
          font.pixelSize: Style.font.caption
          font.bold: true
        }

        Repeater {
          model: root.lockedSpecies

          PlainText {
            required property var modelData
            text: root.trn("roster.lockedSpecies", Number(modelData.count) || 0)
              .arg(Commons.I18n.formatNumber(Number(modelData.count) || 0))
              .arg(Model.plainText(modelData.egg, 32))
            color: root.dim
            font.pixelSize: Style.font.caption
          }
        }
      }

      // STAMPS COLLECTED (N)
      Column {
        id: stampsSection
        width: parent.width
        spacing: Style.space(4)

        SectionHeader {
          title: root.tr("roster.stampsHeader").arg(Commons.I18n.formatNumber(root.earnedStampCount))
          note: root.stampsList.length > 0 ? root.tr("roster.inspectHint") : ""
          tone: root.accent
          dim: root.dim
        }

        PlainText {
          visible: root.earnedStampCount === 0
          text: root.tr("roster.stampsEmpty")
          color: root.dim
          font.pixelSize: Style.font.caption
        }

        Flow {
          visible: root.stampsList.length > 0
          width: parent.width
          spacing: Style.space(5)

          Repeater {
            model: root.stampsList

            Rectangle {
              id: stChip
              required property var modelData
              required property int index
              readonly property bool isEarned: !!modelData && modelData.earned !== false
              readonly property bool isSel: root.previewMode === "stamp" && root.selectedStampIdx === index
              readonly property bool isHov: stMouse.containsMouse

              width: stLabel.implicitWidth + Style.space(10)
              height: Style.space(24)
              radius: 0
              color: isSel
                ? Util.alpha(root.goldColor, 0.2)
                : (isHov ? Util.alpha(root.goldColor, 0.1) : Util.alpha(root.foreground, 0.04))
              border.width: 1
              border.color: isSel
                ? root.goldColor
                : (isHov ? Util.alpha(root.goldColor, 0.6) : Util.alpha(root.foreground, stChip.isEarned ? 0.35 : 0.12))

              Behavior on color { ColorAnimation { duration: Style.duration(100) } }

              PlainText {
                id: stLabel
                anchors.centerIn: parent
                font.pixelSize: Style.font.caption
                color: stChip.isSel || stChip.isHov ? root.goldColor : (stChip.isEarned ? root.foreground : root.dim)
                opacity: stChip.isEarned || stChip.isSel ? 1 : 0.7
                text: Model.plainText(stChip.modelData ? ((stChip.modelData.icon || "✦") + " " + (stChip.modelData.name || "")) : "", 24)
              }

              MouseArea {
                id: stMouse
                anchors.fill: parent
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: {
                  if (stChip.isSel) {
                    root.previewMode = "active"
                    root.selectedStampIdx = -1
                  } else {
                    root.previewMode = "stamp"
                    root.selectedStampIdx = stChip.index
                    root.selectedSpeciesIdx = -1
                  }
                }
              }
            }
          }
        }
      }
    }

    Column {
      id: rightCol
      visible: root.section === "units"
      anchors.fill: parent
      anchors.margins: Style.space(8)
      anchors.topMargin: sectionTabs.height + Style.space(16)
      spacing: Style.space(8)

      // ROSTER (N) + FAVS ONLY TOGGLE
      Column {
        id: rosterSection
        width: parent.width
        height: rightCol.height
        spacing: Style.space(5)

        Row {
          id: rosterHeaderRow
          width: parent.width
          spacing: Style.space(6)

          PlainText {
            anchors.verticalCenter: parent.verticalCenter
            width: parent.width - (favsBtn.visible ? favsBtn.implicitWidth + Style.space(6) : 0)
              - (meadowBtn.visible ? meadowBtn.implicitWidth + Style.space(6) : 0)
            text: {
              var shown = Commons.I18n.formatNumber(root.displayedRoster.length)
              if (root.meadowOpen) return root.tr("roster.headerMeadow").arg(Commons.I18n.formatNumber(root.meadowList.length))
              var all = Commons.I18n.formatNumber(root.rosterList.length)
              if (root.searchText !== "") return root.tr("roster.headerFound").arg(shown).arg(all)
              if (root.favsOnly && root.favoriteCount > 0) return root.tr("roster.headerFavs").arg(shown).arg(all)
              return root.tr("roster.header").arg(all)
            }
            color: root.favsOnly && root.favoriteCount > 0 ? root.goldColor : root.foreground
            font.pixelSize: Style.font.caption
            font.bold: true
            elide: Text.ElideRight
          }

          Button {
            id: meadowBtn
            visible: root.meadowList.length > 0
            text: root.meadowOpen
              ? root.tr("roster.meadowClose")
              : root.tr("roster.meadowBtn").arg(Commons.I18n.formatNumber(root.meadowList.length))
            foreground: root.meadowOpen ? root.goodGreen : root.foreground
            accent: root.goodGreen
            selected: root.meadowOpen
            bordered: true
            fontSize: Style.font.caption
            horizontalPadding: Style.space(7)
            verticalPadding: Style.space(2)
            onClicked: root.meadowOpen = !root.meadowOpen
          }

          Button {
            id: favsBtn
            visible: !root.meadowOpen
            text: root.tr("roster.favsOnly")
            foreground: root.favsOnly ? root.goldColor : root.foreground
            accent: root.goldColor
            selected: root.favsOnly
            bordered: true
            fontSize: Style.font.caption
            horizontalPadding: Style.space(7)
            verticalPadding: Style.space(2)
            onClicked: if (root.service) root.service.toggleFavsOnly()
          }
        }

        Row {
          id: findRow
          visible: root.rosterList.length > 3 || root.meadowOpen
          width: parent.width
          spacing: Style.space(6)

          TextField {
            id: searchInput
            width: parent.width - sortBtn.implicitWidth - Style.space(6)
            foreground: root.foreground
            accent: root.accent
            maximumLength: 32
            placeholderText: root.tr("roster.searchPlaceholder")
            onTextChanged: root.cursorIdx = 0
            onAccepted: {
              searchInput.focus = false
              root.releaseInputFocus()
            }
            Keys.onEscapePressed: function(event) {
              searchInput.text = ""
              searchInput.focus = false
              root.releaseInputFocus()
              event.accepted = true
            }
          }

          Button {
            id: sortBtn
            anchors.verticalCenter: searchInput.verticalCenter
            text: root.tr("roster.sortBtn").arg(root.tr("roster.sort." + root.sortMode))
            foreground: root.foreground
            accent: root.accent
            bordered: true
            fontSize: Style.font.caption
            horizontalPadding: Style.space(7)
            verticalPadding: Style.space(4)
            onClicked: root.cycleSort()
          }
        }

        PlainText {
          visible: root.displayedRoster.length === 0 && root.searchText !== ""
          width: parent.width
          text: root.tr("roster.searchEmpty").arg(root.searchText)
          color: root.dim
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }

        // Empty roster state
        Column {
          visible: root.rosterList.length === 0
          width: parent.width
          spacing: Style.space(6)

          PlainText {
            width: parent.width
            text: root.tr("roster.empty")
            color: root.dim
            font.pixelSize: Style.font.caption
          }

          Button {
            text: root.tr("hatch.cta")
            foreground: root.foreground
            accent: root.accent
            selected: true
            bordered: true
            fontSize: Style.font.caption
            onClicked: if (root.service) root.service.hatchEgg("mystery")
          }
        }

        // Scrollable hex-indexed compact roster rows
        Flickable {
          id: rosterFlick
          visible: root.displayedRoster.length > 0
          width: parent.width
          height: Math.max(Style.space(56), rosterSection.height - rosterHeaderRow.height - rosterSection.spacing
            - (findRow.visible ? findRow.height + rosterSection.spacing : 0))
          contentWidth: width
          contentHeight: rosterListCol.implicitHeight
          clip: true
          boundsBehavior: Flickable.StopAtBounds
          flickableDirection: Flickable.VerticalFlick
          interactive: contentHeight > height
          ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

          // Incubation-bay watermark fills the space under a short roster
          Column {
            id: incubatorMark
            readonly property string art: Model.incubatorArt()
            readonly property real freeHeight: rosterFlick.height - rosterListCol.implicitHeight - Style.space(12)
            visible: !root.meadowOpen && freeHeight >= implicitHeight
            x: Math.round((rosterFlick.width - width) / 2)
            y: Math.round(rosterListCol.implicitHeight + Style.space(12) + (freeHeight - implicitHeight) / 2)
            spacing: Style.space(6)
            opacity: 0.4

            PlainText {
              anchors.horizontalCenter: parent.horizontalCenter
              LayoutMirroring.enabled: false
              horizontalAlignment: Text.AlignLeft
              text: incubatorMark.art
              color: root.accent
              font.pixelSize: Style.font.bodySmall
              lineHeight: 1.08
            }

            PlainText {
              anchors.horizontalCenter: parent.horizontalCenter
              text: root.tr("roster.incubatorHint")
              color: root.dim
              font.pixelSize: Style.font.caption
              font.bold: true
            }
          }

          Column {
            id: rosterListCol
            width: rosterFlick.width - (rosterFlick.contentHeight > rosterFlick.height ? Style.space(8) : 0)
            spacing: Style.space(3)

            Repeater {
              id: rosterRepeater
              model: root.displayedRoster

              Rectangle {
                id: rRow
                required property var modelData
                required property int index
                readonly property bool isActive: modelData && modelData.isActive === true
                readonly property bool isCursor: index === root.cursorIdx
                readonly property bool isHov: rowMouse.containsMouse || starMouse.containsMouse
                readonly property bool isFav: !!(modelData && modelData.favorite === true)
                readonly property int origIndex: modelData && modelData.index !== undefined ? Number(modelData.index) : index
                readonly property color rColor: Model.rarityColor(
                  modelData ? modelData.rarity : "common",
                  modelData ? modelData.diamondTier : "",
                  root.themePalette
                )

                width: parent.width
                height: Style.space(26)
                radius: 0
                color: isActive
                  ? Util.alpha(root.accent, 0.14)
                  : (isCursor
                    ? Util.alpha(root.accent, 0.10)
                    : (isHov ? Util.alpha(root.accent, 0.06) : Util.alpha(root.foreground, 0.02)))
                border.width: 1
                border.color: isCursor
                  ? root.accent
                  : (isActive
                    ? Util.alpha(root.goodGreen, 0.75)
                    : (isHov ? Util.alpha(root.accent, 0.45) : Util.alpha(root.foreground, 0.14)))

                Behavior on color { ColorAnimation { duration: Style.duration(100) } }

                MouseArea {
                  id: rowMouse
                  anchors.fill: parent
                  z: 1
                  hoverEnabled: true
                  cursorShape: Qt.PointingHandCursor
                  onClicked: {
                    root.cursorIdx = rRow.index
                    if (!root.service || !rRow.modelData) return
                    if (root.meadowOpen) return
                    root.showActive()
                    if (rRow.modelData.id) root.service.selectCompanion(rRow.modelData.id)
                    else root.service.selectCompanion(rRow.origIndex)
                  }
                }

                Row {
                  anchors.left: parent.left
                  anchors.right: starBtn.left
                  anchors.top: parent.top
                  anchors.bottom: parent.bottom
                  anchors.leftMargin: Style.space(6)
                  anchors.rightMargin: Style.space(4)
                  z: 2
                  spacing: Style.space(6)

                  PlainText {
                    id: hexTag
                    anchors.verticalCenter: parent.verticalCenter
                    text: root.fmtHexIndex(rRow.origIndex)
                    color: rRow.isActive ? root.goodGreen : (rRow.isCursor ? root.accent : root.dim)
                    font.pixelSize: Style.font.caption
                    font.bold: rRow.isActive || rRow.isCursor
                  }

                  PlainText {
                    id: ptrTag
                    anchors.verticalCenter: parent.verticalCenter
                    text: rRow.isCursor ? "▶" : (rRow.isActive ? "●" : " ")
                    color: rRow.isActive ? root.goodGreen : root.accent
                    font.pixelSize: Style.font.caption
                    font.bold: true
                  }

                  PlainText {
                    id: faceTag
                    anchors.verticalCenter: parent.verticalCenter
                    text: Model.plainText(rRow.modelData ? (rRow.modelData.faceGlyph || "(· ·)") : "(· ·)", 10)
                    color: rRow.rColor
                    font.pixelSize: Style.font.caption
                    font.bold: true
                  }

                  PlainText {
                    anchors.verticalCenter: parent.verticalCenter
                    width: Math.max(Style.space(40), parent.width - hexTag.implicitWidth - ptrTag.implicitWidth - faceTag.implicitWidth - (careBadge.visible ? careBadge.implicitWidth + Style.space(6) : 0) - Style.space(18))
                    color: rRow.isActive || rRow.isCursor || rRow.isHov ? root.foreground : root.dim
                    font.pixelSize: Style.font.caption
                    font.bold: rRow.isActive || rRow.isCursor
                    elide: Text.ElideRight
                    text: root.tr("roster.rowMeta")
                      .arg(Model.plainText(rRow.modelData ? rRow.modelData.name : "", 24) + (rRow.modelData && rRow.modelData.shiny ? " ✦" : ""))
                      .arg(Model.plainText(rRow.modelData ? rRow.modelData.species : "", 20))
                      .arg(Commons.I18n.formatNumber(Math.max(1, Number(rRow.modelData ? rRow.modelData.bondLevel : 1) || 1)))
                  }

                  PlainText {
                    id: careBadge
                    readonly property bool needs: !!(rRow.modelData && rRow.modelData.needsAttention)
                    readonly property real coverMs: rRow.modelData
                      ? Math.max(Number(rRow.modelData.caretakerMs) || 0, Number(rRow.modelData.selfCareMs) || 0) : 0
                    visible: needs || coverMs > 0
                    anchors.verticalCenter: parent.verticalCenter
                    text: needs ? root.tr("roster.needsCare") : root.tr("roster.coveredFor").arg(Model.formatDurationShort(coverMs))
                    color: needs ? (rRow.modelData && rRow.modelData.urgent ? root.urgent : root.warning) : root.accent
                    font.pixelSize: Style.font.caption
                    font.bold: true
                  }
                }

                // Per-row clickable favorite star (sits above rowMouse at z: 3)
                Rectangle {
                  id: starBtn
                  anchors.right: parent.right
                  anchors.rightMargin: Style.space(4)
                  anchors.verticalCenter: parent.verticalCenter
                  width: root.meadowOpen ? homeTag.implicitWidth + Style.space(12) : Style.space(22)
                  height: Style.space(20)
                  z: 3
                  radius: 0
                  color: starMouse.containsMouse ? Util.alpha(root.goldColor, 0.16) : "transparent"
                  border.width: starMouse.containsMouse ? 1 : 0
                  border.color: Util.alpha(root.goldColor, 0.55)

                  PlainText {
                    id: homeTag
                    anchors.centerIn: parent
                    text: root.meadowOpen ? root.tr("roster.bringHome") : (rRow.isFav ? "★" : "☆")
                    color: rRow.isFav || starMouse.containsMouse ? root.goldColor : root.dim
                    font.pixelSize: Style.font.caption
                    font.bold: rRow.isFav
                  }

                  MouseArea {
                    id: starMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    cursorShape: Qt.PointingHandCursor
                    onClicked: {
                      if (root.service && rRow.modelData && rRow.modelData.id) {
                        if (root.meadowOpen) root.service.moveToMeadow(rRow.modelData.id, true)
                        else root.service.toggleFavorite(rRow.modelData.id)
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
