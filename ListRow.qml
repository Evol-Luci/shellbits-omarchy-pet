import QtQuick
import qs.Commons

// One list row for every tab: pointer when selected, green when done, dim with
// a lock when not available yet.
Rectangle {
  id: root

  property string lead: ""
  property string title: ""
  property string meta: ""
  property bool selected: false
  property bool done: false
  property bool locked: false
  property color tone: "white"
  property color foreground: "white"
  property color dim: "gray"
  property color doneColor: "green"
  property color metaColor: titleColor

  readonly property bool hovered: mouse.containsMouse
  readonly property color titleColor: done ? doneColor
    : (selected ? tone : (locked && !hovered ? dim : foreground))

  signal clicked()
  signal doubleClicked()

  width: parent ? parent.width : 0
  height: Style.space(24)
  radius: 0
  color: selected ? Util.alpha(tone, 0.16) : (hovered ? Util.alpha(tone, 0.08) : "transparent")
  border.width: selected || hovered ? 1 : 0
  border.color: Util.alpha(tone, selected ? 0.7 : 0.35)

  Accessible.role: Accessible.ListItem
  Accessible.name: title
  Accessible.selected: selected

  Behavior on color { ColorAnimation { duration: Style.duration(100) } }

  Row {
    id: line
    anchors.fill: parent
    anchors.leftMargin: Style.space(5)
    anchors.rightMargin: Style.space(6)
    spacing: Style.space(5)

    PlainText {
      id: pointer
      anchors.verticalCenter: parent.verticalCenter
      width: Style.space(9)
      text: root.selected ? "▶" : ""
      color: root.tone
      font.pixelSize: Style.font.caption
      font.bold: true
    }

    PlainText {
      id: leadText
      visible: text !== ""
      anchors.verticalCenter: parent.verticalCenter
      text: root.lead
      color: root.done ? root.doneColor : (root.selected ? root.tone : root.dim)
      font.pixelSize: Style.font.caption
    }

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: Math.max(Style.space(40), line.width - pointer.width - line.spacing
        - (leadText.visible ? leadText.implicitWidth + line.spacing : 0)
        - (metaText.visible ? metaText.implicitWidth + line.spacing : 0))
      text: root.title
      color: root.titleColor
      font.pixelSize: Style.font.caption
      font.bold: root.selected || root.done
      elide: Text.ElideRight
    }

    PlainText {
      id: metaText
      visible: text !== ""
      anchors.verticalCenter: parent.verticalCenter
      // Nerd Font padlock, so the lock follows the theme colour
      text: root.meta !== "" ? root.meta : (root.locked ? "\u{F033E}" : (root.done ? "✓" : ""))
      color: root.locked && root.meta === "" ? root.dim : root.metaColor
      font.pixelSize: Style.font.caption
    }
  }

  MouseArea {
    id: mouse
    anchors.fill: parent
    hoverEnabled: true
    cursorShape: Qt.PointingHandCursor
    onClicked: root.clicked()
    onDoubleClicked: root.doubleClicked()
  }
}
