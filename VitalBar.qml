import QtQuick
import qs.Commons
import qs.Commons as Commons
import "Model.js" as Model

// One vital as "HUNGER.... ██████░░░░ 40%", red when it needs care
Row {
  id: root

  property string label: ""
  property int value: 0
  property bool bad: false
  property color tone: "white"
  property color badTone: "red"
  property color foreground: "white"
  property int blocks: 18
  readonly property string bar: Model.blockBar(value, blocks)

  spacing: Style.space(6)
  Accessible.role: Accessible.ProgressBar
  Accessible.name: label + " " + value + "%"

  PlainText {
    width: Style.space(86)
    text: Model.dotLeader(root.label, "", 11)
    color: root.bad ? root.badTone : root.foreground
    font.pixelSize: Style.font.caption
    elide: Text.ElideRight
  }

  Row {
    spacing: 0
    PlainText {
      text: root.bar.replace(/░/g, "")
      color: root.bad ? root.badTone : root.tone
      font.pixelSize: Style.font.caption
    }
    PlainText {
      text: root.bar.replace(/█/g, "")
      color: Util.alpha(root.foreground, 0.22)
      font.pixelSize: Style.font.caption
    }
  }

  PlainText {
    width: Style.space(38)
    horizontalAlignment: Text.AlignRight
    text: Commons.I18n.formatNumber(root.value) + "%"
    color: root.bad ? root.badTone : root.foreground
    font.pixelSize: Style.font.caption
    font.bold: true
  }
}
