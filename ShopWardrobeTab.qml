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

  property string section: "shop" // shop | wardrobe
  property int selectedShopIdx: 0
  property int selectedHatIdx: 0
  property string confirmShopId: ""
  property string newHatId: ""

  readonly property color amberColor: sem.gold
  readonly property color violetColor: sem.violet
  readonly property color goodGreen: sem.green

  readonly property var shopList: service && Array.isArray(service.shop) ? service.shop : []
  readonly property var wardrobeList: service && Array.isArray(service.wardrobe) ? service.wardrobe : []
  readonly property int globalPoints: service ? service.globalPoints : 0
  readonly property int unlockedHatsCount: {
    if (service && service.achievements && service.achievements.unlockedHatsCount !== undefined) {
      return Number(service.achievements.unlockedHatsCount) || 0
    }
    var cnt = 0
    for (var i = 0; i < wardrobeList.length; i++) {
      if (wardrobeList[i] && wardrobeList[i].unlocked === true && wardrobeList[i].id !== "none") cnt++
    }
    return cnt
  }
  readonly property int totalHatsCount: {
    if (service && service.achievements && service.achievements.totalHatsCount) {
      return Number(service.achievements.totalHatsCount) || 24
    }
    return wardrobeList.length > 0 ? wardrobeList.length - 1 : 24
  }

  readonly property var selectedShopItem: {
    if (shopList.length === 0) return null
    var idx = Math.max(0, Math.min(selectedShopIdx, shopList.length - 1))
    return shopList[idx]
  }
  readonly property bool selShopUnlocked: !!selectedShopItem && selectedShopItem.unlocked !== false
  readonly property bool selShopOwned: !!selectedShopItem && selectedShopItem.owned === true
  readonly property bool selShopAffordable: !!selectedShopItem && selectedShopItem.affordable === true
  readonly property int selShopCost: Math.max(0, Math.round(Number(selectedShopItem ? selectedShopItem.cost : 0) || 0))
  readonly property string selShopKind: selectedShopItem && selectedShopItem.kind ? String(selectedShopItem.kind).toLowerCase() : "egg"
  readonly property int selShopShort: Math.max(0, selShopCost - globalPoints)
  readonly property string selShopBlock: Model.plainText(selectedShopItem ? (selectedShopItem.blockReason || "") : "", 160)
  readonly property bool selShopReady: selShopUnlocked && !selShopOwned && selShopAffordable && selShopBlock === ""
  readonly property bool confirming: confirmShopId !== "" && confirmShopId === selShopId
  readonly property string selShopId: Model.sanitizeId(selectedShopItem ? selectedShopItem.id : "", 32)

  readonly property var selectedHatItem: {
    if (wardrobeList.length === 0) return null
    var idx = Math.max(0, Math.min(selectedHatIdx, wardrobeList.length - 1))
    return wardrobeList[idx]
  }
  readonly property bool selHatUnlocked: !!selectedHatItem && selectedHatItem.unlocked === true
  readonly property bool selHatEquipped: !!selectedHatItem && selectedHatItem.equipped === true
  readonly property string selHatId: Model.sanitizeId(selectedHatItem ? selectedHatItem.id : "none", 40)
  readonly property string selHatPreviewText: {
    if (!selectedHatItem) return ""
    if (Array.isArray(selectedHatItem.mountedPreview) && selectedHatItem.mountedPreview.length > 0) {
      return Model.formatSprite(selectedHatItem.mountedPreview)
    }
    if (Array.isArray(selectedHatItem.previewLines) && selectedHatItem.previewLines.length > 0) {
      return Model.formatSprite(selectedHatItem.previewLines)
    }
    return ""
  }

  spacing: Style.space(8)

  onSelectedShopIdxChanged: confirmShopId = ""
  onSectionChanged: confirmShopId = ""

  Timer {
    interval: 5000
    running: root.confirmShopId !== ""
    onTriggered: root.confirmShopId = ""
  }

  Connections {
    target: root.service
    ignoreUnknownSignals: true
    // The box opens in the wardrobe, on the hat that was inside
    function onHatUnboxed(hatId) { root.showHat(hatId) }
  }

  function showHat(hatId) {
    for (var i = 0; i < wardrobeList.length; i++) {
      if (!wardrobeList[i] || wardrobeList[i].id !== hatId) continue
      newHatId = hatId
      selectedHatIdx = i
      section = "wardrobe"
      Qt.callLater(ensureHatVisible)
      return
    }
  }

  function shopMeta(item) {
    if (!item) return ""
    if (item.owned === true) return tr("shop.ownedBadge")
    if (item.unlocked !== false) return Commons.I18n.formatNumber(Number(item.cost) || 0)
    var lock = "\u{F033E}"
    return item.lockProgress ? fmtProgress(item.lockProgress) + " " + lock : lock
  }

  function fmtProgress(progress) {
    if (!progress) return ""
    return Model.formatCompactPoints(Number(progress.cur) || 0) + "/" + Model.formatCompactPoints(Number(progress.max) || 0)
  }

  function tr(key) {
    return strings ? strings.t(key) : key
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

  function ensureShopVisible() {
    if (!shopFlick || shopList.length === 0) return
    var idx = Math.max(0, Math.min(selectedShopIdx, shopList.length - 1))
    var rowItem = shopRepeater.itemAt(idx)
    var step = Style.space(26) + Style.space(3)
    var topY = rowItem ? rowItem.y : (idx * step)
    var botY = rowItem ? (rowItem.y + rowItem.height) : (topY + Style.space(26))
    if (topY < shopFlick.contentY) {
      shopFlick.contentY = Math.max(0, topY)
    } else if (botY > shopFlick.contentY + shopFlick.height) {
      shopFlick.contentY = Math.max(0, botY - shopFlick.height)
    }
  }

  function ensureHatVisible() {
    if (!hatFlick || wardrobeList.length === 0) return
    var idx = Math.max(0, Math.min(selectedHatIdx, wardrobeList.length - 1))
    var rowItem = hatRepeater.itemAt(idx)
    var step = Style.space(25) + Style.space(3)
    var topY = rowItem ? rowItem.y : (idx * step)
    var botY = rowItem ? (rowItem.y + rowItem.height) : (topY + Style.space(25))
    if (topY < hatFlick.contentY) {
      hatFlick.contentY = Math.max(0, topY)
    } else if (botY > hatFlick.contentY + hatFlick.height) {
      hatFlick.contentY = Math.max(0, botY - hatFlick.height)
    }
  }

  function switchSection(dx) {
    if (dx === 0) return
    section = (section === "shop") ? "wardrobe" : "shop"
  }

  function moveSelection(dy) {
    if (dy === 0) return
    if (section === "shop") {
      if (shopList.length === 0) return
      var total = shopList.length
      var cur = Math.max(0, Math.min(selectedShopIdx, total - 1))
      selectedShopIdx = (cur + (dy > 0 ? 1 : -1) + total) % total
      Qt.callLater(ensureShopVisible)
    } else {
      if (wardrobeList.length === 0) return
      var totalH = wardrobeList.length
      var curH = Math.max(0, Math.min(selectedHatIdx, totalH - 1))
      selectedHatIdx = (curH + (dy > 0 ? 1 : -1) + totalH) % totalH
      Qt.callLater(ensureHatVisible)
    }
  }

  function purchaseSelectedShopItem() {
    if (!root.service || !root.selShopReady) return
    if (root.selectedShopItem.confirm === true && !root.confirming) {
      root.confirmShopId = root.selShopId
      return
    }
    root.confirmShopId = ""
    if (root.selShopKind === "hat" || root.selShopKind === "hat-box" || root.selShopId === "hat-box" || root.selShopId === "hat") {
      root.service.buyHatBox()
    } else {
      root.service.buyEgg(root.selShopId)
    }
  }

  function activateSelected() {
    if (!root.service) return
    if (section === "shop") {
      purchaseSelectedShopItem()
    } else if (root.selHatUnlocked && !root.selHatEquipped) {
      root.service.equipHat(root.selHatId)
    }
  }

  // ── TOP SUB-TAB BAR + CREDITS ────────────────────────────────────
  Row {
    id: subTabBar
    width: parent.width
    spacing: Style.space(6)

    Rectangle {
      id: shopSubBtn
      readonly property bool isActive: root.section === "shop"
      readonly property bool isHov: shopSubMouse.containsMouse
      width: shopSubLbl.implicitWidth + Style.space(18)
      height: Style.space(26)
      radius: 0
      color: isActive
        ? Util.alpha(root.amberColor, 0.16)
        : (isHov ? Util.alpha(root.amberColor, 0.08) : Util.alpha(root.foreground, 0.03))
      border.width: 1
      border.color: isActive
        ? root.amberColor
        : (isHov ? Util.alpha(root.amberColor, 0.6) : Util.alpha(root.foreground, 0.22))

      Behavior on color { ColorAnimation { duration: Style.duration(120) } }

      PlainText {
        id: shopSubLbl
        anchors.centerIn: parent
        text: root.tr("shop.sectionShop")
        color: shopSubBtn.isActive ? root.amberColor : (shopSubBtn.isHov ? root.foreground : root.dim)
        font.pixelSize: Style.font.caption
        font.bold: shopSubBtn.isActive
      }

      MouseArea {
        id: shopSubMouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: root.section = "shop"
      }
    }

    Rectangle {
      id: modSubBtn
      readonly property bool isActive: root.section === "wardrobe"
      readonly property bool isHov: modSubMouse.containsMouse
      width: modSubLbl.implicitWidth + Style.space(18)
      height: Style.space(26)
      radius: 0
      color: isActive
        ? Util.alpha(root.violetColor, 0.16)
        : (isHov ? Util.alpha(root.violetColor, 0.08) : Util.alpha(root.foreground, 0.03))
      border.width: 1
      border.color: isActive
        ? root.violetColor
        : (isHov ? Util.alpha(root.violetColor, 0.6) : Util.alpha(root.foreground, 0.22))

      Behavior on color { ColorAnimation { duration: Style.duration(120) } }

      PlainText {
        id: modSubLbl
        anchors.centerIn: parent
        text: root.tr("shop.sectionWardrobe")
          .arg(Commons.I18n.formatNumber(root.unlockedHatsCount))
          .arg(Commons.I18n.formatNumber(root.totalHatsCount))
        color: modSubBtn.isActive ? root.violetColor : (modSubBtn.isHov ? root.foreground : root.dim)
        font.pixelSize: Style.font.caption
        font.bold: modSubBtn.isActive
      }

      MouseArea {
        id: modSubMouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: root.section = "wardrobe"
      }
    }

    PlainText {
      id: navHintTxt
      anchors.verticalCenter: parent.verticalCenter
      text: root.tr("shop.navHint")
      color: root.dim
      font.pixelSize: Style.font.caption
    }

    Item {
      width: Math.max(Style.space(4), parent.width - shopSubBtn.width - modSubBtn.width - navHintTxt.implicitWidth - creditsTxt.implicitWidth - Style.space(24))
      height: 1
    }

    PlainText {
      id: creditsTxt
      anchors.verticalCenter: parent.verticalCenter
      text: root.tr("shop.creditsHeader").arg(Commons.I18n.formatNumber(root.globalPoints))
      color: root.amberColor
      font.pixelSize: Style.font.bodySmall
      font.bold: true
    }
  }

  // ── SHOP MODE: 2-PANE REQUISITION CATALOG ────────────────────────
  Row {
    visible: root.section === "shop"
    width: parent.width
    height: Math.max(Style.space(422), root.fillHeight - subTabBar.height - root.spacing)
    spacing: Style.space(10)

    // Left: [ AVAILABLE_PACKETS ] hex list
    Rectangle {
      width: Style.space(280)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.55)
      border.width: 1
      border.color: Util.alpha(root.amberColor, 0.65)

      Column {
        anchors.fill: parent
        anchors.margins: Style.space(8)
        spacing: Style.space(6)

        SectionHeader {
          title: root.tr("shop.packetsHeader")
          tone: root.amberColor
        }

        PlainText {
          visible: root.shopList.length === 0
          width: parent.width
          text: root.tr("shop.empty")
          color: root.dim
          font.pixelSize: Style.font.caption
        }

        Flickable {
          id: shopFlick
          visible: root.shopList.length > 0
          width: parent.width
          height: parent.height - Style.space(22)
          contentWidth: width
          contentHeight: shopListCol.implicitHeight
          clip: true
          boundsBehavior: Flickable.StopAtBounds
          ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

          Column {
            id: shopListCol
            width: parent.width - Style.space(4)
            spacing: Style.space(3)

            Repeater {
              id: shopRepeater
              model: root.shopList

              Column {
                id: pktEntry
                required property var modelData
                required property int index
                readonly property string group: Model.plainText(modelData ? modelData.group : "", 24)
                readonly property bool startsGroup: group !== ""
                  && (index === 0 || group !== root.shopList[index - 1].group)

                width: shopListCol.width

                PlainText {
                  visible: pktEntry.startsGroup
                  topPadding: pktEntry.index > 0 ? Style.space(5) : 0
                  bottomPadding: Style.space(3)
                  text: pktEntry.group
                  color: root.dim
                  font.pixelSize: Style.font.caption
                  font.bold: true
                }

                ListRow {
                  readonly property var pkt: pktEntry.modelData
                  height: Style.space(23)
                  lead: root.fmtHexIndex(pktEntry.index)
                  title: Model.plainText(pkt ? pkt.name : "", 36)
                  selected: pktEntry.index === root.selectedShopIdx
                  done: !!pkt && pkt.owned === true
                  locked: !done && !!pkt && pkt.unlocked === false
                  meta: root.shopMeta(pkt)
                  metaColor: done ? root.goodGreen : (!locked && pkt && pkt.affordable === true ? root.amberColor : root.dim)
                  tone: root.amberColor
                  doneColor: root.goodGreen
                  foreground: root.foreground
                  dim: root.dim
                  onClicked: root.selectedShopIdx = pktEntry.index
                }
              }
            }
          }
        }
      }
    }

    // Right: Packet Inspector
    Rectangle {
      width: parent.width - Style.space(280) - Style.space(10)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.5)
      border.width: 1
      border.color: Util.alpha(root.foreground, 0.25)

      Column {
        id: shopDetailCol
        visible: !!root.selectedShopItem
        anchors.fill: parent
        anchors.margins: Style.space(12)
        spacing: Style.space(10)

        Column {
          width: parent.width
          spacing: Style.space(3)

          PlainText {
            width: parent.width
            text: root.selShopOwned
              ? (Model.plainText(root.selectedShopItem ? root.selectedShopItem.name : "", 40) + " [" + root.tr("shop.ownedBadge") + "]")
              : (root.selShopUnlocked
                ? Model.plainText(root.selectedShopItem ? root.selectedShopItem.name : "", 48)
                : (Model.plainText(root.selectedShopItem ? root.selectedShopItem.name : "", 40) + " [" + root.tr("shop.locked") + "]"))
            color: root.selShopOwned ? root.goodGreen : (root.selShopUnlocked ? root.amberColor : root.dim)
            font.pixelSize: Style.font.subtitle
            font.bold: true
            elide: Text.ElideRight
          }

          PlainText {
            width: parent.width
            color: root.selShopOwned ? root.goodGreen : root.amberColor
            font.pixelSize: Style.font.caption
            font.bold: true
            text: root.fmtDotLeader(
              root.tr("shop.creditCost"),
              root.tr("shop.crUnit").arg(Commons.I18n.formatNumber(root.selShopCost)),
              36
            )
          }
        }

        PlainText {
          width: parent.width
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
          wrapMode: Text.WordWrap
          text: Model.plainText(root.selectedShopItem ? (root.selectedShopItem.description || "") : "", 220)
        }

        // What can be inside, and how likely
        Column {
          visible: oddsRepeater.count > 0
          width: parent.width
          spacing: Style.space(3)

          Repeater {
            id: oddsRepeater
            model: root.selectedShopItem ? (root.selectedShopItem.odds || []) : []

            PlainText {
              required property var modelData
              width: parent.width
              text: "• " + Model.plainText(modelData, 140)
              color: root.dim
              font.pixelSize: Style.font.caption
              wrapMode: Text.WordWrap
            }
          }
        }

        // Lock reason notice (hidden for already-owned items)
        Rectangle {
          visible: !root.selShopOwned && (!root.selShopUnlocked || root.selShopBlock !== "")
          width: parent.width
          implicitHeight: lockTxt.implicitHeight + Style.space(10)
          radius: 0
          color: Util.alpha(root.warning, 0.1)
          border.width: 1
          border.color: root.warning

          PlainText {
            id: lockTxt
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.margins: Style.space(6)
            color: root.warning
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
            text: {
              if (root.selShopUnlocked) return root.selShopBlock
              var reason = Model.plainText(root.selectedShopItem ? (root.selectedShopItem.lockReason || "") : "", 180)
              if (reason === "") return root.tr("shop.locked")
              var progress = root.selectedShopItem.lockProgress
              return progress ? root.tr("shop.lockProgress").arg(reason).arg(root.fmtProgress(progress)) : reason
            }
          }
        }

        // YOUR_ALLOCATION block
        Column {
          width: parent.width
          spacing: Style.space(3)

          PlainText {
            text: root.tr("shop.yourAllocation")
            color: root.dim
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            width: parent.width
            color: root.selShopAffordable ? root.goodGreen : root.urgent
            font.pixelSize: Style.font.caption
            font.bold: true
            text: root.fmtDotLeader(
              root.tr("shop.creditsAvailable"),
              root.tr("shop.crUnit").arg(Commons.I18n.formatNumber(root.globalPoints)),
              36
            )
          }

          PlainText {
            visible: root.selShopReady
            width: parent.width
            color: root.confirming ? root.warning : root.dim
            font.pixelSize: Style.font.caption
            font.bold: root.confirming
            text: root.fmtDotLeader(
              root.tr("shop.creditsAfter"),
              root.tr("shop.crUnit").arg(Commons.I18n.formatNumber(root.globalPoints - root.selShopCost)),
              36
            )
          }
        }

        Item {
          width: 1
          height: Style.space(8)
        }

        Button {
          text: root.selShopOwned
            ? root.tr("shop.ownedBtn")
            : (!root.selShopUnlocked
              ? root.tr("shop.locked")
              : (root.selShopBlock !== ""
                ? root.tr("shop.notNeeded")
                : (!root.selShopAffordable
                  ? root.tr("shop.needMore").arg(Commons.I18n.formatNumber(root.selShopShort))
                  : root.tr(root.confirming ? "shop.confirmBtn" : "shop.requisitionBtn"))))
          foreground: root.selShopOwned
            ? root.goodGreen
            : (root.confirming ? root.warning : (root.selShopReady ? root.amberColor : root.dim))
          accent: root.selShopOwned ? root.goodGreen : (root.confirming ? root.warning : root.amberColor)
          selected: root.selShopOwned || root.selShopReady
          bordered: true
          fontSize: Style.font.bodySmall
          horizontalPadding: Style.space(14)
          verticalPadding: Style.space(6)
          enabled: !!root.service && root.selShopReady
          opacity: root.selShopOwned ? 0.85 : (enabled ? 1.0 : 0.45)
          onClicked: root.purchaseSelectedShopItem()
        }

        // Item art fills the inspector's spare height
        Item {
          id: shopArtStage
          readonly property string art: Model.shopArt(root.selectedShopItem ? root.selectedShopItem.id : "",
            root.selectedShopItem ? root.selectedShopItem.kind : "")
          width: parent.width
          height: Math.max(0, shopDetailCol.height - y)
          visible: Model.asciiFits(shopArtStage.art, width - Style.space(8), height - Style.space(4), Style.font.caption)
          clip: true

          PlainText {
            anchors.centerIn: parent
            LayoutMirroring.enabled: false
            horizontalAlignment: Text.AlignLeft
            text: shopArtStage.art
            color: root.selShopOwned ? root.goodGreen : (root.selShopUnlocked ? root.amberColor : root.dim)
            opacity: 0.85
            font.pixelSize: Model.spriteFitPx(shopArtStage.art, shopArtStage.width - Style.space(8),
              shopArtStage.height - Style.space(4), Style.font.caption, Style.font.subtitle * 1.4)
            lineHeight: 1.08
          }
        }
      }
    }
  }

  // ── WARDROBE MODE: 2-PANE MOD STORAGE BAY ────────────────────────
  Row {
    visible: root.section === "wardrobe"
    width: parent.width
    height: Math.max(Style.space(422), root.fillHeight - subTabBar.height - root.spacing)
    spacing: Style.space(10)

    // Left: [ HARDWARE_MODULES ] hex list of all 25 hats
    Rectangle {
      width: Style.space(260)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.55)
      border.width: 1
      border.color: Util.alpha(root.violetColor, 0.65)

      Column {
        anchors.fill: parent
        anchors.margins: Style.space(8)
        spacing: Style.space(6)

        SectionHeader {
          title: root.tr("wardrobe.modulesHeader")
          tone: root.violetColor
        }

        PlainText {
          visible: root.wardrobeList.length === 0
          width: parent.width
          text: root.tr("wardrobe.empty")
          color: root.dim
          font.pixelSize: Style.font.caption
        }

        Flickable {
          id: hatFlick
          visible: root.wardrobeList.length > 0
          width: parent.width
          height: parent.height - Style.space(22)
          contentWidth: width
          contentHeight: hatListCol.implicitHeight
          clip: true
          boundsBehavior: Flickable.StopAtBounds
          ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

          Column {
            id: hatListCol
            width: parent.width - Style.space(6)
            spacing: Style.space(3)

            Repeater {
              id: hatRepeater
              model: root.wardrobeList

              ListRow {
                id: modRow
                required property var modelData
                required property int index

                height: Style.space(25)
                lead: root.fmtHexIndex(index)
                title: Model.plainText(modelData ? modelData.name : "", 28).toUpperCase()
                selected: index === root.selectedHatIdx
                done: !!modelData && modelData.equipped === true
                locked: !done && !(modelData && modelData.unlocked === true)
                meta: modelData && modelData.id === root.newHatId && !done
                  ? root.tr("wardrobe.newBadge")
                  : (locked && modelData && modelData.progress ? root.fmtProgress(modelData.progress) + " \u{F033E}" : "")
                metaColor: modelData && modelData.id === root.newHatId ? root.amberColor : (locked ? root.dim : titleColor)
                tone: root.violetColor
                doneColor: root.goodGreen
                foreground: root.foreground
                dim: root.dim
                onClicked: root.selectedHatIdx = index
              }
            }
          }
        }
      }
    }

    // Right: SELECTED_MODULE Inspector with LIVE MOUNTED ASCII PREVIEW
    Rectangle {
      width: parent.width - Style.space(260) - Style.space(10)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.5)
      border.width: 1
      border.color: Util.alpha(root.foreground, 0.25)

      Column {
        id: wardDetailCol
        visible: !!root.selectedHatItem
        anchors.fill: parent
        anchors.margins: Style.space(12)
        spacing: Style.space(8)

        Row {
          width: parent.width
          spacing: Style.space(8)

          PlainText {
            width: parent.width - modStatusTag.implicitWidth - Style.space(8)
            text: root.tr("wardrobe.selectedModule")
            color: root.violetColor
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            id: modStatusTag
            text: root.selHatEquipped
              ? root.tr("wardrobe.equipped")
              : (root.selHatUnlocked ? root.tr("wardrobe.unlocked") : root.tr("shop.locked"))
            color: root.selHatEquipped ? root.goodGreen : (root.selHatUnlocked ? root.violetColor : root.dim)
            font.pixelSize: Style.font.caption
            font.bold: true
          }
        }

        PlainText {
          width: parent.width
          text: Model.plainText(root.selectedHatItem ? root.selectedHatItem.name : "", 40).toUpperCase()
          color: root.foreground
          font.pixelSize: Style.font.subtitle
          font.bold: true
          elide: Text.ElideRight
        }

        // Live ASCII Preview of Hat Mounted on Active Companion (fills spare height)
        Rectangle {
          id: hatPreviewStage
          width: parent.width
          height: Math.max(Style.space(140), wardDetailCol.height - y - storageBlock.height
            - acquisitionBlock.height - mountBtn.height - wardDetailCol.spacing * 3)
          radius: 0
          color: Util.alpha(Commons.Color.popups.background, 0.72)
          border.width: 1
          border.color: Util.alpha(root.violetColor, 0.45)

          PlainText {
            anchors.centerIn: parent
            LayoutMirroring.enabled: false
            horizontalAlignment: Text.AlignLeft
            text: root.selHatPreviewText
            color: root.selHatUnlocked ? root.goodGreen : root.dim
            font.pixelSize: Model.spriteFitPx(root.selHatPreviewText, hatPreviewStage.width - Style.space(24),
              hatPreviewStage.height - Style.space(20), Style.font.bodySmall, Style.font.subtitle * 2)
            lineHeight: 1.05
          }
        }

        // SYS_STORAGE_CAPACITY
        Column {
          id: storageBlock
          width: parent.width
          spacing: Style.space(2)

          PlainText {
            text: root.tr("wardrobe.storageCapacity")
            color: root.dim
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            width: parent.width
            color: root.violetColor
            font.pixelSize: Style.font.caption
            text: root.fmtDotLeader(
              root.tr("wardrobe.modulesIndexed"),
              Commons.I18n.formatNumber(root.unlockedHatsCount) + "/" + Commons.I18n.formatNumber(root.totalHatsCount),
              34
            )
          }
        }

        // ACQUISITION_PROTOCOL
        Column {
          id: acquisitionBlock
          width: parent.width
          spacing: Style.space(2)

          PlainText {
            text: root.tr("wardrobe.acquisitionProtocol")
            color: root.dim
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            width: parent.width
            color: root.dim
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
            maximumLineCount: 2
            elide: Text.ElideRight
            text: {
              var hat = root.selectedHatItem
              if (!hat || !hat.description) return root.tr("wardrobe.acquisitionNote")
              var how = Model.plainText(hat.description, 140)
              return hat.progress ? root.tr("shop.lockProgress").arg(how).arg(root.fmtProgress(hat.progress)) : how
            }
          }
        }

        Button {
          id: mountBtn
          text: root.selHatEquipped
            ? root.tr("wardrobe.mountedBtn")
            : (root.selHatUnlocked ? root.tr("wardrobe.mountBtn") : root.tr("shop.locked"))
          foreground: root.selHatUnlocked && !root.selHatEquipped ? root.violetColor : root.dim
          accent: root.violetColor
          selected: root.selHatUnlocked && !root.selHatEquipped
          bordered: true
          fontSize: Style.font.bodySmall
          horizontalPadding: Style.space(14)
          verticalPadding: Style.space(5)
          enabled: !!root.service && root.selHatUnlocked && !root.selHatEquipped
          opacity: enabled ? 1.0 : 0.5
          onClicked: if (root.service && root.selHatUnlocked) root.service.equipHat(root.selHatId)
        }
      }
    }
  }
}
