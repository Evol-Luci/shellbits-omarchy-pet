import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// Keys and the few rules worth knowing, opened with ?
Column {
  id: root

  property var strings: null
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color dim: Commons.Color.muted

  signal closeRequested()
  signal thanksRequested()

  spacing: Style.space(8)

  function tr(key) { return strings ? strings.t(key) : key }

  Row {
    width: parent.width
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: parent.width - thanksBtn.implicitWidth - closeBtn.implicitWidth - Style.space(16)
      text: root.tr("help.title")
      color: root.accent
      font.pixelSize: Style.font.bodySmall
      font.bold: true
    }

    Button {
      id: thanksBtn
      text: "♥  " + root.tr("thanks.open")
      foreground: root.foreground
      accent: root.accent
      bordered: true
      fontSize: Style.font.caption
      horizontalPadding: Style.space(8)
      verticalPadding: Style.space(2)
      onClicked: root.thanksRequested()
    }

    Button {
      id: closeBtn
      text: root.tr("page.back")
      foreground: root.foreground
      accent: root.accent
      bordered: true
      fontSize: Style.font.caption
      horizontalPadding: Style.space(8)
      verticalPadding: Style.space(2)
      onClicked: root.closeRequested()
    }
  }

  Row {
    width: parent.width
    spacing: Style.space(20)

    Column {
      width: Math.floor(parent.width * 0.45)
      spacing: Style.space(5)

      SectionHeader { title: root.tr("help.keys"); tone: root.accent; dim: root.dim }

      Repeater {
        model: ["tabs", "arrows", "enter", "care", "cycle", "overlay", "bio", "log", "settings", "arcade", "talk", "refresh", "help", "esc"]

        Row {
          required property string modelData
          width: parent.width
          spacing: Style.space(8)

          PlainText {
            width: Style.space(74)
            text: root.tr("help.key." + parent.modelData)
            color: root.accent
            font.pixelSize: Style.font.caption
            font.bold: true
          }
          PlainText {
            width: parent.width - Style.space(82)
            text: root.tr("help.does." + parent.modelData)
            color: root.foreground
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
          }
        }
      }
    }

    Column {
      width: parent.width - parent.spacing - Math.floor(parent.width * 0.45)
      spacing: Style.space(5)

      SectionHeader { title: root.tr("help.basics"); tone: root.accent; dim: root.dim }

      Repeater {
        model: ["vitals", "sleep", "bio", "bond", "points", "friends", "chat"]

        PlainText {
          required property string modelData
          width: parent.width
          text: "• " + root.tr("help.basic." + modelData)
          color: root.foreground
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
          bottomPadding: Style.space(3)
        }
      }
    }
  }
}
