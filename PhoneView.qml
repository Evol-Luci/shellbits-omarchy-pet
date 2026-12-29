import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// Pairs the phone app, opened from Settings. Asks for a code when it opens, and
// looks every few seconds whether Tailscale and the phone are there yet.
Column {
  id: root

  property var service: null
  property var strings: null
  property bool panelOpen: true
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color warning: Commons.Color.warning
  property color urgent: Commons.Color.urgent
  property color dim: Commons.Color.muted
  property color goodGreen: "green"

  readonly property bool active: visible && panelOpen
  // The daemon's answer to "pair", then what changed since
  property var invite: null
  property var phones: []
  property bool tailnetOpen: false
  property bool expired: false
  property bool failed: false
  property bool asking: false
  property string joined: ""
  property string confirmRemove: ""

  readonly property bool hasTailnet: !!invite && !!invite.address
  readonly property string command: !invite ? "" : Model.plainText(hasTailnet ? invite.command : "tailscale up", 120)
  readonly property var qr: hasTailnet && Array.isArray(invite.qr) ? invite.qr : []
  readonly property bool waiting: !!invite && !expired && joined === ""

  signal closeRequested()

  spacing: Style.space(10)

  onActiveChanged: {
    if (active) newCode()
    else invite = null
  }

  function tr(key) { return strings ? strings.t(key) : key }

  function newCode() {
    if (!service || asking) return
    asking = true
    failed = false
    expired = false
    joined = ""
    confirmRemove = ""
    service.askPhone("pair", {}, function(answer) {
      asking = false
      failed = !answer || !answer.ok
      invite = failed ? null : answer
      if (failed) return
      phones = answer.phones || []
      tailnetOpen = !!answer.tailnet && answer.tailnet.open === true
    })
  }

  function check() {
    if (!service || !invite || asking) return
    asking = true
    service.askPhone("list", {}, function(answer) {
      asking = false
      if (!answer || !invite) return
      var known = phones.map(function(p) { return p.id })
      var fresh = (answer.phones || []).filter(function(p) { return known.indexOf(p.id) < 0 })
      if (fresh.length > 0) joined = Model.plainText(fresh[0].name, 40)
      phones = answer.phones || []
      tailnetOpen = !!answer.tailnet && answer.tailnet.open === true
      expired = joined === "" && !answer.waiting
      // Tailscale was connected in the meantime, so there is an address now
      if (!hasTailnet && answer.tailnet && answer.tailnet.name) newCode()
    })
  }

  function removePhone(id) {
    if (confirmRemove !== id) { confirmRemove = id; return }
    confirmRemove = ""
    service.askPhone("remove", { id: id }, function(answer) { if (answer) phones = answer.phones || [] })
  }

  Timer {
    interval: 3000
    repeat: true
    running: root.active && root.invite !== null
    onTriggered: root.check()
  }

  component Small: Button {
    foreground: root.foreground
    accent: root.accent
    bordered: true
    fontSize: Style.font.caption
    horizontalPadding: Style.space(8)
    verticalPadding: Style.space(2)
  }

  component Note: PlainText {
    width: parent ? parent.width : 0
    color: root.dim
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  component Section: SectionHeader {
    tone: root.accent
    dim: root.dim
  }

  Row {
    width: parent.width
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: parent.width - closeBtn.implicitWidth - Style.space(8)
      text: root.tr("phone.title")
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

  Note { text: root.tr("phone.app") }

  Row {
    visible: root.invite === null
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      text: root.tr(root.failed ? "phone.failed" : "phone.loading")
      color: root.failed ? root.warning : root.dim
      font.pixelSize: Style.font.caption
    }
    Small {
      visible: root.failed
      text: root.tr("phone.newCode")
      onClicked: root.newCode()
    }
  }

  Row {
    visible: root.invite !== null
    width: parent.width
    spacing: Style.space(20)

    // ── LEFT: Tailscale, and the phones that are paired ──
    Column {
      width: Math.floor((parent.width - parent.spacing) / 2)
      spacing: Style.space(7)

      Section { title: root.tr("phone.stepTailscale") }

      Note {
        text: root.tr(root.tailnetOpen ? "phone.ready" : (root.hasTailnet ? "phone.serve" : "phone.noTailscale"))
        color: root.tailnetOpen ? root.goodGreen : (root.hasTailnet ? root.dim : root.warning)
      }

      Row {
        visible: !root.tailnetOpen
        width: parent.width
        spacing: Style.space(6)

        PlainText {
          anchors.verticalCenter: parent.verticalCenter
          width: parent.width - copyBtn.implicitWidth - parent.spacing
          text: "$ " + root.command
          color: root.foreground
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }
        Small {
          id: copyBtn
          anchors.verticalCenter: parent.verticalCenter
          text: root.tr("talk.copy")
          onClicked: root.service.copyText(root.command)
        }
      }

      Note {
        visible: !root.tailnetOpen && root.hasTailnet
        text: root.tr("phone.serveNote")
      }

      Section { title: root.tr("phone.paired") }

      Note {
        visible: root.phones.length === 0
        text: root.tr("phone.none")
      }

      Column {
        width: parent.width

        Repeater {
          model: root.phones

          ListRow {
            required property var modelData
            readonly property bool confirming: root.confirmRemove === modelData.id
            height: Style.space(22)
            title: Model.plainText(modelData.name, 40)
            meta: root.tr(confirming ? "phone.removeConfirm" : "phone.remove")
            metaColor: confirming ? root.urgent : root.dim
            selected: confirming
            tone: confirming ? root.urgent : root.accent
            foreground: root.foreground
            dim: root.dim
            onClicked: root.removePhone(modelData.id)
          }
        }
      }
    }

    // ── RIGHT: the code ──
    Column {
      width: Math.floor((parent.width - parent.spacing) / 2)
      spacing: Style.space(7)

      Section { title: root.tr("phone.stepScan") }

      Note {
        visible: root.waiting
        text: root.tr("phone.scan")
      }

      // Black on white whatever the theme, with the border that scanners need
      Rectangle {
        visible: root.waiting && root.qr.length > 0
        readonly property int cell: Math.max(2, Math.floor(Style.space(190) / (root.qr.length + 8)))
        width: cell * (root.qr.length + 8)
        height: width
        color: "white"

        Canvas {
          id: picture
          anchors.centerIn: parent
          width: parent.cell * root.qr.length
          height: width
          antialiasing: false
          Connections {
            target: root
            function onQrChanged() { picture.requestPaint() }
          }
          onPaint: {
            var ctx = getContext("2d")
            var size = root.qr.length
            ctx.clearRect(0, 0, width, height)
            ctx.fillStyle = "black"
            for (var y = 0; y < size; y++) {
              for (var x = 0; x < size; x++) {
                if (root.qr[y].charAt(x) === "1") ctx.fillRect(x * parent.cell, y * parent.cell, parent.cell, parent.cell)
              }
            }
          }
        }
      }

      Repeater {
        model: !root.waiting ? [] : (root.hasTailnet
          ? [["phone.address", root.invite.address], ["phone.code", root.invite.code]]
          : [["phone.code", root.invite.code]])

        Note {
          required property var modelData
          text: root.tr(modelData[0]) + ": " + Model.plainText(modelData[1], 200)
          color: root.foreground
          wrapMode: Text.WrapAnywhere
        }
      }

      Note {
        text: root.joined !== "" ? root.tr("phone.joined").arg(root.joined) : root.tr(root.expired ? "phone.expired" : "phone.waiting")
        color: root.joined !== "" ? root.goodGreen : (root.expired ? root.warning : root.dim)
      }

      Small {
        visible: !root.waiting
        text: root.tr("phone.newCode")
        onClicked: root.newCode()
      }
    }
  }
}
