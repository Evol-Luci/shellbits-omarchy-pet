import QtQuick
import qs.Commons

// Section title with an optional quiet note on the right
Row {
  id: root

  property string title: ""
  property string note: ""
  property color tone: "white"
  property color dim: "gray"

  width: parent ? parent.width : 0
  spacing: Style.space(6)

  PlainText {
    width: root.width - (noteText.visible ? noteText.implicitWidth + root.spacing : 0)
    text: root.title
    color: root.tone
    font.pixelSize: Style.font.caption
    font.bold: true
    elide: Text.ElideRight
  }

  PlainText {
    id: noteText
    visible: text !== ""
    text: root.note
    color: root.dim
    font.pixelSize: Style.font.caption
  }
}
