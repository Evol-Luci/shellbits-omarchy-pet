import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// A thank-you from the developer, opened from Help and Settings. The pet on
// screen keeps the reader company.
Column {
  id: root

  property var service: null
  property var strings: null
  property var frames: []
  property var joyFrames: []
  property string mood: "okay"
  property var sem: null
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color dim: Commons.Color.muted

  readonly property string repoUrl: "https://github.com/Evol-Luci/shellbits-omarchy-pet"

  signal closeRequested()

  spacing: Style.space(12)

  function tr(key) { return strings ? strings.t(key) : key }

  component Small: Button {
    foreground: root.foreground
    accent: root.accent
    bordered: true
    fontSize: Style.font.caption
    horizontalPadding: Style.space(8)
    verticalPadding: Style.space(2)
  }

  component Centered: PlainText {
    width: parent ? parent.width : 0
    horizontalAlignment: Text.AlignHCenter
    font.pixelSize: Style.font.bodySmall
    wrapMode: Text.WordWrap
  }

  component Line: Rectangle {
    width: parent ? parent.width : 0
    height: 1
    color: Util.alpha(root.accent, 0.35)
  }

  Row {
    width: parent.width
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: parent.width - closeBtn.implicitWidth - Style.space(8)
      text: "♥  " + root.tr("thanks.title")
      color: root.accent
      font.pixelSize: Style.font.bodySmall
      font.bold: true
    }

    Small {
      id: closeBtn
      text: root.tr("page.back")
      onClicked: root.closeRequested()
    }
  }

  Row {
    width: parent.width
    spacing: Style.space(20)

    Item {
      id: petBox
      visible: root.frames.length > 0
      width: visible ? Math.floor(parent.width * 0.3) : 0
      height: Math.max(note.implicitHeight, pet.implicitHeight)

      Timer {
        interval: 900
        repeat: true
        running: root.visible && !Style.reduceMotion
        onTriggered: pet.animFrame = (pet.animFrame + 1) % 3
      }

      PetSprite {
        id: pet
        anchors.centerIn: parent
        service: root.service
        frames: root.frames
        joyFrames: root.joyFrames
        mood: root.mood
        baseColor: root.foreground
        sem: root.sem
        pixelSize: Style.font.subtitle
      }
    }

    Column {
      id: note
      width: parent.width - (petBox.visible ? petBox.width + parent.spacing : 0)
      spacing: Style.space(10)

      PlainText {
        width: parent.width
        text: root.tr("thanks.lead")
        color: root.accent
        font.pixelSize: Style.font.body
        font.bold: true
        wrapMode: Text.WordWrap
      }

      Repeater {
        model: ["dev", "pets", "you"]

        PlainText {
          required property string modelData
          width: parent.width
          text: root.tr("thanks.note." + modelData)
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
          lineHeight: 1.2
          wrapMode: Text.WordWrap
        }
      }
    }
  }

  Column {
    width: parent.width
    spacing: Style.space(2)

    Centered { text: root.tr("thanks.credit"); color: root.accent; font.bold: true }
    Centered { text: root.tr("thanks.motto"); color: root.dim }
  }

  Line {}

  Centered { text: root.tr("thanks.hire"); color: root.foreground }

  Small {
    anchors.horizontalCenter: parent.horizontalCenter
    text: root.tr("thanks.talk")
    foreground: root.accent
    fontSize: Style.font.bodySmall
    horizontalPadding: Style.space(14)
    verticalPadding: Style.space(5)
    onClicked: Qt.openUrlExternally("https://www.evoldigitalproductions.com")
  }

  Line {}

  Row {
    anchors.horizontalCenter: parent.horizontalCenter
    spacing: Style.space(8)

    Small {
      text: root.tr("thanks.star")
      onClicked: Qt.openUrlExternally(root.repoUrl)
    }
    Small {
      text: root.tr("thanks.ideas")
      onClicked: Qt.openUrlExternally(root.repoUrl + "/issues")
    }
    Small {
      text: root.tr("thanks.games")
      onClicked: Qt.openUrlExternally("https://evolvoodoo.itch.io")
    }
  }
}
