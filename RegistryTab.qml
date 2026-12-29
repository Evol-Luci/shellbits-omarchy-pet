import QtQuick
import QtQuick.Controls
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Column {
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

  property int selectedCatIdx: 0
  property int selectedItemIdx: 0
  property string statusFilter: "all" // all | open | done

  readonly property color goldColor: sem.gold
  readonly property color violetColor: sem.violet
  readonly property color cyanColor: sem.cyan
  readonly property color goodGreen: sem.green

  readonly property var categories: {
    var all = service && Array.isArray(service.achievementCategories) ? service.achievementCategories : []
    if (all.length === 0) return all
    var closest = service && Array.isArray(service.closestGoals) ? service.closestGoals : []
    return [{ id: "closest", label: tr("registry.closest"), items: closest, closest: true }].concat(all)
  }
  readonly property bool showingClosest: !!activeCategory && activeCategory.closest === true
  readonly property int totalDone: service && service.achievementsDone !== undefined ? Math.max(0, Math.round(Number(service.achievementsDone) || 0)) : 0
  readonly property int totalCount: service && service.achievementsTotal !== undefined ? Math.max(0, Math.round(Number(service.achievementsTotal) || 0)) : 0
  readonly property int totalPercent: service && service.achievementsPercent !== undefined ? Model.clampPercent(service.achievementsPercent) : 0

  readonly property var activeCategory: {
    if (categories.length === 0) return null
    var idx = Math.max(0, Math.min(selectedCatIdx, categories.length - 1))
    return categories[idx]
  }
  readonly property var categoryItems: activeCategory && Array.isArray(activeCategory.items) ? activeCategory.items : []
  readonly property var filteredItems: {
    if (!Array.isArray(categoryItems) || categoryItems.length === 0) return []
    // Section numbers are assigned over the unfiltered category so a
    // section keeps the same [0xNN] index under ALL / OPEN / DONE.
    var out = []
    var sectionIndex = -1
    var lastSec = ""
    var lastShownSec = null
    for (var i = 0; i < categoryItems.length; i++) {
      var it = categoryItems[i]
      if (!it) continue
      var sec = Model.plainText(it.section || "", 40).toUpperCase()
      if (sec !== "" && sec !== lastSec) {
        sectionIndex += 1
        lastSec = sec
      }
      var done = it.done === true
      if (statusFilter === "open" && done) continue
      if (statusFilter === "done" && !done) continue
      var isNewSec = !showingClosest && sec !== "" && sec !== lastShownSec
      lastShownSec = sec
      out.push({
        item: it,
        secName: sec,
        showSecHeader: isNewSec,
        sectionNumber: Math.max(0, sectionIndex)
      })
    }
    return out
  }
  readonly property var selectedItem: {
    if (filteredItems.length === 0) return null
    var idx = Math.max(0, Math.min(selectedItemIdx, filteredItems.length - 1))
    return filteredItems[idx].item
  }

  readonly property string totalBarStr: fmtBlockBar(totalPercent, 16)
  readonly property int selCur: Math.max(0, Math.round(Number(selectedItem ? selectedItem.cur : 0) || 0))
  readonly property int selMax: Math.max(1, Math.round(Number(selectedItem ? selectedItem.max : 1) || 1))
  readonly property bool selDone: !!selectedItem && selectedItem.done === true
  readonly property int selDisplayCur: selDone && selCur >= selMax ? selMax : selCur
  readonly property int selPct: selDone ? 100 : Model.clampPercent((selCur / selMax) * 100.0)
  readonly property int selRemaining: selDone ? 0 : Math.max(0, selMax - selCur)
  readonly property string selBarStr: fmtBlockBar(selPct, 24)

  spacing: Style.space(8)

  onFilteredItemsChanged: {
    if (filteredItems.length === 0) {
      selectedItemIdx = 0
    } else if (selectedItemIdx >= filteredItems.length) {
      selectedItemIdx = filteredItems.length - 1
    }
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

  function fmtCompactCount(cur, max, done) {
    if (done && cur >= max) return "✓"
    if (max >= 10000 && typeof Model.formatCompactPoints === "function") {
      return Model.formatCompactPoints(cur) + "/" + Model.formatCompactPoints(max)
    }
    return Commons.I18n.formatNumber(cur) + "/" + Commons.I18n.formatNumber(max)
  }

  function ensureSelectedVisible() {
    if (!achFlick || filteredItems.length === 0) return
    var idx = Math.max(0, Math.min(selectedItemIdx, filteredItems.length - 1))
    var rowItem = achRepeater.itemAt(idx)
    if (!rowItem) return
    var topY = rowItem.y
    var botY = rowItem.y + rowItem.height
    if (topY < achFlick.contentY) {
      achFlick.contentY = Math.max(0, topY)
    } else if (botY > achFlick.contentY + achFlick.height) {
      achFlick.contentY = Math.max(0, botY - achFlick.height)
    }
  }

  function switchCategory(dx) {
    if (categories.length === 0 || dx === 0) return
    var total = categories.length
    selectedCatIdx = (selectedCatIdx + (dx > 0 ? 1 : -1) + total) % total
    selectedItemIdx = 0
    if (achFlick) achFlick.contentY = 0
  }

  function moveSelection(dy) {
    if (filteredItems.length === 0 || dy === 0) return
    var total = filteredItems.length
    var cur = Math.max(0, Math.min(selectedItemIdx, total - 1))
    selectedItemIdx = (cur + (dy > 0 ? 1 : -1) + total) % total
    Qt.callLater(ensureSelectedVisible)
  }

  // ── HEADER PROGRESS BAR + FILTER PILLS + 4 CATEGORY SUB-TABS ─────
  Column {
    id: regHeaderBlock
    width: parent.width
    spacing: Style.space(5)

    // Line 1: REGISTRY  X/N  [████████░░░░░░]  Y%     [ALL] [OPEN] [DONE]
    Row {
      width: parent.width
      spacing: Style.space(8)

      PlainText {
        id: regHeaderLbl
        anchors.verticalCenter: parent.verticalCenter
        text: root.tr("registry.header")
          .arg(Commons.I18n.formatNumber(root.totalDone))
          .arg(Commons.I18n.formatNumber(root.totalCount))
        color: root.goldColor
        font.pixelSize: Style.font.bodySmall
        font.bold: true
      }

      Row {
        id: regBarRow
        anchors.verticalCenter: parent.verticalCenter
        spacing: 0
        PlainText {
          text: "["
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
        }
        PlainText {
          text: root.totalBarStr.replace(/░/g, "")
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
        }
        PlainText {
          text: root.totalBarStr.replace(/█/g, "")
          color: Util.alpha(root.goldColor, 0.25)
          font.pixelSize: Style.font.bodySmall
        }
        PlainText {
          text: "]"
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
        }
      }

      PlainText {
        id: regPctLbl
        anchors.verticalCenter: parent.verticalCenter
        text: root.tr("registry.percent").arg(Commons.I18n.formatNumber(root.totalPercent))
        color: root.goldColor
        font.pixelSize: Style.font.bodySmall
        font.bold: true
      }

      Item {
        width: Math.max(Style.space(4), parent.width - regHeaderLbl.implicitWidth - regBarRow.implicitWidth - regPctLbl.implicitWidth - filterRow.implicitWidth - Style.space(32))
        height: 1
      }

      // Compact ALL / OPEN / DONE filter pills
      Row {
        id: filterRow
        anchors.verticalCenter: parent.verticalCenter
        spacing: Style.space(4)

        Repeater {
          model: [
            { id: "all", label: root.tr("registry.filterAll") },
            { id: "open", label: root.tr("registry.filterOpen") },
            { id: "done", label: root.tr("registry.filterDone") }
          ]

          Rectangle {
            id: fltPill
            required property var modelData
            readonly property bool isSel: root.statusFilter === modelData.id
            readonly property bool isHov: fltMouse.containsMouse

            width: fltLbl.implicitWidth + Style.space(10)
            height: Style.space(20)
            radius: 0
            color: isSel
              ? Util.alpha(root.cyanColor, 0.18)
              : (isHov ? Util.alpha(root.cyanColor, 0.08) : Util.alpha(root.foreground, 0.03))
            border.width: 1
            border.color: isSel
              ? root.cyanColor
              : (isHov ? Util.alpha(root.cyanColor, 0.6) : Util.alpha(root.foreground, 0.2))

            Behavior on color { ColorAnimation { duration: Style.duration(100) } }

            PlainText {
              id: fltLbl
              anchors.centerIn: parent
              text: fltPill.modelData.label
              color: fltPill.isSel ? root.cyanColor : (fltPill.isHov ? root.foreground : root.dim)
              font.pixelSize: Style.font.caption
              font.bold: fltPill.isSel
            }

            MouseArea {
              id: fltMouse
              anchors.fill: parent
              hoverEnabled: true
              cursorShape: Qt.PointingHandCursor
              onClicked: {
                root.statusFilter = fltPill.modelData.id
                root.selectedItemIdx = 0
                if (achFlick) achFlick.contentY = 0
              }
            }
          }
        }
      }
    }

    // Line 2: 4 Clickable Category Sub-Tabs
    Flow {
      width: parent.width
      spacing: Style.space(6)

      Repeater {
        model: root.categories

        Rectangle {
          id: catChip
          required property var modelData
          required property int index
          readonly property bool isSel: index === root.selectedCatIdx
          readonly property bool isHov: catMouse.containsMouse

          width: catLbl.implicitWidth + Style.space(14)
          height: Style.space(22)
          radius: 0
          color: isSel
            ? Util.alpha(root.goldColor, 0.16)
            : (isHov ? Util.alpha(root.goldColor, 0.08) : Util.alpha(root.foreground, 0.03))
          border.width: 1
          border.color: isSel
            ? root.goldColor
            : (isHov ? Util.alpha(root.goldColor, 0.6) : Util.alpha(root.foreground, 0.2))

          Behavior on color { ColorAnimation { duration: Style.duration(100) } }

          PlainText {
            id: catLbl
            anchors.centerIn: parent
            font.pixelSize: Style.font.caption
            font.bold: catChip.isSel
            color: catChip.isSel ? root.goldColor : (catChip.isHov ? root.foreground : root.dim)
            text: catChip.modelData && catChip.modelData.closest === true ? catChip.modelData.label : root.tr("registry.catTab")
              .arg(Model.plainText(catChip.modelData ? (catChip.modelData.label || catChip.modelData.id || "") : "", 20).toUpperCase())
              .arg(Commons.I18n.formatNumber(Math.max(0, Math.round(Number(catChip.modelData ? catChip.modelData.done : 0) || 0))))
              .arg(Commons.I18n.formatNumber(Math.max(0, Math.round(Number(catChip.modelData ? catChip.modelData.total : 0) || 0))))
          }

          MouseArea {
            id: catMouse
            anchors.fill: parent
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onClicked: {
              root.selectedCatIdx = catChip.index
              root.selectedItemIdx = 0
              if (achFlick) achFlick.contentY = 0
            }
          }
        }
      }

      PlainText {
        visible: root.categories.length > 1
        height: Style.space(22)
        verticalAlignment: Text.AlignVCenter
        text: root.tr("shop.navHint")
        color: root.dim
        font.pixelSize: Style.font.caption
      }
    }
  }

  // ── 2-PANE MASTER-DETAIL REGISTRY VIEW ───────────────────────────
  Row {
    width: parent.width
    height: Math.max(Style.space(396), root.fillHeight - regHeaderBlock.height - root.spacing)
    spacing: Style.space(10)

    // Left: Sectioned scrollable achievement list
    Rectangle {
      width: Style.space(320)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.55)
      border.width: 1
      border.color: Util.alpha(root.cyanColor, 0.65)

      PlainText {
        visible: root.filteredItems.length === 0
        anchors.centerIn: parent
        width: parent.width - Style.space(16)
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.WordWrap
        text: root.showingClosest && root.statusFilter !== "done"
          ? root.tr("registry.closestEmpty")
          : (root.categoryItems.length === 0 && !root.showingClosest ? root.tr("registry.empty") : root.tr("registry.filterEmpty"))
        color: root.dim
        font.pixelSize: Style.font.caption
      }

      Flickable {
        id: achFlick
        visible: root.filteredItems.length > 0
        anchors.fill: parent
        anchors.margins: Style.space(7)
        contentWidth: width
        contentHeight: achListCol.implicitHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds
        ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

        Column {
          id: achListCol
          width: parent.width - Style.space(6)
          spacing: Style.space(2)

          Repeater {
            id: achRepeater
            model: root.filteredItems

            Column {
              id: achEntry
              required property var modelData
              required property int index
              readonly property var itemObj: modelData ? modelData.item : null
              readonly property string secName: modelData ? (modelData.secName || "") : ""
              readonly property bool showSecHeader: !!(modelData && modelData.showSecHeader === true)
              readonly property int sectionNumber: modelData && modelData.sectionNumber !== undefined ? Number(modelData.sectionNumber) : 0
              readonly property bool isSel: index === root.selectedItemIdx
              readonly property bool isDone: !!(itemObj && itemObj.done === true)
              readonly property int itemCur: Math.max(0, Math.round(Number(itemObj ? itemObj.cur : 0) || 0))
              readonly property int itemMax: Math.max(1, Math.round(Number(itemObj ? itemObj.max : 1) || 1))

              width: achListCol.width
              spacing: Style.space(2)

              // Section header [0xNN] SECTION_NAME (sequential unique section index)
              PlainText {
                visible: achEntry.showSecHeader
                width: parent.width
                topPadding: achEntry.index > 0 ? Style.space(6) : 0
                bottomPadding: Style.space(2)
                text: root.fmtHexIndex(achEntry.sectionNumber) + " " + achEntry.secName
                color: root.dim
                font.pixelSize: Style.font.caption
                font.bold: true
                elide: Text.ElideRight
              }

              ListRow {
                height: Style.space(22)
                lead: achEntry.isDone ? "[✓]" : "[ ]"
                title: Model.plainText(achEntry.itemObj ? (achEntry.itemObj.title || "") : "", 36).toUpperCase()
                meta: achEntry.itemMax > 1 ? root.fmtCompactCount(achEntry.itemCur, achEntry.itemMax, achEntry.isDone) : " "
                selected: achEntry.isSel
                done: achEntry.isDone
                tone: root.violetColor
                doneColor: root.goodGreen
                foreground: root.foreground
                dim: root.dim
                onClicked: root.selectedItemIdx = achEntry.index
              }
            }
          }
        }
      }
    }

    // Right: Achievement Detail Inspector
    Rectangle {
      width: parent.width - Style.space(320) - Style.space(10)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.5)
      border.width: 1
      border.color: Util.alpha(root.foreground, 0.25)

      Column {
        id: regDetailCol
        visible: !!root.selectedItem
        anchors.fill: parent
        anchors.margins: Style.space(12)
        spacing: Style.space(10)

        // Title (green ✓ if done, gold otherwise)
        PlainText {
          width: parent.width
          text: (root.selDone ? "✓ " : "") + Model.plainText(root.selectedItem ? (root.selectedItem.title || "") : "", 48).toUpperCase()
          color: root.selDone ? root.goodGreen : root.goldColor
          font.pixelSize: Style.font.subtitle
          font.bold: true
          wrapMode: Text.WordWrap
        }

        // Where the goal lives, in the mixed list
        PlainText {
          visible: root.showingClosest
          width: parent.width
          text: root.showingClosest && root.selectedItem
            ? Model.plainText(root.selectedItem.category, 24) + " / " + Model.plainText(root.selectedItem.section, 40)
            : ""
          color: root.dim
          font.pixelSize: Style.font.caption
          font.bold: true
          elide: Text.ElideRight
        }

        // Description
        PlainText {
          width: parent.width
          text: Model.plainText(
            root.selectedItem ? (root.selectedItem.longDesc || root.selectedItem.listDesc || "") : "",
            220
          )
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
          font.italic: true
          wrapMode: Text.WordWrap
        }

        // 24-Block Progress Bar + X / Y (Z%)
        Column {
          width: parent.width
          spacing: Style.space(4)

          Row {
            spacing: 0
            PlainText {
              text: "["
              color: root.selDone ? root.goodGreen : root.cyanColor
              font.pixelSize: Style.font.bodySmall
            }
            PlainText {
              text: root.selBarStr.replace(/░/g, "")
              color: root.selDone ? root.goodGreen : root.cyanColor
              font.pixelSize: Style.font.bodySmall
            }
            PlainText {
              text: root.selBarStr.replace(/█/g, "")
              color: Util.alpha(root.cyanColor, 0.22)
              font.pixelSize: Style.font.bodySmall
            }
            PlainText {
              text: "]"
              color: root.selDone ? root.goodGreen : root.cyanColor
              font.pixelSize: Style.font.bodySmall
            }
          }

          PlainText {
            color: root.foreground
            font.pixelSize: Style.font.caption
            font.bold: true
            text: root.tr("registry.progressLine")
              .arg(Commons.I18n.formatNumber(root.selDisplayCur))
              .arg(Commons.I18n.formatNumber(root.selMax))
              .arg(Commons.I18n.formatNumber(root.selPct))
          }
        }

        // REWARD line
        PlainText {
          visible: !!root.selectedItem && Model.plainText(root.selectedItem.reward || "", 100) !== ""
          width: parent.width
          text: root.tr("registry.rewardLine").arg(Model.plainText(root.selectedItem ? (root.selectedItem.reward || "") : "", 100))
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
          font.bold: true
          wrapMode: Text.WordWrap
        }

        // Remaining / Complete status
        PlainText {
          width: parent.width
          text: root.selDone
            ? root.tr("registry.complete")
            : root.trn("registry.remaining", root.selRemaining).arg(Commons.I18n.formatNumber(root.selRemaining))
          color: root.selDone ? root.goodGreen : root.cyanColor
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        // Trophy (earned) / padlock (open) emblem fills the spare height
        Item {
          id: emblemStage
          readonly property string art: Model.registryEmblem(root.selDone)
          width: parent.width
          height: Math.max(0, regDetailCol.height - y)
          visible: Model.asciiFits(emblemStage.art, width - Style.space(8), height - Style.space(4), Style.font.caption)
          clip: true

          PlainText {
            anchors.centerIn: parent
            LayoutMirroring.enabled: false
            horizontalAlignment: Text.AlignLeft
            text: emblemStage.art
            color: root.selDone ? root.goldColor : Util.alpha(root.cyanColor, 0.55)
            font.pixelSize: Model.spriteFitPx(emblemStage.art, emblemStage.width - Style.space(8),
              emblemStage.height - Style.space(4), Style.font.caption, Style.font.subtitle * 1.4)
            lineHeight: 1.08
          }
        }
      }
    }
  }
}
