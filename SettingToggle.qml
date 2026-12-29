import QtQuick
import qs.Commons
import qs.Ui

// Setting with a name, an optional line of explanation and an on/off button
Row {
  id: root

  property string label: ""
  property string detail: ""
  property bool on: false
  property string onText: ""
  property string offText: ""
  property color foreground: "white"
  property color accent: "white"
  property color onColor: "green"
  property color dim: "gray"

  signal toggled()

  width: parent ? parent.width : 0
  spacing: Style.space(8)

  Column {
    width: root.width - toggle.width - root.spacing
    anchors.verticalCenter: parent.verticalCenter

    PlainText {
      width: parent.width
      text: root.label
      color: root.foreground
      font.pixelSize: Style.font.caption
      elide: Text.ElideRight
    }

    PlainText {
      visible: text !== ""
      width: parent.width
      text: root.detail
      color: root.dim
      font.pixelSize: Style.font.caption
      wrapMode: Text.WordWrap
    }
  }

  Button {
    id: toggle
    anchors.verticalCenter: parent.verticalCenter
    width: Style.space(44)
    text: root.on ? root.onText : root.offText
    foreground: root.on ? root.onColor : root.dim
    accent: root.accent
    selected: root.on
    bordered: true
    fontSize: Style.font.caption
    verticalPadding: Style.space(2)
    onClicked: root.toggled()
  }
}
