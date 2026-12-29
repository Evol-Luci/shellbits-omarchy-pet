import QtQuick
import QtQuick.Controls
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// How the on-screen pet gets along with the others, and what they did together
Column {
  id: root

  property var service: null
  property var strings: null
  property color foreground: "white"
  property color accent: "white"
  property color goldColor: "gold"
  property color goodGreen: "green"
  property color dim: "gray"

  property int bondIdx: 0
  property string openMemoryId: ""

  readonly property var bonds: service && Array.isArray(service.bonds) ? service.bonds : []
  readonly property var keepsakes: service && Array.isArray(service.keepsakes) ? service.keepsakes : []
  readonly property var selectedBond: bonds.length > 0
    ? bonds[Math.max(0, Math.min(bondIdx, bonds.length - 1))] : null
  readonly property string petName: service ? service.companionName : ""

  spacing: Style.space(8)

  function tr(key) { return strings ? strings.t(key) : key }
  function trn(key, n) { return strings ? strings.tn(key, n) : key }
  function num(n) { return Commons.I18n.formatNumber(Math.max(0, Math.round(Number(n) || 0))) }

  function moveSelection(dy) {
    if (bonds.length === 0 || dy === 0) return
    bondIdx = (Math.max(0, Math.min(bondIdx, bonds.length - 1)) + (dy > 0 ? 1 : -1) + bonds.length) % bonds.length
    var item = bondRepeater.itemAt(bondIdx)
    if (!item) return
    if (item.y < bondFlick.contentY) bondFlick.contentY = item.y
    else if (item.y + item.height > bondFlick.contentY + bondFlick.height)
      bondFlick.contentY = item.y + item.height - bondFlick.height
  }

  function invite() {
    if (service && selectedBond && !selectedBond.asleep) service.launchArcade("playdate", selectedBond.id)
  }

  function detailText(b) {
    if (!b) return ""
    var parts = []
    if (b.nextAt !== null && b.nextAt !== undefined)
      parts.push(tr("bonds.toNext").arg(num(Math.max(0, b.nextAt - b.score))))
    parts.push(trn("bonds.playdates", Number(b.playdates) || 0).arg(num(b.playdates)))
    parts.push(trn("bonds.dms", Number(b.dms) || 0).arg(num(b.dms)))
    return parts.join("  ·  ")
  }

  SectionHeader {
    id: bondHeader
    title: root.tr("bonds.header").arg(root.petName.toUpperCase())
    tone: root.accent
    dim: root.dim
  }

  PlainText {
    visible: root.bonds.length === 0
    width: parent.width
    text: root.tr("bonds.empty")
    color: root.dim
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  Flickable {
    id: bondFlick
    visible: root.bonds.length > 0
    width: parent.width
    height: Math.min(bondCol.implicitHeight, Style.space(178))
    contentWidth: width
    contentHeight: bondCol.implicitHeight
    clip: true
    boundsBehavior: Flickable.StopAtBounds
    interactive: contentHeight > height
    ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

    Column {
      id: bondCol
      width: bondFlick.width - (bondFlick.contentHeight > bondFlick.height ? Style.space(8) : 0)

      Repeater {
        id: bondRepeater
        model: root.bonds

        ListRow {
          required property var modelData
          required property int index
          lead: Model.plainText(modelData.faceGlyph, 10)
          title: Model.plainText(modelData.name, 24)
          meta: Model.blockBar(modelData.percent, 8) + "  "
            + (modelData.asleep ? root.tr("bonds.asleep") : Model.plainText(modelData.label, 24)).padEnd(12)
          selected: index === root.bondIdx
          tone: root.accent
          foreground: root.foreground
          dim: root.dim
          metaColor: modelData.stage === "bestFriends" ? root.goldColor
            : (modelData.stage === "friend" ? root.goodGreen : root.dim)
          onClicked: root.bondIdx = index
          onDoubleClicked: { root.bondIdx = index; root.invite() }
        }
      }
    }
  }

  Row {
    id: inviteRow
    visible: !!root.selectedBond
    width: parent.width
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: parent.width - inviteBtn.implicitWidth - parent.spacing
      text: root.detailText(root.selectedBond)
      color: root.foreground
      font.pixelSize: Style.font.caption
      elide: Text.ElideRight
    }

    Button {
      id: inviteBtn
      text: root.tr("bonds.invite").arg(Model.plainText(root.selectedBond ? root.selectedBond.name : "", 14))
      foreground: root.foreground
      accent: root.accent
      bordered: true
      fontSize: Style.font.caption
      horizontalPadding: Style.space(8)
      verticalPadding: Style.space(3)
      enabled: !!root.selectedBond && !root.selectedBond.asleep
      opacity: enabled ? 1.0 : 0.45
      onClicked: root.invite()
    }
  }

  SectionHeader {
    id: memHeader
    title: root.tr("bonds.memories").arg(root.num(root.keepsakes.length))
    note: root.keepsakes.length > 0 ? root.tr("bonds.memoriesHint") : ""
    tone: root.accent
    dim: root.dim
  }

  PlainText {
    visible: root.keepsakes.length === 0
    width: parent.width
    text: root.tr("bonds.memoriesEmpty").arg(root.petName)
    color: root.dim
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  Flickable {
    id: memFlick
    visible: root.keepsakes.length > 0
    width: parent.width
    height: Math.max(Style.space(90), root.height - y)
    contentWidth: width
    contentHeight: memCol.implicitHeight
    clip: true
    boundsBehavior: Flickable.StopAtBounds
    interactive: contentHeight > height
    ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

    Column {
      id: memCol
      width: memFlick.width - (memFlick.contentHeight > memFlick.height ? Style.space(8) : 0)
      spacing: Style.space(2)

      Repeater {
        model: root.keepsakes

        Column {
          id: card
          required property var modelData
          readonly property bool open: root.openMemoryId === modelData.id
          width: memCol.width
          spacing: Style.space(4)

          ListRow {
            title: Model.plainText(card.modelData.title, 60)
            meta: new Date(Number(card.modelData.timestamp) || 0).toLocaleDateString(Qt.locale(), Locale.ShortFormat)
            metaColor: root.dim
            selected: card.open
            tone: root.accent
            foreground: root.foreground
            dim: root.dim
            onClicked: root.openMemoryId = card.open ? "" : card.modelData.id
          }

          Column {
            visible: card.open
            x: Style.space(18)
            width: parent.width - Style.space(24)
            spacing: Style.space(4)
            bottomPadding: Style.space(6)

            PlainText {
              width: parent.width
              text: Model.plainText(card.modelData.summary, 200)
              color: root.foreground
              font.pixelSize: Style.font.caption
              wrapMode: Text.WordWrap
            }

            Repeater {
              model: card.open && card.modelData.log ? card.modelData.log : []
              PlainText {
                required property var modelData
                width: parent ? parent.width : 0
                text: Model.plainText(modelData, 170)
                color: root.dim
                font.pixelSize: Style.font.caption
                wrapMode: Text.WordWrap
              }
            }

            Button {
              text: root.tr(card.modelData.reflected ? "bonds.reflected" : "bonds.reflect")
              foreground: root.foreground
              accent: root.accent
              bordered: true
              fontSize: Style.font.caption
              horizontalPadding: Style.space(8)
              verticalPadding: Style.space(3)
              enabled: !card.modelData.reflected
              opacity: enabled ? 1.0 : 0.45
              onClicked: if (root.service) root.service.reflectOn(card.modelData.id)
            }
          }
        }
      }
    }
  }
}
