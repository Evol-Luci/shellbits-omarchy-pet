import QtQuick
import qs.Commons
import qs.Commons as Commons
import "Model.js" as Model

// The on-screen pet: mood pose and colour, plus a short reaction to every care
// action. Shared by the INFO tab and the floating pet so both react alike.
Item {
  id: root

  property var service: null
  property var frames: []
  property var joyFrames: []
  property int animFrame: 0
  property string mood: "okay"
  property color baseColor: "white"
  property var sem: null
  property int pixelSize: Style.font.body
  property real lineHeight: 1.05

  property string fxKind: ""
  property string fxDetail: ""
  readonly property bool joyful: fxKind !== "" && fxKind !== "refused"
  readonly property color moodColor: Model.moodColor(mood, baseColor, sem)
  readonly property string spriteText: {
    var set = joyful && Array.isArray(joyFrames) && joyFrames.length > 0 ? joyFrames : frames
    if (!Array.isArray(set) || set.length === 0) return ""
    return Model.formatSprite(set[animFrame % set.length])
  }

  implicitWidth: sprite.implicitWidth
  implicitHeight: sprite.implicitHeight

  function play(kind, detail) {
    var glyphs = Model.careGlyphs(kind)
    if (glyphs.length === 0) return
    fxAnim.stop()
    hopAnim.stop()
    shakeAnim.stop()
    fxKind = kind
    fxDetail = Model.plainText(detail || "", 32)
    fxProgress = 0
    fxTimer.restart()
    if (Style.reduceMotion) {
      fxProgress = 0.35
      return
    }
    fxAnim.start()
    if (kind === "refused") shakeAnim.start()
    else hopAnim.start()
  }

  // 0 to 1 over one reaction; held still when motion is reduced
  property real fxProgress: 0

  Connections {
    target: root.service
    ignoreUnknownSignals: true
    function onCareEffect(kind, detail) { root.play(kind, detail) }
  }

  Timer {
    id: fxTimer
    interval: 1700
    onTriggered: { root.fxKind = ""; root.fxDetail = "" }
  }

  NumberAnimation { id: fxAnim; target: root; property: "fxProgress"; from: 0; to: 1; duration: Style.duration(1600); easing.type: Easing.OutCubic }

  SequentialAnimation {
    id: hopAnim
    loops: 2
    NumberAnimation { target: sprite; property: "y"; to: -Style.space(7); duration: Style.duration(130); easing.type: Easing.OutQuad }
    NumberAnimation { target: sprite; property: "y"; to: 0; duration: Style.duration(160); easing.type: Easing.InQuad }
    onStopped: sprite.y = 0
  }

  SequentialAnimation {
    id: shakeAnim
    loops: 2
    NumberAnimation { target: sprite; property: "x"; to: -Style.space(4); duration: Style.duration(60) }
    NumberAnimation { target: sprite; property: "x"; to: Style.space(4); duration: Style.duration(90) }
    NumberAnimation { target: sprite; property: "x"; to: 0; duration: Style.duration(60) }
    onStopped: sprite.x = 0
  }

  PlainText {
    id: sprite
    LayoutMirroring.enabled: false
    horizontalAlignment: Text.AlignLeft
    text: root.spriteText
    color: root.moodColor
    font.pixelSize: root.pixelSize
    lineHeight: root.lineHeight
  }

  Repeater {
    model: Model.careGlyphs(root.fxKind)
    delegate: PlainText {
      required property var modelData
      required property int index
      x: root.width * (index + 1) / (Model.careGlyphs(root.fxKind).length + 1) - width / 2
      y: root.height * (0.35 - 0.45 * root.fxProgress) - (index % 2) * Style.space(6)
      opacity: Style.reduceMotion ? 1 : Math.min(1, (1 - root.fxProgress) * 2.5)
      text: modelData
      color: root.fxKind === "refused" ? (root.sem ? root.sem.warning : root.baseColor)
        : root.fxKind === "pet" ? (root.sem ? root.sem.violet : root.baseColor)
        : (root.sem ? root.sem.green : root.baseColor)
      font.pixelSize: Style.font.body
      font.bold: true
    }
  }

  // What the action changed, e.g. "-40 HUNGER"
  Rectangle {
    visible: root.fxDetail !== ""
    anchors.horizontalCenter: parent.horizontalCenter
    anchors.bottom: parent.bottom
    width: fxLabel.implicitWidth + Style.space(8)
    height: fxLabel.implicitHeight + Style.space(2)
    color: Commons.Color.popups.background

    PlainText {
      id: fxLabel
      anchors.centerIn: parent
      text: root.fxDetail
      color: root.sem ? root.sem.green : root.baseColor
      font.pixelSize: Style.font.caption
      font.bold: true
    }
  }
}
