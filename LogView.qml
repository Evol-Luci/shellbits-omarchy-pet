import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// Alert log: what the pets and the game reported lately, newest first.
Column {
  id: root

  property var service: null
  property var strings: null
  property var entries: []

  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color warning: Commons.Color.warning
  property color urgent: Commons.Color.urgent
  property color dim: Commons.Color.muted
  property color goldColor: warning

  signal closeRequested()

  spacing: Style.space(6)

  function tr(key) { return strings ? strings.t(key) : key }

  function kindColor(kind) {
    if (kind === "urgent") return root.urgent
    if (kind === "care" || kind === "system") return root.warning
    return root.goldColor
  }

  function kindGlyph(kind) {
    if (kind === "urgent") return "!!"
    if (kind === "care") return "! "
    if (kind === "system") return "i "
    return "* "
  }

  Row {
    width: parent.width
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: parent.width - closeBtn.implicitWidth - Style.space(8)
      text: root.tr("log.title")
      color: root.accent
      font.pixelSize: Style.font.bodySmall
      font.bold: true
      elide: Text.ElideRight
    }

    Button {
      id: closeBtn
      text: root.tr("page.back")
      foreground: root.foreground
      accent: root.accent
      bordered: true
      fontSize: Style.font.caption
      onClicked: root.closeRequested()
    }
  }

  PlainText {
    width: parent.width
    text: root.entries.length === 0 ? root.tr("log.empty") : root.tr("log.hint")
    color: root.dim
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  Repeater {
    model: root.entries

    delegate: Row {
      id: logRow
      required property var modelData
      width: root.width
      spacing: Style.space(8)

      PlainText {
        id: whenText
        width: Style.space(76)
        text: Model.formatClock(logRow.modelData.time, Date.now())
        color: root.dim
        font.pixelSize: Style.font.caption
      }

      PlainText {
        id: glyphText
        text: root.kindGlyph(logRow.modelData.kind)
        color: root.kindColor(logRow.modelData.kind)
        font.pixelSize: Style.font.caption
        font.bold: true
      }

      PlainText {
        width: logRow.width - whenText.width - glyphText.implicitWidth - Style.space(16)
        text: logRow.modelData.text
        color: root.foreground
        font.pixelSize: Style.font.caption
        font.bold: logRow.modelData.seen !== true
        wrapMode: Text.WordWrap
      }
    }
  }
}
