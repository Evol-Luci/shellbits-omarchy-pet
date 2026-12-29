import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// Three first steps for a new player; goes away when done or skipped
Rectangle {
  id: root

  property var service: null
  property var strings: null
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color goodGreen: "green"
  property color dim: Commons.Color.muted

  readonly property var guide: service ? service.guide : null
  readonly property bool allDone: !!guide && guide.fed && guide.talked && guide.overlay
  readonly property string aiCommand: service && !service.ollamaWarm
    ? Model.chatFixCommand(service.ollamaProblem, service.ollamaModel) : ""

  signal talkRequested()

  visible: !!guide
  width: parent ? parent.width : 0
  implicitHeight: guideCol.implicitHeight + Style.space(12)
  radius: 0
  color: Util.alpha(root.accent, 0.08)
  border.width: 1
  border.color: Util.alpha(root.accent, 0.7)

  function tr(key) { return strings ? strings.t(key) : key }

  function run(step) {
    if (!service) return
    if (step === "fed") service.careAction("feed")
    else if (step === "overlay") service.toggleOverlay()
    else root.talkRequested()
  }

  Column {
    id: guideCol
    anchors.left: parent.left
    anchors.right: parent.right
    anchors.verticalCenter: parent.verticalCenter
    anchors.margins: Style.space(8)
    spacing: Style.space(5)

    Row {
      width: parent.width
      spacing: Style.space(8)

      PlainText {
        anchors.verticalCenter: parent.verticalCenter
        width: parent.width - endBtn.implicitWidth - parent.spacing
        text: root.tr(root.allDone ? "guide.done" : "guide.title").arg(root.service ? root.service.companionName : "")
        color: root.accent
        font.pixelSize: Style.font.bodySmall
        font.bold: true
        elide: Text.ElideRight
      }

      Button {
        id: endBtn
        text: root.tr(root.allDone ? "guide.finish" : "guide.skip")
        foreground: root.foreground
        accent: root.accent
        selected: root.allDone
        bordered: true
        fontSize: Style.font.caption
        verticalPadding: Style.space(2)
        onClicked: if (root.service) root.service.setPref("guideDone", true)
      }
    }

    Row {
      visible: !root.allDone
      width: parent.width
      spacing: Style.space(6)

      Repeater {
        model: ["fed", "talked", "overlay"]

        Button {
          required property string modelData
          readonly property bool isDone: !!root.guide && root.guide[modelData] === true
          width: Math.floor((parent.width - parent.spacing * 2) / 3)
          text: (isDone ? "✓ " : "") + root.tr("guide." + modelData)
          foreground: isDone ? root.goodGreen : root.foreground
          accent: root.accent
          bordered: true
          enabled: !isDone
          fontSize: Style.font.caption
          verticalPadding: Style.space(3)
          onClicked: root.run(modelData)
        }
      }
    }

    // Talking needs Ollama: say so with the one command that fixes it
    Row {
      visible: root.aiCommand !== "" && !!root.guide && !root.guide.talked
      width: parent.width
      spacing: Style.space(8)

      PlainText {
        anchors.verticalCenter: parent.verticalCenter
        width: parent.width - copyBtn.implicitWidth - parent.spacing
        text: root.tr("guide.ai").arg(root.aiCommand)
        color: root.dim
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }

      Button {
        id: copyBtn
        text: root.tr("talk.copy")
        foreground: root.foreground
        accent: root.accent
        bordered: true
        fontSize: Style.font.caption
        verticalPadding: Style.space(2)
        onClicked: root.service.copyText(root.aiCommand)
      }
    }
  }
}
